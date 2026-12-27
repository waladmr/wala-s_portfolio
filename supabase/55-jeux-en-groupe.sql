alter table public.jeux_scores drop constraint if exists jeux_scores_jeu_check;
alter table public.jeux_scores add constraint jeux_scores_jeu_check check (jeu in ('pont', 'moteur', 'crash', 'vent', 'sons'));

create table if not exists public.evasions (
  id       uuid primary key default gen_random_uuid(),
  code     text not null unique check (code ~ '^[A-Z2-9]{6}$'),
  hote     uuid not null references public.profils (id) on delete cascade,
  statut   text not null default 'attente' check (statut in ('attente', 'encours', 'gagne', 'perdu', 'annule')),
  etape    smallint not null default 0 check (etape between 0 and 6),
  enigmes  jsonb not null,
  aides    integer[] not null default '{}',
  penalite integer not null default 0,
  erreurs  integer not null default 0,
  messages jsonb not null default '[]'::jsonb,
  cree_le  timestamptz not null default now(),
  debut    timestamptz,
  fini_le  timestamptz
);
create table if not exists public.evasion_joueurs (
  evasion_id uuid not null references public.evasions (id) on delete cascade,
  user_id    uuid not null references public.profils (id) on delete cascade,
  place      smallint not null check (place between 1 and 4),
  vu         timestamptz not null default now(),
  primary key (evasion_id, user_id),
  unique (evasion_id, place)
);
create index if not exists evasion_joueurs_user on public.evasion_joueurs (user_id);
create index if not exists evasions_hote on public.evasions (hote, cree_le);

create table if not exists public.quiz_directs (
  id        uuid primary key default gen_random_uuid(),
  code      text not null unique check (code ~ '^[A-Z2-9]{6}$'),
  hote      uuid not null references public.profils (id) on delete cascade,
  titre     text not null default '' check (char_length(titre) <= 120),
  langue    text not null default 'fr' check (langue in ('fr', 'en')),
  questions jsonb not null,
  total     smallint not null check (total between 1 and 20),
  duree     smallint not null default 20 check (duree between 10 and 60),
  numero    smallint not null default 0,
  phase     text not null default 'salle' check (phase in ('salle', 'question', 'correction', 'fini', 'annule')),
  depuis    timestamptz,
  nombre    integer not null default 0,
  cree_le   timestamptz not null default now(),
  fini_le   timestamptz
);
create table if not exists public.quiz_direct_joueurs (
  quiz_id  uuid not null references public.quiz_directs (id) on delete cascade,
  user_id  uuid not null references public.profils (id) on delete cascade,
  score    integer not null default 0,
  serie    smallint not null default 0,
  reponses jsonb not null default '{}'::jsonb,
  rang     integer,
  entre_le timestamptz not null default now(),
  primary key (quiz_id, user_id)
);
create index if not exists quiz_direct_joueurs_user on public.quiz_direct_joueurs (user_id);
create index if not exists quiz_directs_hote on public.quiz_directs (hote, cree_le);

alter table public.evasions            enable row level security;
alter table public.evasion_joueurs     enable row level security;
alter table public.quiz_directs        enable row level security;
alter table public.quiz_direct_joueurs enable row level security;
revoke all on public.evasions, public.evasion_joueurs, public.quiz_directs, public.quiz_direct_joueurs from anon, authenticated;

