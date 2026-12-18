-- =====================================================================
--  Yousfi Academy — classement des étudiants (à exécuter une fois, après 08)
--  Chaque étudiant publie son XP, son niveau et ses badges ; le nom et la photo viennent de son profil
--  (non falsifiables). Les comptes admin n'apparaissent pas. Chacun peut se retirer du classement.
--  Ne supprime aucune donnée existante.
-- =====================================================================
create table if not exists public.classement (
  user_id     uuid primary key references auth.users (id) on delete cascade default auth.uid(),
  nom         text,
  photo       text,
  xp          integer  not null default 0 check (xp between 0 and 1000000),
  niveau      smallint not null default 1 check (niveau between 1 and 100),
  badges      text[]   not null default '{}' check (cardinality(badges) <= 60),
  visible     boolean  not null default true,
  modifie_le  timestamptz not null default now()
);
create index if not exists classement_xp on public.classement (xp desc);

-- nom et photo recopiés du profil ; admin jamais visible ; identifiants de badges propres
create or replace function public.classement_profil() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' and pg_trigger_depth() <= 1 then new.user_id = auth.uid(); end if;
  select p.nom, p.photo into new.nom, new.photo from public.profils p where p.id = new.user_id;
  if exists (select 1 from public.roles_utilisateurs r where r.user_id = new.user_id and r.role = 'admin') then new.visible = false; end if;
  if exists (select 1 from unnest(new.badges) b where b !~ '^[a-z0-9-]{1,40}$') then
    raise exception 'badge invalide' using errcode = '22023';
  end if;
  new.modifie_le = now();
  return new;
end;
$$;
drop trigger if exists profil on public.classement;
create trigger profil before insert or update on public.classement for each row execute function public.classement_profil();

-- quand l'étudiant change de nom ou de photo, le classement suit
create or replace function public.profil_vers_classement() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.nom is distinct from old.nom or new.photo is distinct from old.photo then
    update public.classement set nom = new.nom where user_id = new.id;
  end if;
  return new;
end;
$$;
drop trigger if exists vers_classement on public.profils;
create trigger vers_classement after update of nom, photo on public.profils for each row execute function public.profil_vers_classement();

alter table public.classement enable row level security;
drop policy if exists "classement : lecture"   on public.classement;
drop policy if exists "classement : le sien"   on public.classement;
drop policy if exists "classement : modifier"  on public.classement;
drop policy if exists "classement : retirer"   on public.classement;
create policy "classement : lecture"  on public.classement for select to authenticated
  using (visible or user_id = (select auth.uid()) or public.est_admin());
create policy "classement : le sien"  on public.classement for insert to authenticated with check (user_id = (select auth.uid()));
create policy "classement : modifier" on public.classement for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "classement : retirer"  on public.classement for delete to authenticated
  using (user_id = (select auth.uid()) or public.est_admin());
revoke all on public.classement from anon;
grant select, insert, update, delete on public.classement to authenticated;

select 'ok' as classement;
