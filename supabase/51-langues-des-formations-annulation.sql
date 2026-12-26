alter table public.playlists drop column if exists version_de;
alter table public.playlists drop column if exists langue;

select 'ok' as annulation;
