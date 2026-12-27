create table if not exists public.duels (
  id        uuid primary key default gen_random_uuid(),
  code      text not null unique check (code ~ '^[A-Z2-9]{6}$'),
  langue    text not null default 'fr' check (langue in ('fr', 'en')),
  ouvert    boolean not null default false,
  joueur1   uuid not null references public.profils (id) on delete cascade,
  joueur2   uuid references public.profils (id) on delete cascade,
  questions jsonb not null,
  reponses1 jsonb not null default '{}'::jsonb,
  reponses2 jsonb not null default '{}'::jsonb,
  score1    integer not null default 0,
  score2    integer not null default 0,
  numero    smallint not null default 0,
  depuis    timestamptz,
  statut    text not null default 'attente' check (statut in ('attente', 'encours', 'fini', 'annule')),
  gagnant   smallint check (gagnant between 0 and 2),
  forfait   boolean not null default false,
  vu1       timestamptz not null default now(),
  vu2       timestamptz,
  cree_le   timestamptz not null default now(),
  fini_le   timestamptz,
  check (joueur1 is distinct from joueur2)
);
create index if not exists duels_joueur1 on public.duels (joueur1, cree_le);
create index if not exists duels_joueur2 on public.duels (joueur2, cree_le);
create index if not exists duels_attente on public.duels (cree_le) where statut = 'attente';

create table if not exists public.jeux_scores (
  user_id uuid not null references public.profils (id) on delete cascade,
  jeu     text not null check (jeu in ('pont', 'moteur')),
  niveau  smallint not null check (niveau between 1 and 6),
  score   integer not null check (score between 1 and 1000000),
  fait_le timestamptz not null default now(),
  primary key (user_id, jeu, niveau)
);
create index if not exists jeux_scores_palmares on public.jeux_scores (jeu, niveau, score);

create table if not exists public.usines (
  user_id    uuid primary key references public.profils (id) on delete cascade,
  nom        text not null default '' check (char_length(nom) <= 40),
  teinte     smallint not null default 0 check (teinte between 0 and 5),
  plan       jsonb not null default '[]'::jsonb check (jsonb_typeof(plan) = 'array' and pg_column_size(plan) <= 6000),
  ouverte    boolean not null default true,
  modifie_le timestamptz not null default now()
);
create index if not exists usines_ouvertes on public.usines (modifie_le desc) where ouverte;

alter table public.duels       enable row level security;
alter table public.jeux_scores enable row level security;
alter table public.usines      enable row level security;
revoke all on public.duels, public.jeux_scores, public.usines from anon, authenticated;

