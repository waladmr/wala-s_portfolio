insert into public.categories (id, titre, icone, couleur, ordre)
values ('autres', 'Autres vidéos', '▶', '#64748B', (select coalesce(max(ordre), 0) + 1 from public.categories))
on conflict (id) do nothing;

create or replace function public.theme_video(titre text) returns text
language sql stable security definer set search_path = '' as $$
  select c.id from public.categories c
  order by (c.id = case
    when theme_video.titre ~* 'fluide|fluid|navier|bernoulli|continuit|hydraul|viscosit' then 'fluides'
    when theme_video.titre ~* 'solidworks|catia|\mcao\M|\mcad\M|autocad|inventor' then 'cao'
    when theme_video.titre ~* 'usinage|fabrication|tournage|fraisage|soudage|machining|manufactur|welding' then 'fabrication'
    when theme_video.titre ~* 'dynami|cin[ée]mat|kinemat|vitesse|acc[ée]l[ée]rat|newton' then 'dynamique'
    when theme_video.titre ~* '\mrdm\M|r[ée]sistance des mat|strength of mat|flexion|torsion|traction|compression|cisaill|treillis|poutre|flambement|cohésion|bending|beam' then 'rdm'
    else 'autres' end) desc, c.ordre, c.id
  limit 1
$$;

update public.videos set categorie_id = 'autres', modifie_le = now() where id = 'yt--_olRKYy-FQ' and playlist_id is null and categorie_id = 'rdm';

alter table public.annonces add column if not exists genre text not null default 'annonce';
alter table public.annonces drop constraint if exists annonces_genre_check;
alter table public.annonces add constraint annonces_genre_check check (genre in ('annonce', 'nouveaute', 'bilan'));
alter table public.annonces drop constraint if exists annonces_lien_check;
alter table public.annonces add constraint annonces_lien_check check (lien is null or lien ~ '^(#[A-Za-z0-9_-]+|https://[^\s]+)$');
drop policy if exists "annonces : lecture" on public.annonces;
create policy "annonces : lecture" on public.annonces for select to authenticated using (genre <> 'bilan' or (select public.est_admin()));

create or replace function public.annonces_prevenir() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.prevenir_appareils(case when new.genre = 'bilan' then array(select r.user_id from public.roles_utilisateurs r where r.role = 'admin') end, 'annonce', '{}');
  return null;
end;
$$;

create or replace function public.notifications_appareil(cle uuid) returns json
language sql stable security definer set search_path = '' as $$
  with moi as (select n.user_id from public.notif_appareils n where n.cle = notifications_appareil.cle),
       c as (select c.* from public.classement c join moi on moi.user_id = c.user_id),
       jours as (select x::date as j from public.donnees_etudiant d join moi on moi.user_id = d.user_id,
                   jsonb_array_elements_text(case when jsonb_typeof(d.valeur::jsonb) = 'array' then d.valeur::jsonb else '[]'::jsonb end) x
                 where d.cle = 'ya-days' and x ~ '^\d{4}-\d{2}-\d{2}$')
  select case when not exists (select 1 from moi) then null else json_build_object(
    'rang', (select count(*) + 1 from public.classement c2, c where c2.visible and c2.xp > c.xp),
    'total', (select count(*) from public.classement where visible),
    'au_dessus', (select c2.nom from public.classement c2, c where c2.visible and c2.xp > c.xp order by c2.xp asc limit 1),
    'derriere', (select c2.nom from public.classement c2, c where c2.visible and c2.xp <= c.xp and c2.user_id <> c.user_id order by c2.xp desc limit 1),
    'aujourdhui', public.aujourdhui_tunis(),
    'etudie_aujourdhui', exists (select 1 from jours where j = public.aujourdhui_tunis()),
    'serie', (with recursive s(d, n) as (
                select case when exists (select 1 from jours where j = public.aujourdhui_tunis()) then public.aujourdhui_tunis() else public.aujourdhui_tunis() - 1 end, 0
                union all select s.d - 1, s.n + 1 from s where s.n < 400 and exists (select 1 from jours where j = s.d))
              select max(n) from s),
    'annonces', (select coalesce(json_agg(json_build_object('id', a.id, 'titre', a.titre, 'texte', a.texte, 'lien', a.lien) order by a.id desc), '[]')
                 from (select * from public.annonces b
                       where b.genre <> 'bilan' or exists (select 1 from public.roles_utilisateurs ro join moi on moi.user_id = ro.user_id where ro.role = 'admin')
                       order by b.id desc limit 5) a),
    'videos', '[]'::json
  ) end;
$$;

create table if not exists public.nouveautes_annoncees (
  genre      text not null check (genre in ('video', 'reel')),
  id         text not null,
  annonce_le timestamptz not null default now(),
  primary key (genre, id)
);
alter table public.nouveautes_annoncees enable row level security;
revoke all on public.nouveautes_annoncees from anon, authenticated;

create or replace function public.nouveautes_a_annoncer() returns table (genre text, id text, titre text)
language sql stable security definer set search_path = '' as $$
  select x.genre, x.id, x.titre from (
    select 'video' as genre, v.id, vv.titre, v.cree_le as quand, 0 as rang
      from public.videos v join public.videos_versions vv on vv.video_id = v.id and vv.langue = 'fr'
     where v.publie and (coalesce(vv.youtube, '') <> '' or coalesce(vv.fichier, '') <> '')
    union all
    select 'reel', r.id, r.titre, r.date_publication::timestamptz, r.ordre
      from public.reels r where r.publie and (coalesce(r.youtube, '') <> '' or coalesce(r.fichier, '') <> '')
  ) x
  where not exists (select 1 from public.nouveautes_annoncees n where n.genre = x.genre and n.id = x.id)
  order by x.genre desc, x.quand, x.rang