create or replace function public.xp_jeux(u uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select ((select coalesce(count(*) * 60, 0) from public.jeux_scores s where s.user_id = u and s.jeu = 'pont')
    + (select coalesce(count(*) * 100, 0) from public.jeux_scores s where s.user_id = u and s.jeu = 'moteur')
    + (select coalesce(sum(case s.jeu when 'crash' then 20 when 'vent' then 50 when 'sons' then 40 else 0 end), 0) from public.jeux_scores s where s.user_id = u)
    + (select coalesce(sum(least(n, 2) * 80), 0) from (
        select (e.fini_le at time zone 'Africa/Tunis')::date, count(*) n from public.evasions e join public.evasion_joueurs j on j.evasion_id = e.id and j.user_id = u
        where e.statut = 'gagne' and (select count(*) from public.evasion_joueurs k where k.evasion_id = e.id) > 1 group by 1) z)
    + (select coalesce(sum(pts), 0) from (
        select 10 + case when q.nombre >= 3 then case j.rang when 1 then 30 when 2 then 20 when 3 then 10 else 0 end else 0 end pts,
               row_number() over (partition by (q.fini_le at time zone 'Africa/Tunis')::date order by q.fini_le) o
        from public.quiz_directs q join public.quiz_direct_joueurs j on j.quiz_id = q.id and j.user_id = u
        where q.phase = 'fini' and j.rang is not null and j.reponses <> '{}'::jsonb) z where o <= 3)
    + (select case when exists (select 1 from public.usines f where f.user_id = u) then 50 else 0 end)
    + (select coalesce(sum(least(g, 5) * 30 + least(p, 5) * 10), 0) from (
        select (d.fini_le at time zone 'Africa/Tunis')::date,
               count(*) filter (where d.gagnant = case when d.joueur1 = u then 1 else 2 end) g,
               count(*) filter (where not d.forfait) p
        from public.duels d where d.statut = 'fini' and u in (d.joueur1, d.joueur2) group by 1) j))::integer
$$;

create or replace function public.jeu_score(p_jeu text, p_niveau integer, p_score integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); mini integer;
begin
  mini := case when p_jeu = 'pont' then (array[50, 100, 280, 380, 360, 800])[p_niveau] when p_jeu = 'moteur' and p_niveau = 1 then 120
    when p_jeu = 'crash' and p_niveau between 1 and 5 then 1 when p_jeu = 'vent' and p_niveau between 1 and 3 then 5 when p_jeu = 'sons' and p_niveau between 1 and 6 then 60 end;
  if mini is null or p_score is null or p_score < mini or p_score > 1000000 then raise exception 'YA:score_invalide' using errcode = '22023'; end if;
  insert into public.jeux_scores as s (user_id, jeu, niveau, score) values (moi, p_jeu, p_niveau, p_score)
    on conflict (user_id, jeu, niveau) do update set score = excluded.score, fait_le = now() where excluded.score < s.score;
  return public.jeu_palmares(p_jeu, p_niveau);
end;
$$;

create or replace function public.jeu_code() returns text
language sql volatile security definer set search_path = '' as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::integer, 1), '') from generate_series(1, 6)
$$;

create or replace function public.evasion_enigmes() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare r jsonb := '[]'::jsonb; a integer; b integer; c integer; d integer; e integer; sig integer; o integer[];
  vis integer[] := array[8, 10, 12, 16, 20, 24]; sec numeric[] := array[36.6, 58, 84.3, 157, 245, 353];
