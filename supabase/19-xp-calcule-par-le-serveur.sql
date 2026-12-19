alter table public.classement add column if not exists xp_acquis integer not null default 0 check (xp_acquis between 0 and 1000000);

create or replace function public.donnee_json(u uuid, k text) returns jsonb
language plpgsql stable set search_path = '' as $$
declare v text;
begin
  select d.valeur into v from public.donnees_etudiant d where d.user_id = u and d.cle = k;
  if v is null then return null; end if;
  return v::jsonb;
exception when others then return null;
end;
$$;

create or replace function public.entier_json(j jsonb) returns integer
language plpgsql immutable set search_path = '' as $$
begin
  if j is null or jsonb_typeof(j) <> 'number' then return 0; end if;
  return least(greatest((j #>> '{}')::numeric, 0), 1000000)::integer;
exception when others then return 0;
end;
$$;

create or replace function public.liste_json(j jsonb) returns text[]
language sql immutable set search_path = '' as $$
  select coalesce(array_agg(distinct e), '{}') from jsonb_array_elements_text(case when jsonb_typeof(j) = 'array' then j else '[]'::jsonb end) e
$$;

create or replace function public.date_sure(t text) returns date
language plpgsql immutable set search_path = '' as $$
begin
  if t !~ '^\d{4}-\d{2}-\d{2}$' then return null; end if;
  return t::date;
exception when others then return null;
end;
$$;

create or replace function public.badges_connus() returns text[]
language sql immutable set search_path = '' as $$
  select array['premiers-pas', 'lecteur', 'premier-quiz', 'sans-faute', 'expert-quiz', 'collection', 'tour-themes', 'diplome',
    'communaute', 'proposition', 'major', 'concentre', 'organise', 'appli', 'premier-reel', 'fan-reels', 'tous-reels', 'quiz-videos',
    'champion-semaine', 'polyglotte', 'calculateur', 'defi7', 'memoire', 'labo']
$$;

create or replace function public.niveau_de_xp(x integer) returns smallint
language sql immutable set search_path = '' as $$
  select coalesce(max(l), 1)::smallint from generate_series(1, 100) l where public.xp_du_niveau(l) <= greatest(x, 0)
$$;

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

  select sum(x.value::integer) into v from jsonb_each_text(r) x;
  return r || jsonb_build_object('total', least(coalesce(v, 0), 1000000));
end;
$$;

create or replace function public.recalculer_xp(u uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare total integer; b text[];
begin
  if u is null or not exists (select 1 from auth.users where id = u) then return; end if;
  total := (public.xp_detail(u) ->> 'total')::integer;
  b := array(select unnest(public.liste_json(public.donnee_json(u, 'ya-badges'))) intersect select unnest(public.badges_connus()));
  insert into public.classement (user_id) values (u) on conflict (user_id) do nothing;
  update public.classement c
     set xp = least(total + c.xp_acquis, 1000000),
         niveau = public.niveau_de_xp(least(total + c.xp_acquis, 1000000)),
         badges = b
   where c.user_id = u
     and (c.xp, c.badges) is distinct from (least(total + c.xp_acquis, 1000000), b);
end;
$$;

create or replace function public.xp_apres_changement() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.recalculer_xp(l.user_id) from (select distinct user_id from lignes) l;
  return null;
end;
$$;

do $$ declare t text; begin
  foreach t in array array['donnees_etudiant', 'etat_etudiant', 'progression_videos', 'tentatives_quiz', 'exercices_reussis', 'certificats', 'questions', 'activite'] loop
    execute format('drop trigger if exists xp_insertion on public.%I', t);
    execute format('drop trigger if exists xp_modification on public.%I', t);
    execute format('drop trigger if exists xp_suppression on public.%I', t);
    execute format('create trigger xp_insertion after insert on public.%I referencing new table as lignes for each statement execute function public.xp_apres_changement()', t);
    execute format('create trigger xp_suppression after delete on public.%I referencing old table as lignes for each statement execute function public.xp_apres_changement()', t);
    if t <> 'activite' then
      execute format('create trigger xp_modification after update on public.%I referencing new table as lignes for each statement execute function public.xp_apres_changement()', t);
    end if;
  end loop;
end $$;

drop trigger if exists vers_classement on public.donnees_etudiant;
drop function if exists public.donnees_vers_classement();

create or replace function public.mon_xp() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare moi uuid := auth.uid();
begin
  if moi is null then raise exception 'non connecté' using errcode = '42501'; end if;
  perform public.recalculer_xp(moi);
  return (select jsonb_build_object('xp', c.xp, 'niveau', c.niveau, 'badges', c.badges, 'acquis', c.xp_acquis, 'detail', public.xp_detail(moi))
          from public.classement c where c.user_id = moi);
end;
$$;

drop policy if exists "classement : le sien" on public.classement;
drop policy if exists "classement : modifier" on public.classement;
drop policy if exists "classement : visibilité" on public.classement;
revoke insert, update on public.classement from authenticated, anon;
grant update (visible) on public.classement to authenticated;
create policy "classement : visibilité" on public.classement for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

revoke all on function public.donnee_json(uuid, text) from public, anon, authenticated;
revoke all on function public.date_sure(text) from public, anon;
revoke all on function public.entier_json(jsonb) from public, anon;
revoke all on function public.liste_json(jsonb) from public, anon;
revoke all on function public.badges_connus() from public, anon;
revoke all on function public.niveau_de_xp(integer) from public, anon;
revoke all on function public.xp_detail(uuid) from public, anon, authenticated;
revoke all on function public.recalculer_xp(uuid) from public, anon, authenticated;
revoke all on function public.xp_apres_changement() from public, anon, authenticated;
revoke all on function public.mon_xp() from public, anon;
grant execute on function public.mon_xp() to authenticated;

update public.classement c set xp_acquis = greatest(0, c.xp - (public.xp_detail(c.user_id) ->> 'total')::integer) where not c.fondateur;
select public.recalculer_xp(user_id) from public.classement;

select count(*) as comptes, sum(xp) as xp_total, sum(xp_acquis) as xp_acquis from public.classement;
