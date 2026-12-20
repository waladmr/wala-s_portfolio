alter table public.documents add column if not exists playlist_id text references public.playlists (id) on delete set null;
alter table public.playlists add column if not exists acces_libre boolean not null default false;

update public.documents set playlist_id = 'mecanique-fluides' where id like 'mf-%';
update public.playlists set acces_libre = true where id = 'mecanique-fluides';

select (select string_agg(id, ', ') from public.documents where playlist_id = 'mecanique-fluides') as fiches, (select acces_libre from public.playlists where id = 'mecanique-fluides') as acces_libre;