$$;

create or replace function public.annoncer_nouveautes() returns integer
language plpgsql security definer set search_path = '' as $$
declare nv integer; nr integer; un record; titres text; detail text;
begin
  perform pg_advisory_xact_lock(hashtext('annoncer_nouveautes'));
  select count(*) filter (where x.genre = 'video'), count(*) filter (where x.genre = 'reel'), string_agg(x.titre, ' · ')
    into nv, nr, titres from public.nouveautes_a_annoncer() x;
  if nv + nr = 0 then return 0; end if;
  if nv + nr = 1 then
    select * into un from public.nouveautes_a_annoncer();
    insert into public.annonces (titre, texte, lien, genre)
    values (left(case when nv = 1 then 'Nouvelle vidéo : ' else 'Nouveau Reel : ' end || un.titre, 120), 'Disponible maintenant sur Yousfi Academy.', case when nv = 1 then '#video-' || un.id else '#reel-' || un.id end, 'nouveaute');
  else
    detail := concat_ws(' et ', case when nv > 0 then nv || case when nv > 1 then ' nouvelles vidéos' else ' nouvelle vidéo' end end,
                               case when nr > 0 then nr || case when nr > 1 then ' nouveaux Reels' else ' nouveau Reel' end end);
    insert into public.annonces (titre, texte, lien, genre) values (detail, left(titres, 900), case when nv > 0 then '#videos' else '#reels' end, 'nouveaute');
  end if;
  insert into public.nouveautes_annoncees (genre, id) select x.genre, x.id from public.nouveautes_a_annoncer() x on conflict do nothing;
  return nv + nr;
end;
$$;

insert into public.nouveautes_annoncees (genre, id)
select x.genre, x.id from public.nouveautes_a_annoncer() x where x.id not in ('yt--_olRKYy-FQ', 'yt-wgXVPoVLCP4', 'yt-6eCsHde4SaQ')
on conflict do nothing;

create or replace function public.bilan_semaine() returns text
language plpgsql security definer set search_path = '' as $$
declare depuis timestamptz := now() - interval '7 days'; t text;
begin
  t := concat_ws(E'\n',
    'Nouveaux comptes : ' || (select count(*) from auth.users u where u.created_at > depuis) || ' (total : ' || (select count(*) from auth.users) || ')',
    'Étudiants actifs : ' || (select count(distinct a.user_id) from public.activite a where a.jour > public.aujourdhui_tunis() - 7
        and not exists (select 1 from public.roles_utilisateurs r where r.user_id = a.user_id and r.role = 'admin')),
    'Leçons terminées : ' || (select count(*) from public.progression_videos p where p.terminee_le > depuis),
    'Les plus suivies : ' || (select string_agg(left(x.titre, 70) || ' (' || x.n || ')', ', ' order by x.n desc, x.titre) from (
        select vv.titre, count(*) n from public.progression_videos p join public.videos_versions vv on vv.video_id = p.video_id and vv.langue = 'fr'
         where p.terminee_le > depuis group by vv.video_id, vv.titre order by 2 desc, 1 limit 3) x),
    'Certificats délivrés : ' || (select count(*) from public.certificats c where c.delivre_le > depuis),
    'Questions sans réponse : ' || (select count(*) from public.questions q where q.reponse is null),
    'Signalements : ' || (select count(*) from public.signalements),
    'Erreurs signalées : ' || (select count(*) from public.erreurs_client e where e.cree_le > depuis));
  insert into public.annonces (titre, texte, lien, genre)
  values ('Bilan de la semaine', left(t, 1000), 'https://waladmr.github.io/wala-s_portfolio/admin.html', 'bilan');
  return t;
end;
$$;

create table if not exists public.sauvegarde_jetons (
  empreinte text primary key check (empreinte ~ '^[0-9a-f]{64}$'),
  expire_le timestamptz not null
);
alter table public.sauvegarde_jetons enable row level security;
revoke all on public.sauvegarde_jetons from anon, authenticated;

create or replace function public.sauvegarde_autorisee() returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare j text;
begin
  j := nullif(current_setting('request.headers', true), '')::json ->> 'x-sauvegarde';
  if j is null or length(j) < 64 then return false; end if;
  return exists (select 1 from public.sauvegarde_jetons s where s.expire_le > now() and s.empreinte = encode(sha256(convert_to(j, 'UTF8')), 'hex'));
exception when others then return false;
end;
$$;
drop policy if exists "sauvegarde : lecture" on storage.objects;
create policy "sauvegarde : lecture" on storage.objects for select to anon
  using (bucket_id in ('fiches', 'avatars', 'medias') and (select public.sauvegarde_autorisee()));

revoke all on function public.theme_video(text), public.annonces_prevenir(), public.nouveautes_a_annoncer(), public.annoncer_nouveautes(), public.bilan_semaine()
  from public, anon, authenticated;
revoke all on function public.sauvegarde_autorisee() from public, authenticated;
grant execute on function public.sauvegarde_autorisee() to anon;

do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('annoncer-nouveautes', '0 17 * * *', 'select public.annoncer_nouveautes()');
    perform cron.schedule('bilan-semaine', '0 18 * * 0', 'select public.bilan_semaine()');
  end if;
end $$;

select 'ok' as nouveautes_et_bilan;
