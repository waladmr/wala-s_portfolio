create table if not exists public.donnees_etudiant (
  user_id     uuid not null references auth.users (id) on delete cascade,
  cle         text not null check (cle ~ '^ya-[a-zA-Z0-9_.:-]{1,80}$'),
  valeur      text check (valeur is null or char_length(valeur) <= 1500000),
  modifie_le  bigint not null,
  primary key (user_id, cle)
);
alter table public.donnees_etudiant enable row level security;
drop policy if exists "données : les siennes" on public.donnees_etudiant;
create policy "données : les siennes" on public.donnees_etudiant for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.donnees_etudiant from anon;
grant select, insert, update, delete on public.donnees_etudiant to authenticated;

create or replace function public.donnees_quota() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select coalesce(sum(char_length(coalesce(valeur, ''))), 0) from public.donnees_etudiant where user_id = new.user_id) > 4000000 then
    raise exception 'quota' using errcode = '54000', hint = 'Espace du compte plein (4 Mo)';
  end if;
  return new;
end;
$$;
drop trigger if exists quota on public.donnees_etudiant;
create constraint trigger quota after insert or update on public.donnees_etudiant
  deferrable initially deferred for each row execute function public.donnees_quota();

create or replace function public.supprimer_mon_compte() returns void
language plpgsql security definer set search_path = '' as $$
declare moi uuid := auth.uid();
begin
  if moi is null then raise exception 'non connecté' using errcode = '42501'; end if;
  if exists (select 1 from public.roles_utilisateurs where user_id = moi and role = 'admin') then
    raise exception 'Le compte administrateur ne peut pas être supprimé depuis le site.' using errcode = '42501';
  end if;
  delete from auth.users where id = moi;
end;
$$;
revoke all on function public.supprimer_mon_compte() from public, anon;
grant execute on function public.supprimer_mon_compte() to authenticated;

create or replace function public.est_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.roles_utilisateurs r where r.user_id = auth.uid() and r.role = 'admin')
     and (
       coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
       or not exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified')
     );
$$;
grant execute on function public.est_admin() to anon, authenticated;

create table if not exists public.signalements (
  id           bigint generated always as identity primary key,
  question_id  bigint not null references public.questions (id) on delete cascade,
  user_id      uuid not null references auth.users (id) on delete cascade default auth.uid(),
  raison       text check (char_length(raison) <= 300),
  cree_le      timestamptz not null default now(),
  unique (question_id, user_id)
);
alter table public.signalements enable row level security;
drop policy if exists "signalements : signaler" on public.signalements;
drop policy if exists "signalements : les siens" on public.signalements;
drop policy if exists "signalements : admin" on public.signalements;
create policy "signalements : signaler"  on public.signalements for insert to authenticated with check (user_id = (select auth.uid()));
create policy "signalements : les siens" on public.signalements for select to authenticated using (user_id = (select auth.uid()));
create policy "signalements : admin"     on public.signalements for all to authenticated using (public.est_admin()) with check (public.est_admin());
revoke all on public.signalements from anon;
grant select, insert, delete on public.signalements to authenticated;

create or replace function public.questions_limite() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.roles_utilisateurs where user_id = auth.uid() and role = 'admin') then return new; end if;
  if (select count(*) from public.questions where user_id = auth.uid() and cree_le > now() - interval '10 minutes') >= 5
     or (select count(*) from public.questions where user_id = auth.uid() and cree_le > now() - interval '1 day') >= 30 then
    raise exception 'limite' using errcode = '54000', hint = 'Trop de questions envoyées : réessayez plus tard.';
  end if;
  return new;
end;
$$;
drop trigger if exists limite on public.questions;
create trigger limite before insert on public.questions for each row execute function public.questions_limite();

create or replace function public.reveil() returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'questions_sans_reponse', (select count(*) from public.questions where reponse is null),
    'signalements',           (select count(*) from public.signalements)
  );
$$;
revoke all on function public.reveil() from public;
grant execute on function public.reveil() to anon, authenticated;

select 'ok' as corrections_avant_phase2;
