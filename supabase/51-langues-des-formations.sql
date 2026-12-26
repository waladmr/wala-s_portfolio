alter table public.playlists add column if not exists langue text not null default 'fr';
alter table public.playlists drop constraint if exists playlists_langue_connue;
alter table public.playlists add constraint playlists_langue_connue check (langue in ('fr', 'en', 'es', 'ar'));
alter table public.playlists add column if not exists version_de text references public.playlists (id) on delete set null;
alter table public.playlists drop constraint if exists playlists_version_autre;
alter table public.playlists add constraint playlists_version_autre check (version_de is null or version_de <> id);
create index if not exists playlists_version_de on public.playlists (version_de) where version_de is not null;

update public.playlists set langue = 'en', version_de = 'materiaux-metalliques'
where id = 'metallic-materials' and exists (select 1 from public.playlists where id = 'materiaux-metalliques');

select 'ok' as langues_des_formations;
