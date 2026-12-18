-- =====================================================================
--  Yousfi Academy — à exécuter une fois, après 10
--  1. Classement de la semaine et du mois (historique quotidien de l'XP) + « Champion de la semaine »
--  2. Annonces du fondateur (notifications dans l'Académie et sur le téléphone)
--  3. Statistiques pour Yousfi Admin (étudiants actifs, inscriptions, vidéos vues, questions de quiz ratées)
--  4. Profil public à partager (LinkedIn…), activé par l'étudiant lui-même
--  5. Notifications de l'application Android (clé secrète par téléphone, lecture de quelques nombres seulement)
--  Ne supprime aucune donnée existante.
-- =====================================================================

-- ---------- 1. Historique de l'XP (une valeur par compte et par jour, heure de Tunis) ----------
create table if not exists public.xp_historique (
  user_id  uuid not null references auth.users (id) on delete cascade,
  jour     date not null,
  xp       integer not null check (xp between 0 and 1000000),
  primary key (user_id, jour)
);
alter table public.xp_historique enable row level security;
revoke all on public.xp_historique from anon, authenticated;          -- lu seulement par les fonctions ci-dessous

create or replace function public.aujourdhui_tunis() returns date
language sql stable set search_path = '' as $$ select (now() at time zone 'Africa/Tunis')::date $$;

create or replace function public.classement_historique() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.xp_historique (user_id, jour, xp) values (new.user_id, public.aujourdhui_tunis(), new.xp)
  on conflict (user_id, jour) do update set xp = greatest(public.xp_historique.xp, excluded.xp);
  return new;
end;
$$;
drop trigger if exists historique on public.classement;
create trigger historique after insert or update of xp on public.classement for each row execute function public.classement_historique();
insert into public.xp_historique (user_id, jour, xp) select user_id, public.aujourdhui_tunis(), xp from public.classement
on conflict (user_id, jour) do update set xp = greatest(public.xp_historique.xp, excluded.xp);

-- XP gagnée entre deux dates : XP à la fin − XP juste avant le début (sinon la première valeur connue de la période)
create or replace function public.xp_gagnee(u uuid, debut date, fin date) returns integer
language sql stable security definer set search_path = '' as $$
  select greatest(0,
    coalesce((select xp from public.xp_historique where user_id = u and jour <= fin order by jour desc limit 1), 0)
    - coalesce((select xp from public.xp_historique where user_id = u and jour < debut order by jour desc limit 1),
               (select xp from public.xp_historique where user_id = u and jour between debut and fin order by jour limit 1), 0));
$$;
revoke all on function public.xp_gagnee(uuid, date, date) from public, anon, authenticated;

-- classement de la période en cours : « semaine » (depuis lundi) ou « mois »
create or replace function public.classement_periode(periode text) returns table (user_id uuid, nom text, photo text, niveau smallint, badges text[], fondateur boolean, xp integer, gain integer)
language sql stable security definer set search_path = '' as $$
  with p as (select case when periode = 'mois' then date_trunc('month', public.aujourdhui_tunis())::date
                         else date_trunc('week', public.aujourdhui_tunis())::date end as debut)
  select c.user_id, c.nom, c.photo, c.niveau, c.badges, c.fondateur, c.xp, public.xp_gagnee(c.user_id, p.debut, public.aujourdhui_tunis())
  from public.classement c, p
  where auth.uid() is not null
  order by 8 desc, c.xp desc;
$$;
revoke all on function public.classement_periode(text) from public, anon;
grant execute on function public.classement_periode(text) to authenticated;

-- champions des semaines terminées (le plus d'XP gagnée, au moins 1)
create or replace function public.champions_semaines() returns table (semaine date, user_id uuid, nom text, photo text, gain integer)
language sql stable security definer set search_path = '' as $$
  with semaines as (
    select generate_series(date_trunc('week', min(jour))::date, date_trunc('week', public.aujourdhui_tunis())::date - 7, interval '7 days')::date as debut
    from public.xp_historique
  ), gains as (
    select s.debut, c.user_id, c.nom, c.photo, public.xp_gagnee(c.user_id, s.debut, s.debut + 6) as g
    from semaines s cross join public.classement c
  )
  select distinct on (debut) debut, user_id, nom, photo, g from gains
  where g > 0 and auth.uid() is not null
  order by debut desc, g desc;
$$;
revoke all on function public.champions_semaines() from public, anon;
grant execute on function public.champions_semaines() to authenticated;

-- ---------- 2. Annonces du fondateur ----------
create table if not exists public.annonces (
  id       bigint generated always as identity primary key,
  titre    text not null check (char_length(titre) between 1 and 120),
  texte    text check (char_length(texte) <= 1000),
  lien     text check (lien is null or lien ~ '^(#[a-z0-9-]+|https://[^\s]+)$'),
  cree_le  timestamptz not null default now()
);
alter table public.annonces enable row level security;
drop policy if exists "annonces : lecture" on public.annonces;
drop policy if exists "annonces : admin"   on public.annonces;
create policy "annonces : lecture" on public.annonces for select to authenticated using (true);
create policy "annonces : admin"   on public.annonces for all to authenticated using (public.est_admin()) with check (public.est_admin());
revoke all on public.annonces from anon;
grant select, insert, update, delete on public.annonces to authenticated;

-- ---------- 3. Statistiques ----------
-- jours d'activité (un compte actif = au moins une donnée d'étude ou une vidéo terminée ce jour-là)
create table if not exists public.activite (
  user_id  uuid not null references auth.users (id) on delete cascade,
  jour     date not null,
  primary key (user_id, jour)
);
alter table public.activite enable row level security;
revoke all on public.activite from anon, authenticated;
create or replace function public.noter_activite() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.activite (user_id, jour) values (new.user_id, public.aujourdhui_tunis()) on conflict do nothing;
  return new;
end;
$$;
drop trigger if exists activite on public.donnees_etudiant;
create trigger activite after insert or update on public.donnees_etudiant for each row execute function public.noter_activite();
drop trigger if exists activite on public.progression_videos;
create trigger activite after insert on public.progression_videos for each row execute function public.noter_activite();
insert into public.activite (user_id, jour) select user_id, public.aujourdhui_tunis() from public.classement where xp > 0 on conflict do nothing;

-- réponses aux questions de quiz (juste ou fausse) : pour repérer ce qu'il faut mieux expliquer
create table if not exists public.reponses_quiz (
  id        bigint generated always as identity primary key,
  user_id   uuid not null references auth.users (id) on delete cascade default auth.uid(),
  quiz_id   text not null check (char_length(quiz_id) <= 80),
  video     boolean not null default false,
  question  smallint not null check (question between 0 and 200),
  juste     boolean not null,
  cree_le   timestamptz not null default now()
);
create index if not exists reponses_quiz_q on public.reponses_quiz (quiz_id, question);
alter table public.reponses_quiz enable row level security;
drop policy if exists "réponses : enregistrer" on public.reponses_quiz;
drop policy if exists "réponses : admin"       on public.reponses_quiz;
create policy "réponses : enregistrer" on public.reponses_quiz for insert to authenticated with check (user_id = (select auth.uid()));
create policy "réponses : admin"       on public.reponses_quiz for select to authenticated using (public.est_admin());
revoke all on public.reponses_quiz from anon;
grant insert, select on public.reponses_quiz to authenticated;
-- au plus 300 réponses par compte et par jour (pas de remplissage abusif)
create or replace function public.reponses_limite() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.user_id = auth.uid(); new.cree_le = now();
  if (select count(*) from public.reponses_quiz where user_id = auth.uid() and cree_le > now() - interval '1 day') >= 300 then
    raise exception 'limite' using errcode = '54000';
  end if;
  return new;
end;
$$;
drop trigger if exists limite on public.reponses_quiz;
create trigger limite before insert on public.reponses_quiz for each row execute function public.reponses_limite();

create or replace function public.stats_admin() returns json
language plpgsql stable security definer set search_path = '' as $$
declare r json;
begin
  if not public.est_admin() then raise exception 'réservé à l''admin' using errcode = '42501'; end if;
  select json_build_object(
    'comptes',        (select count(*) from auth.users),
    'actifs_7j',      (select count(distinct user_id) from public.activite where jour > public.aujourdhui_tunis() - 7),
    'actifs_30j',     (select count(distinct user_id) from public.activite where jour > public.aujourdhui_tunis() - 30),
    'actifs_jour',    (select coalesce(json_agg(json_build_object('jour', d::date, 'n', (select count(*) from public.activite a where a.jour = d::date)) order by d), '[]')
                         from generate_series(public.aujourdhui_tunis() - 29, public.aujourdhui_tunis(), interval '1 day') d),
    'inscriptions_jour', (select coalesce(json_agg(json_build_object('jour', d::date, 'n', (select count(*) from auth.users u where (u.created_at at time zone 'Africa/Tunis')::date = d::date)) order by d), '[]')
                         from generate_series(public.aujourdhui_tunis() - 29, public.aujourdhui_tunis(), interval '1 day') d),
    'videos_terminees', (select coalesce(json_object_agg(video_id, n), '{}') from (select video_id, count(*) n from public.progression_videos group by video_id) x),
    'quiz', (select coalesce(json_agg(json_build_object('quiz', quiz_id, 'video', video, 'question', question, 'reponses', n, 'fausses', f) order by f desc), '[]')
               from (select quiz_id, video, question, count(*) n, count(*) filter (where not juste) f from public.reponses_quiz group by 1, 2, 3) x)
  ) into r;
  return r;
end;
$$;
revoke all on function public.stats_admin() from public, anon;
grant execute on function public.stats_admin() to authenticated;

-- ---------- 4. Profil public (activé par l'étudiant) ----------
alter table public.profils add column if not exists public boolean not null default false;
create or replace function public.profil_public(id uuid) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'nom', p.nom, 'photo', p.photo, 'depuis', p.cree_le,
    'niveau', c.niveau, 'xp', c.xp, 'badges', c.badges, 'fondateur', c.fondateur,
    'rang', (select count(*) + 1 from public.classement c2 where c2.xp > c.xp),
    'comptes', (select count(*) from public.classement),
    'certificats', (select coalesce(json_agg(pl.titre), '[]') from public.donnees_etudiant d,
                      jsonb_array_elements_text(case when jsonb_typeof(d.valeur::jsonb) = 'array' then d.valeur::jsonb else '[]'::jsonb end) cid
                      join public.playlists pl on pl.id = cid
                    where d.user_id = p.id and d.cle = 'ya-certs'))
  from public.profils p left join public.classement c on c.user_id = p.id
  where p.id = profil_public.id and p.public;
$$;
revoke all on function public.profil_public(uuid) from public;
grant execute on function public.profil_public(uuid) to anon, authenticated;

-- ---------- 5. Notifications du téléphone ----------
-- une clé secrète par compte, gardée dans l'application ; elle ne permet de lire que ces quelques informations
create table if not exists public.notif_appareils (
  user_id  uuid primary key references auth.users (id) on delete cascade,
  cle      uuid not null unique default gen_random_uuid(),
  cree_le  timestamptz not null default now()
);
alter table public.notif_appareils enable row level security;
revoke all on public.notif_appareils from anon, authenticated;
create or replace function public.ma_cle_notifications(nouvelle boolean default false) returns uuid
language plpgsql security definer set search_path = '' as $$
declare k uuid;
begin
  if auth.uid() is null then raise exception 'non connecté' using errcode = '42501'; end if;
  if nouvelle then delete from public.notif_appareils where user_id = auth.uid(); end if;
  insert into public.notif_appareils (user_id) values (auth.uid()) on conflict (user_id) do nothing;
  select cle into k from public.notif_appareils where user_id = auth.uid();
  return k;
end;
$$;
revoke all on function public.ma_cle_notifications(boolean) from public, anon;
grant execute on function public.ma_cle_notifications(boolean) to authenticated;

create or replace function public.notifications_appareil(cle uuid) returns json
language sql stable security definer set search_path = '' as $$
  with moi as (select n.user_id from public.notif_appareils n where n.cle = notifications_appareil.cle),
       c as (select c.* from public.classement c join moi on moi.user_id = c.user_id),
       jours as (select x::date as j from public.donnees_etudiant d join moi on moi.user_id = d.user_id,
                   jsonb_array_elements_text(case when jsonb_typeof(d.valeur::jsonb) = 'array' then d.valeur::jsonb else '[]'::jsonb end) x
                 where d.cle = 'ya-days' and x ~ '^\d{4}-\d{2}-\d{2}$')
  select case when not exists (select 1 from moi) then null else json_build_object(
    'rang', (select count(*) + 1 from public.classement c2, c where c2.xp > c.xp),
    'total', (select count(*) from public.classement),
    'au_dessus', (select c2.nom from public.classement c2, c where c2.xp > c.xp order by c2.xp asc limit 1),
    'derriere', (select c2.nom from public.classement c2, c where c2.xp <= c.xp and c2.user_id <> c.user_id order by c2.xp desc limit 1),
    'aujourdhui', public.aujourdhui_tunis(),
    'etudie_aujourdhui', exists (select 1 from jours where j = public.aujourdhui_tunis()),
    'serie', (with recursive s(d, n) as (
                select case when exists (select 1 from jours where j = public.aujourdhui_tunis()) then public.aujourdhui_tunis() else public.aujourdhui_tunis() - 1 end, 0
                union all select s.d - 1, s.n + 1 from s where s.n < 400 and exists (select 1 from jours where j = s.d))
              select max(n) from s),
    'annonces', (select coalesce(json_agg(json_build_object('id', a.id, 'titre', a.titre, 'texte', a.texte, 'lien', a.lien) order by a.id desc), '[]')
                 from (select * from public.annonces order by id desc limit 5) a),
    'videos', (select coalesce(json_agg(json_build_object('id', v.id, 'titre', vv.titre) order by v.cree_le desc), '[]')
               from (select * from public.videos where publie order by cree_le desc limit 5) v
               left join public.videos_versions vv on vv.video_id = v.id and vv.langue = 'fr')
  ) end;
$$;
revoke all on function public.notifications_appareil(uuid) from public;
grant execute on function public.notifications_appareil(uuid) to anon, authenticated;

select 'ok' as semaine_annonces_stats_profils;
