-- =====================================================================
--  Yousfi Academy — à exécuter une fois, après 14
--  1. Renforcement suite à l'audit Supabase (Security Advisor, 18/12/2026)
--     - fonctions internes (déclencheurs) : plus appelables depuis l'extérieur
--     - est_admin() : réservée aux comptes connectés
--     - photos de profil : chacun ne peut lister que ses propres fichiers (les photos restent affichables par leur adresse)
--     Restent volontairement publiques : verifier_certificat, profil_public, notifications_appareil, reveil.
--  2. Erreurs du site enregistrées pour le fondateur (Yousfi Admin → Erreurs récentes)
-- =====================================================================

-- ---------- 1. Fonctions internes : exécution réservée à la base ----------
do $$ declare f text; begin
  foreach f in array array['certificat_modif()', 'classement_historique()', 'classement_nouveau()', 'classement_profil()', 'donnees_quota()',
    'donnees_vers_classement()', 'noter_activite()', 'nouvel_utilisateur()', 'photo_questions()', 'profil_vers_classement()',
    'question_auteur()', 'questions_limite()', 'reponses_limite()', 'maj_modifie_le()'] loop
    begin execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    exception when undefined_function then null; end;
  end loop;
end $$;

revoke execute on function public.est_admin() from public, anon;
grant execute on function public.est_admin() to authenticated;

drop policy if exists "avatars : lire" on storage.objects;
create policy "avatars : lire" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and name like (select auth.uid())::text || '/%');

-- ---------- 2. Erreurs du site ----------
create table if not exists public.erreurs_client (
  id        bigint generated always as identity primary key,
  user_id   uuid references auth.users (id) on delete set null,
  message   text not null check (char_length(message) <= 500),
  source    text check (char_length(source) <= 300),
  page      text check (char_length(page) <= 200),
  appareil  text check (char_length(appareil) <= 300),
  version   text check (char_length(version) <= 40),
  cree_le   timestamptz not null default now()
);
create index if not exists erreurs_client_date on public.erreurs_client (cree_le desc);
alter table public.erreurs_client enable row level security;
drop policy if exists "erreurs : admin" on public.erreurs_client;
create policy "erreurs : admin" on public.erreurs_client for all to authenticated using (public.est_admin()) with check (public.est_admin());
revoke all on public.erreurs_client from anon;
grant select, delete on public.erreurs_client to authenticated;

-- enregistrement par le site (avec ou sans compte), limité : 20 par compte et par heure, 500 au total par heure
create or replace function public.signaler_erreur(message text, source text default null, page text default null, appareil text default null, version text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.erreurs_client where cree_le > now() - interval '1 hour') >= 500 then return; end if;
  if auth.uid() is not null and (select count(*) from public.erreurs_client where user_id = auth.uid() and cree_le > now() - interval '1 hour') >= 20 then return; end if;
  insert into public.erreurs_client (user_id, message, source, page, appareil, version)
  values (auth.uid(), left(coalesce(message, '?'), 500), left(source, 300), left(page, 200), left(appareil, 300), left(version, 40));
  delete from public.erreurs_client where cree_le < now() - interval '60 days';      -- on garde deux mois
end;
$$;
revoke all on function public.signaler_erreur(text, text, text, text, text) from public;
grant execute on function public.signaler_erreur(text, text, text, text, text) to anon, authenticated;

select 'ok' as securite_et_erreurs;