begin
  a := 1 + floor(random() * 4); b := 5 + floor(random() * 12);
  r := r || jsonb_build_object('id', 'pompe', 'rep', round(a * b / 0.8, 2), 'ind', jsonb_build_array(jsonb_build_object('k', 'debit', 'v', jsonb_build_array(60 * a)), jsonb_build_object('k', 'pression', 'v', jsonb_build_array(10 * b)), jsonb_build_object('k', 'rendement', 'v', jsonb_build_array(80)), jsonb_build_object('k', 'puissance', 'v', '[]'::jsonb)));
  a := (array[1800, 3600])[1 + floor(random() * 2)::integer]; b := 2 + floor(random() * 3); c := (array[2, 3, 5])[1 + floor(random() * 3)::integer]; d := 15 + floor(random() * 8); e := 14 + floor(random() * 8);
  r := r || jsonb_build_object('id', 'engrenage', 'rep', a / (b * c), 'ind', jsonb_build_array(jsonb_build_object('k', 'moteur', 'v', jsonb_build_array(a)), jsonb_build_object('k', 'etage1', 'v', jsonb_build_array(d, d * b)), jsonb_build_object('k', 'etage2', 'v', jsonb_build_array(e, e * c)), jsonb_build_object('k', 'rapport', 'v', '[]'::jsonb)));
  a := 1 + floor(random() * 5); b := 6 * (1 + floor(random() * 6));
  r := r || jsonb_build_object('id', 'poutre', 'rep', b * a / 6, 'ind', jsonb_build_array(jsonb_build_object('k', 'charge', 'v', jsonb_build_array(b)), jsonb_build_object('k', 'position', 'v', jsonb_build_array(a)), jsonb_build_object('k', 'portee', 'v', jsonb_build_array(6)), jsonb_build_object('k', 'moments', 'v', '[]'::jsonb)));
  a := 1 + floor(random() * 6); sig := (array[100, 120, 160])[1 + floor(random() * 3)::integer]; b := floor(sec[a] * sig * 0.93 / 100) * 100;
  select min(vis[i]) into c from generate_series(1, 6) i where sec[i] * sig >= b;
  r := r || jsonb_build_object('id', 'vis', 'rep', c, 'ind', jsonb_build_array(jsonb_build_object('k', 'traction', 'v', jsonb_build_array(b)), jsonb_build_object('k', 'admissible', 'v', jsonb_build_array(sig)), jsonb_build_object('k', 'sections', 'v', '[]'::jsonb), jsonb_build_object('k', 'resistance', 'v', '[]'::jsonb)));
  a := 100 + 50 * floor(random() * 7); b := 10 * (1 + floor(random() * 2)); c := 3 + floor(random() * 4);
  r := r || jsonb_build_object('id', 'presse', 'rep', a * c * c, 'ind', jsonb_build_array(jsonb_build_object('k', 'poussee', 'v', jsonb_build_array(a)), jsonb_build_object('k', 'petit', 'v', jsonb_build_array(b)), jsonb_build_object('k', 'grand', 'v', jsonb_build_array(b * c)), jsonb_build_object('k', 'pascal', 'v', '[]'::jsonb)));
  select array_agg(x order by random()) into o from generate_series(1, 5) x;
  r := r || jsonb_build_object('id', 'demarrage', 'rep', o[1] * 10000 + o[2] * 1000 + o[3] * 100 + o[4] * 10 + o[5], 'ind', jsonb_build_array(jsonb_build_object('k', 'premier', 'v', jsonb_build_array(o[1])), jsonb_build_object('k', 'juste', 'v', jsonb_build_array(o[2], o[3])), jsonb_build_object('k', 'apres', 'v', jsonb_build_array(o[4], o[3])), jsonb_build_object('k', 'dernier', 'v', jsonb_build_array(o[5]))));
  return r;
end;
$$;

create or replace function public.evasion_creer() returns uuid
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); c text; nouveau uuid;
begin
  if (select count(*) from public.evasions e where e.hote = moi and e.cree_le > now() - interval '1 day') >= 20 then raise exception 'YA:trop_de_salles' using errcode = 'P0001'; end if;
  update public.evasions set statut = 'annule' where hote = moi and statut = 'attente';
  update public.evasions set messages = '[]'::jsonb where cree_le < now() - interval '1 day' and messages <> '[]'::jsonb;
  loop c := public.jeu_code(); exit when not exists (select 1 from public.evasions e where e.code = c); end loop;
  insert into public.evasions (code, hote, enigmes) values (c, moi, public.evasion_enigmes()) returning id into nouveau;
  insert into public.evasion_joueurs (evasion_id, user_id, place) values (nouveau, moi, 1);
  return nouveau;
end;
$$;

create or replace function public.evasion_rejoindre(p_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); e public.evasions; p integer;
begin
  select * into e from public.evasions x where x.code = upper(btrim(p_code)) for update;
  if not found or e.statut = 'annule' then raise exception 'YA:salle_introuvable' using errcode = 'P0002'; end if;
  if exists (select 1 from public.evasion_joueurs j where j.evasion_id = e.id and j.user_id = moi) then return e.id; end if;
  if e.statut <> 'attente' or e.cree_le < now() - interval '3 hours' then raise exception 'YA:salle_commencee' using errcode = 'P0001'; end if;
  if exists (select 1 from public.evasion_joueurs j where j.evasion_id = e.id and public.bloque_entre(moi, j.user_id)) then raise exception 'YA:salle_introuvable' using errcode = 'P0002'; end if;
  select min(g) into p from generate_series(1, 4) g where not exists (select 1 from public.evasion_joueurs j where j.evasion_id = e.id and j.place = g);
  if p is null then raise exception 'YA:salle_pleine' using errcode = 'P0001'; end if;
  insert into public.evasion_joueurs (evasion_id, user_id, place) values (e.id, moi, p);
  return e.id;