create or replace function public.xp_jeux(u uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select ((select coalesce(count(*) * 60, 0) from public.jeux_scores s where s.user_id = u and s.jeu = 'pont')
    + (select coalesce(count(*) * 100, 0) from public.jeux_scores s where s.user_id = u and s.jeu = 'moteur')
    + (select case when exists (select 1 from public.usines f where f.user_id = u) then 50 else 0 end)
    + (select coalesce(sum(least(g, 5) * 30 + least(p, 5) * 10), 0) from (
        select (d.fini_le at time zone 'Africa/Tunis')::date,
               count(*) filter (where d.gagnant = case when d.joueur1 = u then 1 else 2 end) g,
               count(*) filter (where not d.forfait) p
        from public.duels d where d.statut = 'fini' and u in (d.joueur1, d.joueur2) group by 1) j))::integer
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

  select least(count(*), 20) * 100 into v from public.parrainages p where p.parrain = u and p.valide_le is not null;
  r := r || jsonb_build_object('parrainage', v + case when exists (select 1 from public.parrainages p where p.filleul = u and p.valide_le is not null) then 50 else 0 end);

  select count(*) / 10 * 100 into v from public.progression_videos p join public.videos x on x.id = p.video_id where p.user_id = u;
  r := r || jsonb_build_object('paliers_lecons', v);
  select count(*) / 5 * 100 into v from (select video_id, count(*)::integer n from public.video_questions group by video_id) q
    where jsonb_typeof(suivi -> 'ya-quiz-videos' -> q.video_id) = 'number' and public.entier_json(suivi -> 'ya-quiz-videos' -> q.video_id) >= q.n;
  r := r || jsonb_build_object('paliers_quiz', v);
  select count(*) * 60 into v from (
    select date_trunc('week', j.jour) from (
      select public.date_sure(d) jour from unnest(public.liste_json(public.donnee_json(u, 'ya-days'))) d where public.date_sure(d) between debut and fin
      union
      select a.jour from public.activite a where a.user_id = u
    ) j group by 1 having count(*) >= 5
  ) s;
  r := r || jsonb_build_object('semaines', v);
  select count(*) * 30 into v from public.avis_formations a where a.user_id = u and a.statut <> 'refuse';
  r := r || jsonb_build_object('avis', v);
  select case when exists (select 1 from public.profils_fiches f where f.user_id = u and char_length(btrim(coalesce(f.bio, ''))) >= 10
    and coalesce(btrim(f.etablissement), '') <> '' and cardinality(f.competences) >= 3) then 80 else 0 end into v;
  r := r || jsonb_build_object('profil', v);

  r := r || jsonb_build_object('jeux', public.xp_jeux(u));

  select sum(x.value::integer) into v from jsonb_each_text(r) x;
  return r || jsonb_build_object('total', least(coalesce(v, 0), 1000000));
end;
$$;

create or replace function public.duel_questions(p_langue text) returns jsonb
language sql volatile security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('q', t.question, 'c', to_jsonb(t.choix), 'b', t.bonne, 'e', t.explication)), '[]'::jsonb) from (
    select x.question, x.choix, x.bonne, x.explication from (
      select q.question, q.choix, q.bonne, q.explication,
        case when p.langue = 'en' or exists (select 1 from public.videos_versions vv where vv.video_id = v.id and vv.titre ilike '%(English)%') then 'en' else 'fr' end langue
      from public.video_questions q join public.videos v on v.id = q.video_id and v.publie left join public.playlists p on p.id = v.playlist_id
      union all
      select q.question, q.choix, q.bonne, q.explication, 'fr' from public.quiz_questions q join public.notes n on n.id = q.note_id
    ) x where x.langue = p_langue and cardinality(x.choix) between 2 and 6 order by random() limit 5
  ) t
$$;

create or replace function public.duel_creer(p_langue text default 'fr', p_ouvert boolean default false) returns uuid
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); qs jsonb; c text; nouveau uuid; alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  if (select count(*) from public.duels d where d.joueur1 = moi and d.cree_le > now() - interval '1 day') >= 80 then
    raise exception 'YA:trop_de_duels' using errcode = 'P0001';
  end if;
  update public.duels d set statut = 'annule', questions = '[]'::jsonb where d.statut = 'attente' and (d.joueur1 = moi or d.cree_le < now() - interval '2 hours');
  update public.duels d set questions = '[]'::jsonb where d.statut = 'fini' and d.fini_le < now() - interval '1 day' and d.questions <> '[]'::jsonb;
  qs := public.duel_questions(case when p_langue = 'en' then 'en' else 'fr' end);
  if jsonb_array_length(qs) < 5 then raise exception 'YA:pas_de_questions' using errcode = 'P0002'; end if;
  loop
    select string_agg(substr(alphabet, 1 + floor(random() * 32)::integer, 1), '') into c from generate_series(1, 6);
    exit when not exists (select 1 from public.duels d where d.code = c);
  end loop;
  insert into public.duels (code, langue, ouvert, joueur1, questions) values (c, case when p_langue = 'en' then 'en' else 'fr' end, coalesce(p_ouvert, false), moi, qs) returning id into nouveau;
  return nouveau;
end;
$$;

