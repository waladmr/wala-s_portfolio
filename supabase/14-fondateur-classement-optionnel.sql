-- =====================================================================
--  Yousfi Academy — présence du fondateur dans le classement : au choix (à exécuter une fois, après 13)
--  Les étudiants restent obligatoirement classés ; le compte fondateur (admin) peut s'afficher ou se masquer.
--  Un compte masqué n'apparaît nulle part : classement général, semaine, mois, champions, rangs des notifications et des profils publics.
-- =====================================================================
create or replace function public.classement_profil() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' and auth.uid() is not null and pg_trigger_depth() <= 1 then new.user_id = auth.uid(); end if;
  select p.nom, p.photo into new.nom, new.photo from public.profils p where p.id = new.user_id;
  new.fondateur = exists (select 1 from public.roles_utilisateurs r where r.user_id = new.user_id and r.role = 'admin');
  if not new.fondateur then new.visible = true; end if;   -- obligatoire pour les étudiants ; au choix pour le fondateur
  if exists (select 1 from unnest(new.badges) b where b !~ '^[a-z0-9-]{1,40}$') then
    raise exception 'badge invalide' using errcode = '22023';
  end if;
  if new.fondateur then                                 -- fondateur : toujours au niveau maximal, tous les badges
    new.niveau = 100;
    new.xp = greatest(new.xp, public.xp_du_niveau(100));
    new.badges = (select array_agg(distinct b) from unnest(new.badges || array['premiers-pas', 'lecteur', 'premier-quiz', 'sans-faute', 'expert-quiz',
      'collection', 'tour-themes', 'diplome', 'communaute', 'proposition', 'major', 'concentre', 'organise', 'appli', 'premier-reel',
      'fan-reels', 'tous-reels', 'quiz-videos', 'champion-semaine', 'polyglotte']) b);
  end if;
  new.modifie_le = now();
  return new;
end;
$$;

drop policy if exists "classement : lecture" on public.classement;
create policy "classement : lecture" on public.classement for select to authenticated
  using (visible or user_id = (select auth.uid()) or public.est_admin());

create or replace function public.classement_periode(periode text) returns table (user_id uuid, nom text, photo text, niveau smallint, badges text[], fondateur boolean, xp integer, gain integer)
language sql stable security definer set search_path = '' as $$
  with p as (select case when periode = 'mois' then date_trunc('month', public.aujourdhui_tunis())::date
                         else date_trunc('week', public.aujourdhui_tunis())::date end as debut)
  select c.user_id, c.nom, c.photo, c.niveau, c.badges, c.fondateur, c.xp, public.xp_gagnee(c.user_id, p.debut, public.aujourdhui_tunis())
  from public.classement c, p
  where auth.uid() is not null and c.visible
  order by 8 desc, c.xp desc;
$$;

create or replace function public.champions_semaines() returns table (semaine date, user_id uuid, nom text, photo text, gain integer)
language sql stable security definer set search_path = '' as $$
  with semaines as (
    select generate_series(date_trunc('week', min(jour))::date, date_trunc('week', public.aujourdhui_tunis())::date - 7, interval '7 days')::date as debut
    from public.xp_historique
  ), gains as (
    select s.debut, c.user_id, c.nom, c.photo, public.xp_gagnee(c.user_id, s.debut, s.debut + 6) as g
    from semaines s cross join public.classement c where c.visible
  )
  select distinct on (debut) debut, user_id, nom, photo, g from gains
  where g > 0 and auth.uid() is not null
  order by debut desc, g desc;
$$;

create or replace function public.profil_public(id uuid) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'nom', p.nom, 'photo', p.photo, 'depuis', p.cree_le,
    'niveau', c.niveau, 'xp', c.xp, 'badges', c.badges, 'fondateur', c.fondateur,
    'rang', (select count(*) + 1 from public.classement c2 where c2.visible and c2.xp > c.xp),
    'comptes', (select count(*) from public.classement where visible),
    'certificats', (select coalesce(json_agg(pl.titre), '[]') from public.donnees_etudiant d,
                      jsonb_array_elements_text(case when jsonb_typeof(d.valeur::jsonb) = 'array' then d.valeur::jsonb else '[]'::jsonb end) cid
                      join public.playlists pl on pl.id = cid
                    where d.user_id = p.id and d.cle = 'ya-certs'))
  from public.profils p left join public.classement c on c.user_id = p.id
  where p.id = profil_public.id and p.public;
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

select nom, visible from public.classement where fondateur;
