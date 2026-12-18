-- =====================================================================
--  Yousfi Academy — compte fondateur (admin) au niveau maximal (à exécuter une fois, après 12)
--  Demande du fondateur (18/12/2026) : niveau 100, XP au moins celle du niveau 100, tous les badges ouverts.
--  Ne concerne que les comptes ayant le rôle admin ; ne touche à aucun étudiant.
-- =====================================================================
create or replace function public.classement_profil() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' and auth.uid() is not null and pg_trigger_depth() <= 1 then new.user_id = auth.uid(); end if;
  select p.nom, p.photo into new.nom, new.photo from public.profils p where p.id = new.user_id;
  new.fondateur = exists (select 1 from public.roles_utilisateurs r where r.user_id = new.user_id and r.role = 'admin');
  new.visible = true;                                   -- le classement est obligatoire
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

update public.classement set modifie_le = now() where fondateur
   or user_id in (select user_id from public.roles_utilisateurs where role = 'admin');

select nom, niveau, xp, cardinality(badges) as badges from public.classement where fondateur;
