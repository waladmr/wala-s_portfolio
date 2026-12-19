-- =====================================================================
--  Portfolio — modèles 3D (CAO) : à exécuter une fois, après 15
--  Le fondateur dépose un fichier STEP dans Yousfi Admin ; il est converti dans le navigateur en modèle 3D léger (GLB)
--  rangé dans le stockage public « medias » (dossier cad/). Le portfolio affiche la liste à tous les visiteurs.
--  Le fichier STEP d'origine n'est pas publié (seule la forme 3D est visible, pas le fichier de CAO).
-- =====================================================================
create table if not exists public.modeles_cad (
  id           text primary key check (id ~ '^[a-z0-9-]{2,60}$'),
  titre        text not null check (char_length(titre) between 1 and 120),
  description  text check (char_length(description) <= 600),
  logiciel     text check (char_length(logiciel) <= 60),
  fichier      text not null check (fichier ~ '^cad/[a-z0-9-]+\.glb$'),
  miniature    text check (miniature is null or miniature ~ '^cad/[a-z0-9-]+\.(webp|png|jpg)$'),
  dimensions   text check (char_length(dimensions) <= 80),
  nb_pieces    integer check (nb_pieces between 0 and 100000),
  nb_faces     integer check (nb_faces >= 0),
  ordre        integer not null default 0,
  publie       boolean not null default true,
  cree_le      timestamptz not null default now()
);
alter table public.modeles_cad enable row level security;
drop policy if exists "modèles 3D : lecture" on public.modeles_cad;
drop policy if exists "modèles 3D : visiteurs" on public.modeles_cad;
drop policy if exists "modèles 3D : admin"   on public.modeles_cad;
create policy "modèles 3D : visiteurs" on public.modeles_cad for select to anon using (publie);
create policy "modèles 3D : lecture" on public.modeles_cad for select to authenticated using (publie or public.est_admin());
create policy "modèles 3D : admin"   on public.modeles_cad for all to authenticated using (public.est_admin()) with check (public.est_admin());
grant select on public.modeles_cad to anon;
grant select, insert, update, delete on public.modeles_cad to authenticated;

-- le stockage « medias » accepte aussi les modèles 3D (GLB, 30 Mo au plus)
update storage.buckets set file_size_limit = greatest(coalesce(file_size_limit, 0), 31457280),
  allowed_mime_types = (select array_agg(distinct m) from unnest(coalesce(allowed_mime_types, '{}') || array['model/gltf-binary', 'application/octet-stream']) m)
where id = 'medias';

select 'ok' as modeles_cad;