create or replace function public.duel_rejoindre(p_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); d public.duels;
begin
  select * into d from public.duels x where x.code = upper(btrim(p_code)) for update;
  if not found or d.statut = 'annule' then raise exception 'YA:duel_introuvable' using errcode = 'P0002'; end if;
  if moi = d.joueur1 or moi = d.joueur2 then return d.id; end if;
  if d.statut <> 'attente' or d.cree_le < now() - interval '2 hours' then raise exception 'YA:duel_complet' using errcode = 'P0001'; end if;
  if public.bloque_entre(moi, d.joueur1) then raise exception 'YA:duel_introuvable' using errcode = 'P0002'; end if;
  update public.duels set joueur2 = moi, statut = 'encours', depuis = clock_timestamp() + interval '5 seconds', vu2 = clock_timestamp(), vu1 = clock_timestamp() where id = d.id;
  return d.id;
end;
$$;

create or replace function public.duel_chercher(p_langue text default 'fr') returns uuid
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); trouve uuid; lg text := case when p_langue = 'en' then 'en' else 'fr' end;
begin
  select d.id into trouve from public.duels d
    where d.statut = 'attente' and d.ouvert and d.langue = lg and d.joueur1 <> moi and d.vu1 > now() - interval '12 seconds' and not public.bloque_entre(moi, d.joueur1)
    order by d.cree_le limit 1 for update skip locked;
  if trouve is null then return public.duel_creer(lg, true); end if;
  update public.duels set statut = 'annule', questions = '[]'::jsonb where joueur1 = moi and statut = 'attente';
  update public.duels set joueur2 = moi, statut = 'encours', depuis = clock_timestamp() + interval '5 seconds', vu2 = clock_timestamp(), vu1 = clock_timestamp() where id = trouve;
  return trouve;
end;
$$;