end;
$$;

create or replace function public.evasion_finir(p_id uuid, p_statut text) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid;
begin
  update public.evasions set statut = p_statut, fini_le = clock_timestamp() where id = p_id and statut = 'encours';
  if found and p_statut = 'gagne' then for u in select user_id from public.evasion_joueurs where evasion_id = p_id loop perform public.recalculer_xp(u); end loop; end if;
end;
$$;

create or replace function public.evasion_ouvrir(p_id uuid, moi uuid) returns public.evasions
language plpgsql security definer set search_path = '' as $$
declare e public.evasions;
begin
  if not exists (select 1 from public.evasion_joueurs j where j.evasion_id = p_id and j.user_id = moi) then raise exception 'YA:salle_introuvable' using errcode = 'P0002'; end if;
  select * into e from public.evasions x where x.id = p_id for update;
  if e.statut = 'encours' and clock_timestamp() > e.debut + interval '30 minutes' - make_interval(secs => e.penalite) then perform public.evasion_finir(p_id, 'perdu'); select * into e from public.evasions x where x.id = p_id; end if;
  return e;
end;
$$;

create or replace function public.evasion_etat(p_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); e public.evasions; r jsonb; n integer; rg integer; en jsonb;
begin
  update public.evasion_joueurs set vu = clock_timestamp() where evasion_id = p_id and user_id = moi;
  e := public.evasion_ouvrir(p_id, moi);
  r := jsonb_build_object('id', e.id, 'code', e.code, 'statut', e.statut, 'etape', e.etape, 'erreurs', e.erreurs, 'hote', e.hote = moi, 'messages', e.messages,
    'joueurs', (select jsonb_agg(public.duel_joueur(j.user_id) || jsonb_build_object('place', j.place, 'moi', j.user_id = moi, 'la', j.vu > clock_timestamp() - interval '30 seconds') order by j.place) from public.evasion_joueurs j where j.evasion_id = p_id));
  if e.statut = 'encours' then
    en := e.enigmes -> e.etape::integer;
    select count(*), count(*) filter (where j.place < (select k.place from public.evasion_joueurs k where k.evasion_id = p_id and k.user_id = moi)) into n, rg
      from public.evasion_joueurs j where j.evasion_id = p_id and (j.user_id = moi or j.vu > clock_timestamp() - interval '30 seconds');
    r := r || jsonb_build_object('reste', greatest(0, ceil(extract(epoch from e.debut + interval '30 minutes' - clock_timestamp()) - e.penalite) * 1000), 'enigme', en ->> 'id', 'aide', e.etape = any(e.aides),
      'indices', (select jsonb_agg(x.value order by x.ordinality) from jsonb_array_elements(en -> 'ind') with ordinality x where e.etape = any(e.aides) or (x.ordinality - 1) % n = rg));
  elsif e.statut in ('gagne', 'perdu') then
    r := r || jsonb_build_object('duree', ceil(extract(epoch from e.fini_le - e.debut) + e.penalite), 'reponses', (select jsonb_agg(x.value - 'ind' order by x.ordinality) from jsonb_array_elements(e.enigmes) with ordinality x where x.ordinality <= e.etape + 1));
  end if;
  return r;
end;
$$;

