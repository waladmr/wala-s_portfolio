alter table public.playlists add column if not exists miniature text check (miniature is null or char_length(miniature) <= 500);

update public.playlists set miniature = 'assets/images/formations/rdm.webp' where id = 'initiation-rdm';
update public.playlists set miniature = 'assets/images/formations/mecanique-fluides.webp' where id = 'mecanique-fluides';

select id, miniature from public.playlists where miniature is not null;
