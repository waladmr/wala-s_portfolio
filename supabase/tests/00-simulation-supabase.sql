-- Simulation minimale de l'environnement Supabase, pour tester le schéma sur un PostgreSQL local.
-- NE PAS exécuter dans Supabase (ces objets y existent déjà).
create role anon nologin;
create role authenticated nologin;
create schema auth;
create table auth.users (
  id uuid primary key default gen_random_uuid(),
  email text,
  raw_user_meta_data jsonb default '{}'
);
-- Comme dans Supabase : l'identifiant de l'utilisateur connecté vient du jeton (ici d'un réglage de session)
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
grant usage on schema auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
-- Comme Supabase : les rôles anon et authenticated reçoivent par défaut TOUS les droits sur les nouvelles tables ;
-- seule la RLS les limite. Les tests vérifient donc vraiment les règles RLS.
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant all on sequences to anon, authenticated;
alter default privileges in schema public grant all on functions to anon, authenticated;
grant usage on schema public to anon, authenticated;
