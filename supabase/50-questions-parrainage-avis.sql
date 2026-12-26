alter table public.questions add column if not exists repondu_par uuid references public.profils (id) on delete set null;
update public.questions set repondu_par = (select r.user_id from public.roles_utilisateurs r where r.role = 'admin' order by r.user_id limit 1) where reponse is not null and repondu_par is null;
create index if not exists questions_repondu_par on public.questions (repondu_par) where repondu_par is not null;

create or replace function public.enseignant_de(p_video text) returns uuid
language sql stable security definer set search_path = '' as $$
  select e.user_id from public.videos v join public.enseignants e on e.user_id = v.enseignant_id join public.profils p on p.id = e.user_id
  where v.id = p_video and e.statut = 'actif' and p.desactive_le is null;
$$;

create or replace function public.question_auteur() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.user_id = auth.uid();
    select coalesce(p.nom, 'Étudiant'), p.photo into new.auteur, new.photo from public.profils p where p.id = auth.uid();
    new.auteur  = coalesce(new.auteur, 'Étudiant');
    new.reponse = null; new.repondu_le = null; new.repondu_par = null; new.cree_le = now();
  else
    new.video_id = old.video_id; new.user_id = old.user_id; new.auteur = old.auteur; new.texte = old.texte; new.cree_le = old.cree_le;
    if pg_trigger_depth() <= 1 then new.photo = old.photo; end if;
    new.repondu_le = case when new.reponse is distinct from old.reponse then now() else old.repondu_le end;
    if new.reponse is distinct from old.reponse then new.repondu_par = case when new.reponse is not null then auth.uid() end;
    elsif pg_trigger_depth() <= 1 then new.repondu_par = old.repondu_par; end if;
  end if;
  return new;
end;
$$;

do $$ declare p record; begin
  for p in select policyname from pg_policies where schemaname = 'public' and tablename = 'questions' and cmd = 'UPDATE' loop
    execute format('drop policy %I on public.questions', p.policyname);
  end loop;
end $$;
create policy "questions : répondre" on public.questions for update to authenticated
  using ((select public.est_admin()) or public.enseignant_de(video_id) = (select auth.uid()))
  with check ((select public.est_admin()) or public.enseignant_de(video_id) = (select auth.uid()));

create or replace function public.question_prevenir() returns trigger
language plpgsql security definer set search_path = '' as $$
declare prof uuid; titre text;
begin
  select vv.titre into titre from public.videos_versions vv where vv.video_id = new.video_id order by vv.langue <> 'fr' limit 1;
  if tg_op = 'INSERT' then
    prof := public.enseignant_de(new.video_id);
    if prof is not null and prof <> new.user_id then
      perform public.annoncer_perso(prof, 'Question sur votre leçon : ' || coalesce(titre, ''), coalesce(new.auteur, 'Étudiant') || ' : ' || new.texte, '#video-' || new.video_id);
    end if;
  elsif old.reponse is null and new.reponse is not null and new.repondu_par is distinct from new.user_id then
    perform public.annoncer_perso(new.user_id, 'Réponse à votre question : ' || coalesce(titre, ''), new.reponse, '#video-' || new.video_id);
  end if;
  return null;
end;
$$;
drop trigger if exists prevenir_question on public.questions;
create trigger prevenir_question after insert on public.questions for each row execute function public.question_prevenir();
drop trigger if exists prevenir_reponse on public.questions;
create trigger prevenir_reponse after update of reponse on public.questions for each row execute function public.question_prevenir();

create or replace function public.reveil() returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'questions_sans_reponse', (select count(*) from public.questions q where q.reponse is null and (q.cree_le < now() - interval '7 days' or public.enseignant_de(q.video_id) is null)),
    'signalements',           (select count(*) from public.signalements)
  );
$$;

create table if not exists public.parrainage_codes (
  user_id uuid primary key references public.profils (id) on delete cascade,
  code    text not null unique check (code ~ '^[A-F0-9]{8}$')
);
create table if not exists public.parrainages (
  filleul   uuid primary key references public.profils (id) on delete cascade,
  parrain   uuid not null references public.profils (id) on delete cascade,
  cree_le   timestamptz not null default now(),
  valide_le timestamptz,
  constraint parrain_different check (filleul <> parrain)
);
create index if not exists parrainages_parrain on public.parrainages (parrain, cree_le desc);
alter table public.parrainage_codes enable row level security;
alter table public.parrainages enable row level security;
drop policy if exists "codes : admin" on public.parrainage_codes;
create policy "codes : admin" on public.parrainage_codes for select to authenticated using ((select public.est_admin()));
drop policy if exists "parrainages : admin" on public.parrainages;
create policy "parrainages : admin" on public.parrainages for select to authenticated using ((select public.est_admin()));
revoke all on public.parrainage_codes, public.parrainages from anon, authenticated;
grant select on public.parrainage_codes, public.parrainages to authenticated;

