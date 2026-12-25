do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobname) from cron.job where jobname in ('annoncer-nouveautes', 'bilan-semaine');
  end if;
end $$;
delete from public.annonces where genre = 'bilan';
drop policy if exists "annonces : lecture" on public.annonces;
create policy "annonces : lecture" on public.annonces for select to authenticated using (true);
create or replace function public.annonces_prevenir() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.prevenir_appareils(null, 'annonce', '{}');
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
                 from (select * from public.annonces order by id desc limit 5) a),
    'videos', (select coalesce(json_agg(json_build_object('id', v.id, 'titre', vv.titre) order by v.cree_le desc), '[]')
               from (select * from public.videos where publie order by cree_le desc limit 5) v
               left join public.videos_versions vv on vv.video_id = v.id and vv.langue = 'fr')
  ) end;
$$;

create or replace function public.theme_video(titre text) returns text
language sql stable security definer set search_path = '' as $$
  select c.id from public.categories c
  order by (c.id = case
    when titre ~* 'fluide|fluid|navier|bernoulli|continuit|hydraul|viscosit' then 'fluides'
    when titre ~* 'solidworks|catia|\mcao\M|\mcad\M|autocad|inventor' then 'cao'
    when titre ~* 'usinage|fabrication|tournage|fraisage|soudage|machining|manufactur|welding' then 'fabrication'
    when titre ~* 'dynami|cin[ée]mat|kinemat|vitesse|acc[ée]l[ée]rat|newton' then 'dynamique'
    else 'rdm' end) desc, c.ordre, c.id
  limit 1
$$;

drop policy if exists "sauvegarde : lecture" on storage.objects;
drop function if exists public.sauvegarde_autorisee();
drop table if exists public.sauvegarde_jetons;
drop function if exists public.bilan_semaine();
drop function if exists public.annoncer_nouveautes();
drop function if exists public.nouveautes_a_annoncer();
drop table if exists public.nouveautes_annoncees;
alter table public.annonces drop constraint if exists annonces_genre_check;
alter table public.annonces drop column if exists genre;

select 'ok' as annulation;