create or replace function public.evasion_demarrer(p_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi();
begin
  update public.evasions set statut = 'encours', debut = clock_timestamp() where id = p_id and hote = moi and statut = 'attente';
  return public.evasion_etat(p_id);
end;
$$;

create or replace function public.evasion_repondre(p_id uuid, p_etape integer, p_valeur numeric) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); e public.evasions; rep numeric; juste boolean := null;
begin
  e := public.evasion_ouvrir(p_id, moi);
  if e.statut = 'encours' and e.etape = p_etape and p_valeur is not null then
    rep := (e.enigmes -> p_etape ->> 'rep')::numeric;
    juste := case when e.enigmes -> p_etape ->> 'id' in ('vis', 'demarrage') then p_valeur = rep else abs(p_valeur - rep) <= abs(rep) * 0.011 end;
    if juste then
      update public.evasions set etape = etape + 1 where id = p_id;
      if p_etape = 5 then perform public.evasion_finir(p_id, 'gagne'); end if;
    else update public.evasions set erreurs = erreurs + 1, penalite = penalite + 60 where id = p_id; end if;
  end if;
  return public.evasion_etat(p_id) || jsonb_build_object('juste', juste);
end;
$$;

create or replace function public.evasion_aide(p_id uuid, p_etape integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); e public.evasions;
begin
  e := public.evasion_ouvrir(p_id, moi);
  if e.statut = 'encours' and e.etape = p_etape and not p_etape = any(e.aides) then update public.evasions set aides = aides || p_etape, penalite = penalite + 120 where id = p_id; end if;
  return public.evasion_etat(p_id);
end;
$$;

create or replace function public.evasion_dire(p_id uuid, p_texte text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); e public.evasions; m jsonb; tx text := left(btrim(coalesce(p_texte, '')), 160);
begin
  e := public.evasion_ouvrir(p_id, moi);
  if tx <> '' and e.statut in ('attente', 'encours') then
    m := e.messages || jsonb_build_object('u', moi, 'n', public.msg_nom(moi), 't', tx, 'i', coalesce((e.messages -> -1 ->> 'i')::integer, 0) + 1);
    if jsonb_array_length(m) > 30 then m := m - 0; end if;
    update public.evasions set messages = m where id = p_id;
  end if;
  return public.evasion_etat(p_id);
end;
$$;

create or replace function public.evasion_quitter(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); e public.evasions;
begin
  select * into e from public.evasions x where x.id = p_id for update;
  if not found then return; end if;
  if e.statut = 'attente' and e.hote = moi then update public.evasions set statut = 'annule' where id = p_id;
  elsif e.statut = 'attente' then delete from public.evasion_joueurs where evasion_id = p_id and user_id = moi;
  else update public.evasion_joueurs set vu = clock_timestamp() - interval '1 hour' where evasion_id = p_id and user_id = moi; end if;
end;
$$;

create or replace function public.quiz_direct_banque() returns table (playlist text, langue text, q text, c text[], b smallint, e text)
language sql stable security definer set search_path = '' as $$
  select v.playlist_id, case when p.langue = 'en' or exists (select 1 from public.videos_versions vv where vv.video_id = v.id and vv.titre ilike '%(English)%') then 'en' else 'fr' end,
    x.question, x.choix, x.bonne, x.explication
  from public.video_questions x join public.videos v on v.id = x.video_id and v.publie left join public.playlists p on p.id = v.playlist_id
  where cardinality(x.choix) between 2 and 4
  union all
  select null, 'fr', x.question, x.choix, x.bonne, x.explication from public.quiz_questions x where cardinality(x.choix) between 2 and 4
$$;

create or replace function public.quiz_direct_peut() returns boolean
language sql stable security definer set search_path = '' as $$ select public.msg_est_admin() or public.est_enseignant() $$;

create or replace function public.quiz_direct_sources() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.msg_moi();
  if not public.quiz_direct_peut() then return jsonb_build_object('peut', false); end if;
  return jsonb_build_object('peut', true, 'langues', (select jsonb_object_agg(z.langue, z.n) from (select b.langue, count(*) n from public.quiz_direct_banque() b group by 1) z),
    'sources', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'titre', p.titre, 'langue', z.langue, 'n', z.n) order by p.ordre, p.titre)
      from (select b.playlist, b.langue, count(*) n from public.quiz_direct_banque() b where b.playlist is not null group by 1, 2 having count(*) >= 5) z join public.playlists p on p.id = z.playlist and p.publie), '[]'::jsonb));
end;
$$;

