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
-- Stockage (simplifié) comme dans Supabase
create schema storage;
grant usage on schema storage to anon, authenticated;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets (id), name text, owner uuid);
alter table storage.objects enable row level security;
grant all on storage.objects, storage.buckets to anon, authenticated;

-- Comme Supabase : contenu du jeton (niveau d'authentification « aal1 » / « aal2 ») et facteurs de vérification en deux étapes
create function auth.jwt() returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb
$$;
grant execute on function auth.jwt() to anon, authenticated;
create table auth.mfa_factors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'unverified'
);

alter table auth.users add column created_at timestamptz not null default now();
