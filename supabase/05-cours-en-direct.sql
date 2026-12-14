-- =====================================================================
--  Yousfi Academy — cours en direct (réunions vidéo gratuites avec Jitsi Meet)
--  À exécuter une fois dans Supabase (SQL Editor), après 01 à 04. Peut être relancé.
--  cours_direct : séances programmées par l'admin (Yousfi Admin → Cours en direct).
--    lecture  : comptes connectés uniquement (le lien de la réunion n'est jamais visible sans compte)
--    écriture : admin uniquement
-- =====================================================================

create table if not exists public.cours_direct (
  id            text primary key,
  titre         text not null check (length(titre) between 1 and 200),
  categorie_id  text references public.categories (id) on delete set null,
  debut         timestamptz not null,
  duree_min     integer not null default 60 check (duree_min between 5 and 600),
  lien          text not null check (lien ~ '^https://[^\s]+$' and length(lien) <= 500),
  description   text,
  ordre         integer not null default 0,
  cree_le       timestamptz not null default now()
);
create index if not exists cours_direct_debut on public.cours_direct (debut);
alter table public.cours_direct enable row level security;
drop policy if exists "cours direct : lecture" on public.cours_direct;
drop policy if exists "cours direct : admin"   on public.cours_direct;
create policy "cours direct : lecture" on public.cours_direct for select to authenticated using (true);
create policy "cours direct : admin"   on public.cours_direct for all to authenticated using (public.est_admin()) with check (public.est_admin());
revoke all on public.cours_direct from anon;
grant select, insert, update, delete on public.cours_direct to authenticated;

select 'cours_direct prête' as resultat, count(*) as seances from public.cours_direct;