create or replace function public.xp_detail(u uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  debut date; fin date := public.aujourdhui_tunis();
  suivi jsonb; jours integer; etudies integer; r jsonb := '{}'::jsonb; v integer;
begin
  select (u2.created_at at time zone 'Africa/Tunis')::date into debut from auth.users u2 where u2.id = u;
  if debut is null then return jsonb_build_object('total', 0); end if;
  select e.donnees into suivi from public.etat_etudiant e where e.user_id = u;
  suivi := coalesce(suivi, '{}'::jsonb);

  select count(*) into jours from (
    select public.date_sure(d) from unnest(public.liste_json(public.donnee_json(u, 'ya-days'))) d
      where public.date_sure(d) between debut and fin
    union
    select a.jour from public.activite a where a.user_id = u
  ) j;
  etudies := jours;
  jours := greatest(jours, 1);

  select count(*) * 50 into v from public.progression_videos p join public.videos x on x.id = p.video_id where p.user_id = u;
  r := r || jsonb_build_object('videos', v);
  select count(*) * 20 into v from public.notes n where n.id = any(public.liste_json(public.donnee_json(u, 'ya-notes-lues')));
  r := r || jsonb_build_object('notes', v);
  select count(*) * 15 into v from public.documents d where d.id = any(public.liste_json(public.donnee_json(u, 'ya-pdfs')));
  r := r || jsonb_build_object('fiches', v);

  select coalesce(sum(b * 15 + case when b = n then 30 else 0 end), 0) into v from (
    select q.n, least(max(t.score), q.n) b
    from public.tentatives_quiz t
    join (select note_id, count(*)::integer n from public.quiz_questions group by note_id) q on q.note_id = t.note_id
    where t.user_id = u group by q.note_id, q.n
  ) s;
  r := r || jsonb_build_object('quiz', v);

  select coalesce(sum(b * 15 + case when b = n then 30 else 0 end), 0) into v from (
    select q.n, least(public.entier_json(suivi -> 'ya-quiz-videos' -> q.video_id), q.n) b
    from (select video_id, count(*)::integer n from public.video_questions group by video_id) q
    where jsonb_typeof(suivi -> 'ya-quiz-videos' -> q.video_id) = 'number'
  ) s;
  r := r || jsonb_build_object('quiz_videos', v);

  select count(*) * 10 into v from public.reels x where x.id = any(public.liste_json(suivi -> 'ya-reels-vus'));
  r := r || jsonb_build_object('reels', v);
  r := r || jsonb_build_object('examen', least(public.entier_json(public.donnee_json(u, 'ya-exam-xp')), 180 * jours, 6000));
  select count(*) * 150 into v from public.certificats c where c.user_id = u and not c.revoque;
  r := r || jsonb_build_object('certificats', v);
  r := r || jsonb_build_object('pomodoro', least(public.entier_json(public.donnee_json(u, 'ya-pomos-total')), 16 * jours) * 25);

  select count(*) into v from jsonb_array_elements(case when jsonb_typeof(public.donnee_json(u, 'ya-todo')) = 'array' then public.donnee_json(u, 'ya-todo') else '[]'::jsonb end) t
    where jsonb_typeof(t) = 'object' and t ->> 'done' = 'true';
  r := r || jsonb_build_object('taches', least(v, 200, 30 * jours) * 10);
  r := r || jsonb_build_object('jours', etudies * 15);

  select least(count(*), 20) * 20 into v from public.questions q where q.user_id = u;
  r := r || jsonb_build_object('commentaires', v + least(public.entier_json(public.donnee_json(u, 'ya-props')), 5) * 40);

  select least(count(*), 500, 100 * jours) * 20 into v from public.exercices_reussis x where x.user_id = u;
  r := r || jsonb_build_object('exercices', v);

  select count(*) * 40 into v from jsonb_each_text(case when jsonb_typeof(public.donnee_json(u, 'ya-defis')) = 'object' then public.donnee_json(u, 'ya-defis') else '{}'::jsonb end) e
    where e.value = 'ok' and public.date_sure(e.key) between debut and fin;
  r := r || jsonb_build_object('defis', v);
  r := r || jsonb_build_object('revisions', least(public.entier_json(public.donnee_json(u, 'ya-srs-rev')), 2000, 150 * jours) * 5);
  r := r || jsonb_build_object('laboratoire', cardinality(array(select unnest(public.liste_json(public.donnee_json(u, 'ya-labs'))) intersect select unnest(array['poutre', 'ecoulement', 'engrenages']))) * 30);
  r := r || jsonb_build_object('badges', cardinality(array(select unnest(public.liste_json(public.donnee_json(u, 'ya-badges'))) intersect select unnest(public.badges_connus()))) * 50);

  select least(count(*), 20) * 100 into v from public.parrainages p where p.parrain = u and p.valide_le is not null;
  r := r || jsonb_build_object('parrainage', v + case when exists (select 1 from public.parrainages p where p.filleul = u and p.valide_le is not null) then 50 else 0 end);

  select sum(x.value::integer) into v from jsonb_each_text(r) x;
  return r || jsonb_build_object('total', least(coalesce(v, 0), 1000000));
end;
$$;

create or replace function public.parrainage_inscription() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.email_confirmed_at is not null and new.created_at > now() - interval '30 days' and coalesce(new.raw_user_meta_data ->> 'parrain', '') ~ '^[A-F0-9]{8}$' then
    begin
      insert into public.parrainages (filleul, parrain)
      select new.id, c.user_id from public.parrainage_codes c where c.code = new.raw_user_meta_data ->> 'parrain' and c.user_id <> new.id
      on conflict (filleul) do nothing;
    exception when others then raise warning 'parrainage : %', sqlerrm;
    end;
  end if;
  return null;
end;
$$;
drop trigger if exists c_parrainage on auth.users;
create trigger c_parrainage after insert or update of email_confirmed_at on auth.users
  for each row execute function public.parrainage_inscription();

create or replace function public.parrainage_valider() returns trigger
language plpgsql security definer set search_path = '' as $$
declare p public.parrainages; ami text;
begin
  update public.parrainages set valide_le = now() where filleul = new.user_id and valide_le is null returning * into p;
  if found then
    select nom into ami from public.profils where id = p.filleul;
    perform public.recalculer_xp(p.parrain);
    perform public.recalculer_xp(p.filleul);
    perform public.annoncer_perso(p.parrain, 'Votre invitation a réussi : ' || coalesce(ami, 'Étudiant'),
      case when (select count(*) from public.parrainages x where x.parrain = p.parrain and x.valide_le is not null) <= 20 then '+100 XP' end, '#parrainage');
  end if;
  return null;
end;
$$;
drop trigger if exists parrainage_premiere_lecon on public.progression_videos;
create trigger parrainage_premiere_lecon after insert on public.progression_videos for each row execute function public.parrainage_valider();

create or replace function public.mon_parrainage() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare moi uuid := auth.uid(); mon_code text;
begin
  if not exists (select 1 from public.profils p where p.id = moi and p.desactive_le is null) then raise exception 'non autorisé' using errcode = '42501'; end if;
  select code into mon_code from public.parrainage_codes where user_id = moi;
  while mon_code is null loop
    insert into public.parrainage_codes (user_id, code) values (moi, upper(substr(md5(gen_random_uuid()::text), 1, 8))) on conflict do nothing;
    select code into mon_code from public.parrainage_codes where user_id = moi;
  end loop;
  return jsonb_build_object('code', mon_code,
    'xp', (public.xp_detail(moi) ->> 'parrainage')::integer,
    'amis', (select coalesce(jsonb_agg(jsonb_build_object('nom', p.nom, 'photo', p.photo, 'valide', x.valide_le is not null, 'le', x.cree_le) order by x.cree_le desc), '[]')
             from (select * from public.parrainages y where y.parrain = moi order by y.cree_le desc limit 100) x join public.profils p on p.id = x.filleul));
end;
$$;

create table if not exists public.avis_formations (
  id           uuid primary key default gen_random_uuid(),
  playlist_id  text not null references public.playlists (id) on delete cascade,
  user_id      uuid not null references public.profils (id) on delete cascade,
  note         smallint not null check (note between 1 and 5),
  commentaire  text check (char_length(btrim(commentaire)) between 3 and 600),
  statut       text not null default 'attente' check (statut in ('attente', 'publie', 'refuse')),
  envoye_le    timestamptz not null default now(),
  decide_le    timestamptz,
  unique (playlist_id, user_id)
);
create index if not exists avis_statut on public.avis_formations (statut, envoye_le desc);
create index if not exists avis_auteur on public.avis_formations (user_id);
alter table public.avis_formations enable row level security;
drop policy if exists "avis : lire" on public.avis_formations;
create policy "avis : lire" on public.avis_formations for select to authenticated using (user_id = (select auth.uid()) or (select public.est_admin()));
revoke all on public.avis_formations from anon, authenticated;
grant select on public.avis_formations to authenticated;

create or replace function public.formation_finie(p_playlist text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.certificats c where c.user_id = auth.uid() and c.playlist_id = p_playlist and not c.revoque)
      or (select count(*) > 0 and count(*) = count(pv.video_id)
          from public.videos v left join public.progression_videos pv on pv.video_id = v.id and pv.user_id = auth.uid()
          where v.playlist_id = p_playlist and v.publie
            and exists (select 1 from public.videos_versions vv where vv.video_id = v.id and (coalesce(vv.youtube, '') <> '' or coalesce(vv.fichier, '') <> '')));
$$;

create or replace function public.avis_enregistrer(p_playlist text, p_note integer, p_commentaire text) returns void
language plpgsql security definer set search_path = '' as $$
declare moi uuid := auth.uid(); mon_nom text; formation text; avant text;
begin
  select p.nom into mon_nom from public.profils p where p.id = moi and p.desactive_le is null;
  if not found then raise exception 'non autorisé' using errcode = '42501'; end if;
  select titre into formation from public.playlists where id = p_playlist and publie;
  if not found or not public.formation_finie(p_playlist) then raise exception 'formation non terminée' using errcode = 'YA201'; end if;
  select statut into avant from public.avis_formations where playlist_id = p_playlist and user_id = moi for update;
  insert into public.avis_formations (playlist_id, user_id, note, commentaire) values (p_playlist, moi, p_note, nullif(btrim(p_commentaire), ''))
  on conflict (playlist_id, user_id) do update set note = excluded.note, commentaire = excluded.commentaire, statut = 'attente', envoye_le = now(), decide_le = null;
  if avant is distinct from 'attente' then
    insert into public.annonces (titre, texte, lien, genre)
    values ('Nouvel avis à valider', left(coalesce(mon_nom, 'Étudiant') || ' · ' || p_note || '/5 · ' || formation, 1000), 'https://waladmr.github.io/wala-s_portfolio/admin.html#avis', 'bilan');
  end if;
end;
$$;

create or replace function public.avis_retirer(p_playlist text) returns void
language sql security definer set search_path = '' as $$
  delete from public.avis_formations where playlist_id = p_playlist and user_id = auth.uid();
$$;

create or replace function public.avis_publics(p_playlist text) returns table (nom text, photo text, note smallint, commentaire text, le timestamptz)
language sql stable security definer set search_path = '' as $$
  select p.nom, p.photo, a.note, a.commentaire, a.envoye_le
  from public.avis_formations a join public.profils p on p.id = a.user_id
  where a.playlist_id = p_playlist and a.statut = 'publie' and p.desactive_le is null and auth.uid() is not null
  order by a.commentaire is null, a.envoye_le desc limit 200;
$$;

create or replace function public.admin_avis_decider(p_id uuid, p_statut text) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.avis_formations; formation text;
begin
  if not coalesce(public.est_admin(), false) then raise exception 'réservé au fondateur' using errcode = '42501'; end if;
  if p_statut is null or p_statut not in ('publie', 'refuse') then raise exception 'statut inconnu' using errcode = 'YA104'; end if;
  update public.avis_formations set statut = p_statut, decide_le = now() where id = p_id and statut <> p_statut returning * into a;
  if not found then raise exception 'rien à changer' using errcode = 'YA107'; end if;
  select titre into formation from public.playlists where id = a.playlist_id;
  perform public.annoncer_perso(a.user_id, case p_statut when 'publie' then 'Votre avis est en ligne : ' else 'Votre avis n’a pas été publié : ' end || formation, null, '#playlist-' || a.playlist_id);
end;
$$;

revoke all on function public.enseignant_de(text), public.question_auteur(), public.question_prevenir(), public.parrainage_inscription(), public.parrainage_valider(), public.xp_detail(uuid) from public, anon, authenticated;
grant execute on function public.enseignant_de(text) to authenticated;
revoke all on function public.mon_parrainage(), public.formation_finie(text), public.avis_enregistrer(text, integer, text), public.avis_retirer(text), public.avis_publics(text), public.admin_avis_decider(uuid, text) from public, anon;
grant execute on function public.mon_parrainage(), public.formation_finie(text), public.avis_enregistrer(text, integer, text), public.avis_retirer(text), public.avis_publics(text), public.admin_avis_decider(uuid, text) to authenticated;
revoke all on function public.reveil() from public;
grant execute on function public.reveil() to anon, authenticated;

select 'ok' as communaute;