create or replace function public.quiz_direct_creer(p_langue text, p_source text, p_nombre integer, p_duree integer) returns uuid
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); lg text := case when p_langue = 'en' then 'en' else 'fr' end; n integer := least(greatest(coalesce(p_nombre, 10), 5), 20); qs jsonb; c text; nouveau uuid;
begin
  if not public.quiz_direct_peut() then raise exception 'YA:reserve_professeurs' using errcode = '42501'; end if;
  update public.quiz_directs set phase = 'annule', questions = '[]'::jsonb where hote = moi and phase not in ('fini', 'annule');
  update public.quiz_directs set questions = '[]'::jsonb where cree_le < now() - interval '1 day' and questions <> '[]'::jsonb;
  select jsonb_agg(jsonb_build_object('q', z.q, 'c', to_jsonb(z.c), 'b', z.b, 'e', z.e)) into qs from (
    select b.* from public.quiz_direct_banque() b where b.langue = lg and (nullif(p_source, '') is null or b.playlist = p_source) order by random() limit n) z;
  if coalesce(jsonb_array_length(qs), 0) < 5 then raise exception 'YA:pas_de_questions' using errcode = 'P0002'; end if;
  loop c := public.jeu_code(); exit when not exists (select 1 from public.quiz_directs x where x.code = c); end loop;
  insert into public.quiz_directs (code, hote, titre, langue, questions, total, duree) values (c, moi, left(coalesce((select p.titre from public.playlists p where p.id = p_source), ''), 120), lg, qs, jsonb_array_length(qs), least(greatest(coalesce(p_duree, 20), 10), 60)) returning id into nouveau;
  return nouveau;
end;
$$;

create or replace function public.quiz_direct_rejoindre(p_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); q public.quiz_directs;
begin
  select * into q from public.quiz_directs x where x.code = upper(btrim(p_code)) for update;
  if not found or q.phase = 'annule' or q.cree_le < now() - interval '6 hours' then raise exception 'YA:quiz_introuvable' using errcode = 'P0002'; end if;
  if q.hote = moi or exists (select 1 from public.quiz_direct_joueurs j where j.quiz_id = q.id and j.user_id = moi) then return q.id; end if;
  if q.phase = 'fini' then raise exception 'YA:quiz_introuvable' using errcode = 'P0002'; end if;
  if (select count(*) from public.quiz_direct_joueurs j where j.quiz_id = q.id) >= 100 then raise exception 'YA:quiz_complet' using errcode = 'P0001'; end if;
  insert into public.quiz_direct_joueurs (quiz_id, user_id) values (q.id, moi);
  return q.id;
end;
$$;

