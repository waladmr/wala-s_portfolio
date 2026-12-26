drop trigger if exists b_professeur_confirme on auth.users;
drop function if exists public.professeur_adresse_confirmee(), public.professeur_activer(uuid, text), public.demander_professeur(text, text, text, text),
  public.admin_professeur_decider(uuid, boolean), public.admin_professeur_mail(uuid);
drop table if exists public.demandes_professeurs;
drop policy if exists "propositions : déposer" on storage.objects;
drop policy if exists "propositions : lire" on storage.objects;
drop policy if exists "propositions : supprimer" on storage.objects;
drop function if exists public.enseignants_publics(), public.admin_proposition_publier(uuid, text, text), public.admin_proposition_renvoyer(uuid, text, text),
  public.admin_enseignant_decider(uuid, text, text), public.proposition_retirer(uuid), public.proposition_enregistrer(uuid, jsonb), public.demander_enseignant(text, text),
  public.annoncer_fondateur(text, text), public.annoncer_perso(uuid, text, text, text), public.depot_proposition_autorise(text), public.est_enseignant();
delete from public.annonces where genre = 'perso';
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

alter table public.annonces drop constraint if exists annonces_perso_check;
alter table public.annonces drop constraint if exists annonces_genre_check;
alter table public.annonces add constraint annonces_genre_check check (genre in ('annonce', 'nouveaute', 'bilan'));
alter table public.annonces drop column if exists destinataire;
alter table public.videos drop column if exists enseignant_id;
drop table if exists public.propositions_lecons;
drop table if exists public.enseignants;
drop function if exists public.quiz_propose_valide(jsonb);

select 'annulé' as enseignants;
