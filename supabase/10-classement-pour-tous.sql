-- =====================================================================
--  Yousfi Academy — classement obligatoire et complet (à exécuter une fois, après 09)
--  - tous les comptes (étudiants et fondateur) figurent dans le classement, sans possibilité de s'en retirer
--  - chaque compte existant y est ajouté tout de suite, avec le niveau et les badges déjà enregistrés
--    sur son compte (données d'étude synchronisées), quel que soit le téléphone utilisé
--  - tout nouveau compte y entre dès l'inscription
--  - le classement suit les données d'étude envoyées par n'importe quel appareil (niveau, badges)
--  Ne supprime aucune donnée existante.
-- =====================================================================

alter table public.classement add column if not exists fondateur boolean not null default false;

-- XP minimale d'un niveau (même formule que le site : 50 (L-1) + 6 (L-1)(L-2))
create or replace function public.xp_du_niveau(l integer) returns integer
language sql immutable set search_path = '' as $$ select 50 * (greatest(l, 1) - 1) + 6 * (greatest(l, 1) - 1) * (greatest(l, 1) - 2) $$;

-- lit un niveau et une liste de badges dans les données d'étude d'un compte (valeurs JSON enregistrées par le site)
create or replace function public.lire_niveau(v text) returns integer
language plpgsql immutable set search_path = '' as $$
begin return least(greatest(coalesce((v::jsonb #>> '{}')::numeric::integer, 1), 1), 100);
exception when others then return 1; end;
$$;
create or replace function public.lire_badges(v text) returns text[]
language plpgsql immutable set search_path = '' as $$
begin
  return coalesce((select array_agg(b) from (select jsonb_array_elements_text(v::jsonb) b limit 60) x where b ~ '^[a-z0-9-]{1,40}$'), '{}');
exception when others then return '{}';
end;
$$;

-- nom et photo du profil, visible pour tous, fondateur signalé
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
  new.modifie_le = now();
  return new;
end;
$$;

-- lecture : tout compte connecté voit tout le classement ; plus personne ne peut s'en retirer
drop policy if exists "classement : lecture" on public.classement;
drop policy if exists "classement : retirer" on public.classement;
create policy "classement : lecture" on public.classement for select to authenticated using (true);
create policy "classement : retirer" on public.classement for delete to authenticated using (public.est_admin());

-- nouveau compte → ligne du classement dès l'inscription
create or replace function public.classement_nouveau() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.classement (user_id) values (new.id) on conflict (user_id) do nothing;
  return new;
end;
$$;
drop trigger if exists vers_classement_nouveau on public.profils;
create trigger vers_classement_nouveau after insert on public.profils for each row execute function public.classement_nouveau();

-- données d'étude envoyées par un appareil (niveau, badges) → classement à jour, même sans ouvrir le classement
create or replace function public.donnees_vers_classement() returns trigger
language plpgsql security definer set search_path = '' as $$
declare l integer;
begin
  if new.cle = 'ya-level' and new.valeur is not null then
    l := public.lire_niveau(new.valeur);
    insert into public.classement (user_id, niveau, xp) values (new.user_id, l, public.xp_du_niveau(l))
    on conflict (user_id) do update set niveau = greatest(public.classement.niveau, excluded.niveau),
                                        xp = greatest(public.classement.xp, excluded.xp);
  elsif new.cle = 'ya-badges' and new.valeur is not null then
    insert into public.classement (user_id, badges) values (new.user_id, public.lire_badges(new.valeur))
    on conflict (user_id) do update set badges = case when cardinality(excluded.badges) >= cardinality(public.classement.badges)
                                                      then excluded.badges else public.classement.badges end;
  end if;
  return new;
end;
$$;
drop trigger if exists vers_classement on public.donnees_etudiant;
create trigger vers_classement after insert or update of valeur on public.donnees_etudiant
  for each row execute function public.donnees_vers_classement();

-- tous les comptes existants, avec ce qui est déjà enregistré sur leur compte
insert into public.classement (user_id, niveau, xp, badges)
select u.id,
       coalesce(public.lire_niveau(lv.valeur), 1),
       public.xp_du_niveau(coalesce(public.lire_niveau(lv.valeur), 1)),
       coalesce(public.lire_badges(bd.valeur), '{}')
from auth.users u
left join public.donnees_etudiant lv on lv.user_id = u.id and lv.cle = 'ya-level'
left join public.donnees_etudiant bd on bd.user_id = u.id and bd.cle = 'ya-badges'
on conflict (user_id) do update set
  niveau = greatest(public.classement.niveau, excluded.niveau),
  xp     = greatest(public.classement.xp, excluded.xp),
  badges = case when cardinality(excluded.badges) > cardinality(public.classement.badges) then excluded.badges else public.classement.badges end;

-- et tout le monde visible (y compris ceux qui s'étaient retirés)
update public.classement set visible = true;

select count(*) as comptes_dans_le_classement from public.classement;