create or replace function public.duel_finir(p_id uuid, p_gagnant smallint, p_forfait boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare d public.duels;
begin
  update public.duels set statut = 'fini', fini_le = clock_timestamp(), forfait = p_forfait,
    gagnant = coalesce(p_gagnant, case when score1 > score2 then 1 when score2 > score1 then 2 else 0 end)
    where id = p_id and statut = 'encours' returning * into d;
  if found then perform public.recalculer_xp(d.joueur1); perform public.recalculer_xp(d.joueur2); end if;
end;
$$;

create or replace function public.duel_avancer(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare d public.duels; m timestamptz := clock_timestamp();
begin
  select * into d from public.duels where id = p_id for update;
  if d.statut <> 'encours' then return; end if;
  if d.vu1 < m - interval '25 seconds' and d.vu2 >= m - interval '25 seconds' then perform public.duel_finir(p_id, 2::smallint, true); return; end if;
  if d.vu2 < m - interval '25 seconds' and d.vu1 >= m - interval '25 seconds' then perform public.duel_finir(p_id, 1::smallint, true); return; end if;
  if m < d.depuis then return; end if;
  if (d.reponses1 ? d.numero::text and d.reponses2 ? d.numero::text) or m >= d.depuis + interval '20 seconds' then
    if d.numero >= 4 then perform public.duel_finir(p_id, null, false);
    else update public.duels set numero = numero + 1, depuis = m + interval '4 seconds' where id = p_id; end if;
  end if;
end;
$$;

create or replace function public.duel_joueur(u uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'nom', coalesce(nullif(btrim(p.nom), ''), 'Étudiant'), 'photo', p.photo, 'niveau', coalesce(c.niveau, 1))
  from public.profils p left join public.classement c on c.user_id = p.id where p.id = u
$$;

create or replace function public.duel_etat(p_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); d public.duels; n smallint; m timestamptz; r jsonb; miennes jsonb; siennes jsonb; q jsonb; prec integer;
begin
  update public.duels set vu1 = case when joueur1 = moi then clock_timestamp() else vu1 end, vu2 = case when joueur2 = moi then clock_timestamp() else vu2 end
    where id = p_id and moi in (joueur1, joueur2) and statut in ('attente', 'encours');
  perform public.duel_avancer(p_id) from public.duels x where x.id = p_id and moi in (x.joueur1, x.joueur2);
  select * into d from public.duels x where x.id = p_id and moi in (x.joueur1, x.joueur2);
  if not found then raise exception 'YA:duel_introuvable' using errcode = 'P0002'; end if;
  m := clock_timestamp();
  n := case when moi = d.joueur1 then 1 else 2 end;
  miennes := case when n = 1 then d.reponses1 else d.reponses2 end; siennes := case when n = 1 then d.reponses2 else d.reponses1 end;
  r := jsonb_build_object('id', d.id, 'code', d.code, 'statut', d.statut, 'langue', d.langue, 'numero', d.numero, 'total', 5,
    'moi', public.duel_joueur(moi), 'lui', public.duel_joueur(case when n = 1 then d.joueur2 else d.joueur1 end),
    'score', jsonb_build_array(case when n = 1 then d.score1 else d.score2 end, case when n = 1 then d.score2 else d.score1 end));
  if d.statut = 'encours' then
    if m < d.depuis then
      r := r || jsonb_build_object('phase', case when d.numero = 0 then 'compte' else 'correction' end, 'reste', ceil(extract(epoch from d.depuis - m) * 1000));
      prec := d.numero - 1;
      if prec >= 0 then
        q := d.questions -> prec;
        r := r || jsonb_build_object('question', q, 'moi_choix', miennes -> prec::text, 'lui_choix', siennes -> prec::text);
      end if;
    else
      q := d.questions -> d.numero::integer;
      r := r || jsonb_build_object('phase', 'question', 'reste', greatest(0, ceil(extract(epoch from d.depuis + interval '20 seconds' - m) * 1000)),
        'question', q - 'b' - 'e', 'moi_choix', miennes -> d.numero::text -> 'c', 'lui_repondu', siennes ? d.numero::text);
    end if;
  elsif d.statut = 'fini' then
    r := r || jsonb_build_object('phase', 'fini', 'resultat', case when d.gagnant = 0 then 'nul' when d.gagnant = n then 'gagne' else 'perdu' end, 'forfait', d.forfait,
      'bilan', case when d.questions = '[]'::jsonb then '[]'::jsonb else (select jsonb_agg(x.value || jsonb_build_object('moi', miennes -> (x.ordinality - 1)::text -> 'c', 'lui', siennes -> (x.ordinality - 1)::text -> 'c') order by x.ordinality)
        from jsonb_array_elements(d.questions) with ordinality x where x.ordinality <= d.numero + 1) end);
  else r := r || jsonb_build_object('phase', d.statut); end if;
  return r;
end;
$$;

create or replace function public.duel_repondre(p_id uuid, p_numero integer, p_choix integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); d public.duels; m timestamptz; pts integer := 0; rep jsonb;
begin
  select * into d from public.duels x where x.id = p_id and moi in (x.joueur1, x.joueur2) for update;
  if not found then raise exception 'YA:duel_introuvable' using errcode = 'P0002'; end if;
  m := clock_timestamp();
  if d.statut = 'encours' and d.numero = p_numero and m >= d.depuis and m < d.depuis + interval '21 seconds'
     and p_choix between 0 and jsonb_array_length(d.questions -> p_numero -> 'c') - 1
     and not (case when moi = d.joueur1 then d.reponses1 else d.reponses2 end) ? p_numero::text then
    if (d.questions -> p_numero ->> 'b')::integer = p_choix then
      pts := 100 + floor(50 * greatest(0, extract(epoch from d.depuis + interval '20 seconds' - m)) / 20)::integer;
    end if;
    rep := jsonb_build_object(p_numero::text, jsonb_build_object('c', p_choix, 'p', pts));
    if moi = d.joueur1 then update public.duels set reponses1 = reponses1 || rep, score1 = score1 + pts where id = p_id;
    else update public.duels set reponses2 = reponses2 || rep, score2 = score2 + pts where id = p_id; end if;
  end if;
  return public.duel_etat(p_id);
end;
$$;

create or replace function public.duel_quitter(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); d public.duels;
begin
  select * into d from public.duels x where x.id = p_id and moi in (x.joueur1, x.joueur2) for update;
  if not found then return; end if;
  if d.statut = 'attente' then update public.duels set statut = 'annule', questions = '[]'::jsonb where id = p_id;
  elsif d.statut = 'encours' then perform public.duel_finir(p_id, (case when moi = d.joueur1 then 2 else 1 end)::smallint, true); end if;
end;
$$;

create or replace function public.mes_duels() returns jsonb
language sql stable security definer set search_path = '' as $$
  with moi as (select public.msg_moi() u), d as (
    select x.*, case when x.joueur1 = moi.u then 1 else 2 end n, case when x.joueur1 = moi.u then x.joueur2 else x.joueur1 end autre
    from public.duels x, moi where x.statut = 'fini' and moi.u in (x.joueur1, x.joueur2))
  select jsonb_build_object('joues', (select count(*) from d), 'gagnes', (select count(*) from d where gagnant = n),
    'derniers', coalesce((select jsonb_agg(jsonb_build_object('nom', coalesce(nullif(btrim(p.nom), ''), 'Étudiant'), 'photo', p.photo, 'le', l.fini_le,
        'score', jsonb_build_array(case when l.n = 1 then l.score1 else l.score2 end, case when l.n = 1 then l.score2 else l.score1 end),
        'resultat', case when l.gagnant = 0 then 'nul' when l.gagnant = l.n then 'gagne' else 'perdu' end) order by l.fini_le desc)
      from (select * from d order by fini_le desc limit 5) l join public.profils p on p.id = l.autre), '[]'::jsonb))
$$;

create or replace function public.jeu_score(p_jeu text, p_niveau integer, p_score integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); mini integer;
begin
  mini := case when p_jeu = 'pont' then (array[150, 250, 350, 450, 550, 700])[p_niveau] when p_jeu = 'moteur' and p_niveau = 1 then 120 end;
  if mini is null or p_score is null or p_score < mini or p_score > 1000000 then raise exception 'YA:score_invalide' using errcode = '22023'; end if;
  insert into public.jeux_scores as s (user_id, jeu, niveau, score) values (moi, p_jeu, p_niveau, p_score)
    on conflict (user_id, jeu, niveau) do update set score = excluded.score, fait_le = now() where excluded.score < s.score;
  return public.jeu_palmares(p_jeu, p_niveau);
end;
$$;

create or replace function public.jeu_palmares(p_jeu text, p_niveau integer) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare moi uuid := public.msg_moi();
begin
  return (with s as (
    select x.user_id, x.score, rank() over (order by x.score) rang, x.fait_le from public.jeux_scores x join public.profils p on p.id = x.user_id and p.desactive_le is null
      left join public.classement c on c.user_id = x.user_id
      where x.jeu = p_jeu and x.niveau = p_niveau and (coalesce(c.visible, true) or x.user_id = moi))
    select jsonb_build_object('joueurs', (select count(*) from s), 'moi', (select jsonb_build_object('rang', s.rang, 'score', s.score) from s where s.user_id = moi),
      'premiers', coalesce((select jsonb_agg(jsonb_build_object('nom', coalesce(nullif(btrim(p.nom), ''), 'Étudiant'), 'photo', p.photo, 'score', l.score, 'rang', l.rang, 'moi', l.user_id = moi) order by l.rang, l.fait_le)
        from (select * from s order by rang, fait_le limit 5) l join public.profils p on p.id = l.user_id), '[]'::jsonb)));
end;
$$;

create or replace function public.usine_enregistrer(p_nom text, p_teinte integer, p_plan jsonb, p_ouverte boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi();
begin
  if jsonb_typeof(p_plan) <> 'array' or jsonb_array_length(p_plan) > 20 or exists (select 1 from jsonb_array_elements(p_plan) e
      where jsonb_typeof(e) <> 'object' or coalesce(e ->> 'm', '') !~ '^[a-z0-9]{2,20}$' or coalesce(e ->> 'x', '') !~ '^[0-9]$' or coalesce(e ->> 'z', '') !~ '^[0-9]$' or coalesce(e ->> 'r', '') !~ '^[0-3]$') then
    raise exception 'YA:plan_invalide' using errcode = '22023';
  end if;
  insert into public.usines (user_id, nom, teinte, plan, ouverte) values (moi, left(btrim(coalesce(p_nom, '')), 40), least(greatest(coalesce(p_teinte, 0), 0), 5), p_plan, coalesce(p_ouverte, true))
    on conflict (user_id) do update set nom = excluded.nom, teinte = excluded.teinte, plan = excluded.plan, ouverte = excluded.ouverte, modifie_le = now();
end;
$$;

create or replace function public.usine_voir(p_id uuid default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); qui uuid := coalesce(p_id, moi);
begin
  if qui <> moi and (public.bloque_entre(moi, qui) or not exists (select 1 from public.usines f join public.profils p on p.id = f.user_id where f.user_id = qui and f.ouverte and p.desactive_le is null)) then
    raise exception 'YA:usine_fermee' using errcode = 'P0002';
  end if;
  return (select jsonb_build_object('moi', qui = moi, 'joueur', public.duel_joueur(qui),
    'lecons', (select count(*) from public.progression_videos v where v.user_id = qui),
    'nom', f.nom, 'teinte', coalesce(f.teinte, 0), 'plan', coalesce(f.plan, '[]'::jsonb), 'ouverte', coalesce(f.ouverte, true), 'existe', f.user_id is not null)
    from (select 1) z left join public.usines f on f.user_id = qui);
end;
$$;

create or replace function public.usines_a_visiter() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare moi uuid := public.msg_moi();
begin
  return coalesce((select jsonb_agg(jsonb_build_object('id', l.user_id, 'usine', l.nom, 'nom', l.proprietaire, 'photo', l.photo, 'machines', jsonb_array_length(l.plan)) order by l.modifie_le desc) from (
    select f.user_id, f.nom, coalesce(nullif(btrim(p.nom), ''), 'Étudiant') proprietaire, p.photo, f.plan, f.modifie_le from public.usines f join public.profils p on p.id = f.user_id
    where f.ouverte and f.user_id <> moi and p.desactive_le is null and not public.bloque_entre(moi, f.user_id) order by f.modifie_le desc limit 12) l), '[]'::jsonb);
end;
$$;

do $$ declare t text; begin
  foreach t in array array['jeux_scores', 'usines'] loop
    execute format('drop trigger if exists xp_insertion on public.%I', t);
    execute format('drop trigger if exists xp_suppression on public.%I', t);
    execute format('create trigger xp_insertion after insert on public.%I referencing new table as lignes for each statement execute function public.xp_apres_changement()', t);
    execute format('create trigger xp_suppression after delete on public.%I referencing old table as lignes for each statement execute function public.xp_apres_changement()', t);
  end loop;
end $$;

revoke all on function public.xp_jeux(uuid), public.duel_questions(text), public.duel_finir(uuid, smallint, boolean), public.duel_avancer(uuid), public.duel_joueur(uuid) from public, anon, authenticated;
revoke all on function public.duel_creer(text, boolean), public.duel_rejoindre(text), public.duel_chercher(text), public.duel_etat(uuid), public.duel_repondre(uuid, integer, integer), public.duel_quitter(uuid), public.mes_duels(),
  public.jeu_score(text, integer, integer), public.jeu_palmares(text, integer), public.usine_enregistrer(text, integer, jsonb, boolean), public.usine_voir(uuid), public.usines_a_visiter() from public, anon;
grant execute on function public.duel_creer(text, boolean), public.duel_rejoindre(text), public.duel_chercher(text), public.duel_etat(uuid), public.duel_repondre(uuid, integer, integer), public.duel_quitter(uuid), public.mes_duels(),
  public.jeu_score(text, integer, integer), public.jeu_palmares(text, integer), public.usine_enregistrer(text, integer, jsonb, boolean), public.usine_voir(uuid), public.usines_a_visiter() to authenticated;

select 'ok' as jeux;