create or replace function public.quiz_direct_avancer(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare q public.quiz_directs;
begin
  select * into q from public.quiz_directs x where x.id = p_id;
  if q.phase <> 'question' or clock_timestamp() < q.depuis then return; end if;
  if clock_timestamp() < q.depuis + make_interval(secs => q.duree) and exists (select 1 from public.quiz_direct_joueurs j where j.quiz_id = p_id and not j.reponses ? q.numero::text) then return; end if;
  update public.quiz_directs set phase = 'correction', depuis = clock_timestamp() where id = p_id and phase = 'question' and numero = q.numero;
  if found then update public.quiz_direct_joueurs set serie = 0 where quiz_id = p_id and coalesce((reponses -> q.numero::text ->> 'p')::integer, 0) = 0; end if;
end;
$$;

create or replace function public.quiz_direct_etat(p_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); q public.quiz_directs; j public.quiz_direct_joueurs; hote boolean; r jsonb; x jsonb; m timestamptz;
begin
  perform public.quiz_direct_avancer(p_id) from public.quiz_directs z where z.id = p_id and (z.hote = moi or exists (select 1 from public.quiz_direct_joueurs k where k.quiz_id = p_id and k.user_id = moi));
  select * into q from public.quiz_directs z where z.id = p_id; hote := q.hote = moi;
  select * into j from public.quiz_direct_joueurs k where k.quiz_id = p_id and k.user_id = moi;
  if q.id is null or not (hote or j.user_id is not null) then raise exception 'YA:quiz_introuvable' using errcode = 'P0002'; end if;
  m := clock_timestamp();
  r := jsonb_build_object('id', q.id, 'code', q.code, 'titre', q.titre, 'langue', q.langue, 'phase', q.phase, 'numero', q.numero, 'total', q.total, 'duree', q.duree, 'hote', hote,
    'nombre', (select count(*) from public.quiz_direct_joueurs k where k.quiz_id = p_id));
  if not hote then r := r || jsonb_build_object('score', j.score, 'serie', j.serie, 'rang', (select count(*) + 1 from public.quiz_direct_joueurs k where k.quiz_id = p_id and k.score > j.score)); end if;
  if q.phase = 'salle' and hote then r := r || jsonb_build_object('joueurs', coalesce((select jsonb_agg(public.duel_joueur(k.user_id) order by k.entre_le) from public.quiz_direct_joueurs k where k.quiz_id = p_id), '[]'::jsonb)); end if;
  if q.phase in ('question', 'correction') then
    x := q.questions -> q.numero::integer;
    if q.phase = 'question' then
      r := r || jsonb_build_object('question', x - 'b' - 'e', 'pret', m < q.depuis, 'reste', case when m < q.depuis then ceil(extract(epoch from q.depuis - m) * 1000) else greatest(0, ceil(extract(epoch from q.depuis + make_interval(secs => q.duree) - m) * 1000)) end,
        'repondu', (select count(*) from public.quiz_direct_joueurs k where k.quiz_id = p_id and k.reponses ? q.numero::text), 'choix', j.reponses -> q.numero::text -> 'c');
      if m < q.depuis then r := r || jsonb_build_object('question', jsonb_build_object('q', x ->> 'q', 'n', jsonb_array_length(x -> 'c'))); end if;
    else
      r := r || jsonb_build_object('question', x, 'choix', j.reponses -> q.numero::text -> 'c', 'points', coalesce((j.reponses -> q.numero::text ->> 'p')::integer, 0),
        'votes', (select jsonb_agg((select count(*) from public.quiz_direct_joueurs k where k.quiz_id = p_id and (k.reponses -> q.numero::text ->> 'c')::integer = g) order by g) from generate_series(0, jsonb_array_length(x -> 'c') - 1) g));
    end if;
  end if;
  if q.phase = 'fini' or (q.phase = 'correction' and hote) then
    r := r || jsonb_build_object('premiers', coalesce((select jsonb_agg(public.duel_joueur(k.user_id) || jsonb_build_object('score', k.score, 'moi', k.user_id = moi) order by k.score desc, k.entre_le)
      from (select * from public.quiz_direct_joueurs z where z.quiz_id = p_id order by z.score desc, z.entre_le limit 5) k), '[]'::jsonb));
  end if;
  return r;
end;
$$;

create or replace function public.quiz_direct_suivant(p_id uuid, p_numero integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); q public.quiz_directs; u uuid;
begin
  select * into q from public.quiz_directs x where x.id = p_id and x.hote = moi for update;
  if not found then raise exception 'YA:quiz_introuvable' using errcode = 'P0002'; end if;
  if q.numero = p_numero then
    if q.phase = 'salle' and exists (select 1 from public.quiz_direct_joueurs j where j.quiz_id = p_id) then
      update public.quiz_directs set phase = 'question', depuis = clock_timestamp() + interval '5 seconds' where id = p_id;
    elsif q.phase = 'question' and clock_timestamp() > q.depuis then
      update public.quiz_directs set depuis = clock_timestamp() - make_interval(secs => q.duree) where id = p_id; perform public.quiz_direct_avancer(p_id);
    elsif q.phase = 'correction' and q.numero < q.total - 1 then
      update public.quiz_directs set phase = 'question', numero = numero + 1, depuis = clock_timestamp() + interval '4 seconds' where id = p_id;
    elsif q.phase = 'correction' then
      update public.quiz_direct_joueurs j set rang = z.rg from (select k.user_id, rank() over (order by k.score desc) rg from public.quiz_direct_joueurs k where k.quiz_id = p_id) z where j.quiz_id = p_id and j.user_id = z.user_id;
      update public.quiz_directs set phase = 'fini', fini_le = clock_timestamp(), nombre = (select count(*) from public.quiz_direct_joueurs j where j.quiz_id = p_id and j.reponses <> '{}'::jsonb) where id = p_id;
      for u in select user_id from public.quiz_direct_joueurs where quiz_id = p_id and reponses <> '{}'::jsonb loop perform public.recalculer_xp(u); end loop;
    end if;
  end if;
  return public.quiz_direct_etat(p_id);
end;
$$;

create or replace function public.quiz_direct_repondre(p_id uuid, p_numero integer, p_choix integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); q public.quiz_directs; j public.quiz_direct_joueurs; m timestamptz := clock_timestamp(); ok boolean; pts integer := 0;
begin
  select * into q from public.quiz_directs x where x.id = p_id;
  select * into j from public.quiz_direct_joueurs k where k.quiz_id = p_id and k.user_id = moi for update;
  if q.id is null or j.user_id is null then raise exception 'YA:quiz_introuvable' using errcode = 'P0002'; end if;
  if q.phase = 'question' and q.numero = p_numero and m >= q.depuis and m < q.depuis + make_interval(secs => q.duree + 1) and not j.reponses ? p_numero::text
     and p_choix between 0 and jsonb_array_length(q.questions -> p_numero -> 'c') - 1 then
    ok := (q.questions -> p_numero ->> 'b')::integer = p_choix;
    if ok then pts := 500 + floor(500 * greatest(0, 1 - extract(epoch from m - q.depuis) / q.duree))::integer + 50 * least(j.serie, 4); end if;
    update public.quiz_direct_joueurs set reponses = reponses || jsonb_build_object(p_numero::text, jsonb_build_object('c', p_choix, 'p', pts)), score = score + pts, serie = case when ok then serie + 1 else 0 end where quiz_id = p_id and user_id = moi;
  end if;
  return public.quiz_direct_etat(p_id);
end;
$$;

create or replace function public.quiz_direct_quitter(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi();
begin
  update public.quiz_directs set phase = 'annule', questions = '[]'::jsonb where id = p_id and hote = moi and phase not in ('fini', 'annule');
  delete from public.quiz_direct_joueurs j using public.quiz_directs q where j.quiz_id = p_id and j.user_id = moi and q.id = p_id and q.phase = 'salle';
end;
$$;

revoke all on function public.jeu_code(), public.evasion_enigmes(), public.evasion_finir(uuid, text), public.evasion_ouvrir(uuid, uuid), public.quiz_direct_banque(), public.quiz_direct_peut(), public.quiz_direct_avancer(uuid) from public, anon, authenticated;
revoke all on function public.evasion_creer(), public.evasion_rejoindre(text), public.evasion_etat(uuid), public.evasion_demarrer(uuid), public.evasion_repondre(uuid, integer, numeric), public.evasion_aide(uuid, integer), public.evasion_dire(uuid, text), public.evasion_quitter(uuid), public.quiz_direct_sources(), public.quiz_direct_creer(text, text, integer, integer), public.quiz_direct_rejoindre(text), public.quiz_direct_etat(uuid), public.quiz_direct_suivant(uuid, integer), public.quiz_direct_repondre(uuid, integer, integer), public.quiz_direct_quitter(uuid) from public, anon;
grant execute on function public.evasion_creer(), public.evasion_rejoindre(text), public.evasion_etat(uuid), public.evasion_demarrer(uuid), public.evasion_repondre(uuid, integer, numeric), public.evasion_aide(uuid, integer), public.evasion_dire(uuid, text), public.evasion_quitter(uuid), public.quiz_direct_sources(), public.quiz_direct_creer(text, text, integer, integer), public.quiz_direct_rejoindre(text), public.quiz_direct_etat(uuid), public.quiz_direct_suivant(uuid, integer), public.quiz_direct_repondre(uuid, integer, integer), public.quiz_direct_quitter(uuid) to authenticated;

select 'ok' as jeux_2;
