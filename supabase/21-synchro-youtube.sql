alter table public.playlists add column if not exists youtube_liste text;
alter table public.playlists drop constraint if exists playlists_youtube_liste_format;
alter table public.playlists add constraint playlists_youtube_liste_format check (youtube_liste is null or youtube_liste ~ '^[A-Za-z0-9_-]{10,64}$');

create or replace function public.playlist_youtube_norm() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.youtube_liste is not null then
    new.youtube_liste := coalesce(substring(new.youtube_liste from '[?&]list=([A-Za-z0-9_-]+)'), btrim(new.youtube_liste));
    if new.youtube_liste = '' then new.youtube_liste := null; end if;
  end if;
  return new;
end;
$$;
drop trigger if exists youtube_norm on public.playlists;
create trigger youtube_norm before insert or update of youtube_liste on public.playlists for each row execute function public.playlist_youtube_norm();

create table if not exists public.youtube_synchro (
  playlist_id text primary key references public.playlists (id) on delete cascade,
  derniere    timestamptz not null default now(),
  statut      text not null,
  ajoutees    integer not null default 0
);
alter table public.youtube_synchro enable row level security;
revoke all on public.youtube_synchro from anon, authenticated;
grant select on public.youtube_synchro to authenticated;
drop policy if exists "synchro youtube : admin lit" on public.youtube_synchro;
create policy "synchro youtube : admin lit" on public.youtube_synchro for select to authenticated using ((select public.est_admin()));

create or replace function public.texte_xml(x xml) returns text
language sql immutable set search_path = '' as $$
  select btrim(replace(replace(replace(replace(replace(x::text, '&lt;', '<'), '&gt;', '>'), '&quot;', '"'), '&#39;', ''''), '&amp;', '&'))
$$;

create or replace function public.importer_flux_youtube(pl text, flux text) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  ns text[] := array[array['a', 'http://www.w3.org/2005/Atom'], array['yt', 'http://www.youtube.com/xml/schemas/2015'], array['media', 'http://search.yahoo.com/mrss/']];
  doc xml; e record; vid text; titre text; descr text; cat text; ch text[]; cible text; n integer := 0; ord integer;
begin
  select categorie_id into cat from public.playlists where id = pl;
  if cat is null then return 0; end if;
  begin doc := xmlparse(document flux); exception when others then return 0; end;
  for e in
    select x, coalesce(public.texte_xml((xpath('/a:entry/a:published/text()', x, ns))[1]), '') as pub
    from unnest(xpath('/a:feed/a:entry', doc, ns)) x order by 2
  loop
    vid := public.texte_xml((xpath('/a:entry/yt:videoId/text()', e.x, ns))[1]);
    if vid is null or vid !~ '^[A-Za-z0-9_-]{11}$' then continue; end if;
    if exists (select 1 from public.videos_versions where youtube = vid) then continue; end if;
    titre := left(coalesce(public.texte_xml((xpath('/a:entry/a:title/text()', e.x, ns))[1]), 'Vidéo'), 200);
    descr := nullif(left(coalesce(public.texte_xml((xpath('/a:entry/media:group/media:description/text()', e.x, ns))[1]), ''), 4000), '');
    ch := regexp_match(titre, 'ch(?:apitre)?\.?\s*(\d+)\D{0,15}?partie\s*(\d+)', 'i');
    cible := null;
    if ch is not null then
      select v.id into cible
      from public.videos v join public.videos_versions vv on vv.video_id = v.id and vv.langue = 'fr'
      where v.playlist_id = pl and coalesce(vv.youtube, '') = ''
        and (regexp_match(vv.titre, 'ch(?:apitre)?\.?\s*(\d+)\D{0,15}?partie\s*(\d+)', 'i')) = ch
      order by v.ordre limit 1;
    end if;
    if cible is not null then
      update public.videos_versions set youtube = vid, description = coalesce(description, descr) where video_id = cible and langue = 'fr';
      update public.videos set publie = true, modifie_le = now() where id = cible;
    else
      select coalesce(max(ordre), 0) + 1 into ord from public.videos where playlist_id = pl;
      insert into public.videos (id, playlist_id, categorie_id, ordre, publie) values ('yt-' || vid, pl, cat, ord, true) on conflict (id) do nothing;
      insert into public.videos_versions (video_id, langue, titre, description, youtube) values ('yt-' || vid, 'fr', titre, descr, vid)
        on conflict (video_id, langue) do update set youtube = excluded.youtube;
    end if;
    n := n + 1;
  end loop;
  return n;
end;
$$;

create or replace function public.synchroniser_youtube() returns integer
language plpgsql security definer set search_path = '' as $$
declare p record; st integer; corps text; k integer; total integer := 0;
begin
  for p in select id, youtube_liste from public.playlists where youtube_liste is not null loop
    begin
      execute 'select status, content from extensions.http_get($1)' into st, corps
        using 'https://www.youtube.com/feeds/videos.xml?playlist_id=' || p.youtube_liste;
      if st = 200 then
        k := public.importer_flux_youtube(p.id, corps); total := total + k;
        insert into public.youtube_synchro (playlist_id, derniere, statut, ajoutees) values (p.id, now(), 'ok', k)
        on conflict (playlist_id) do update set derniere = now(), statut = 'ok', ajoutees = public.youtube_synchro.ajoutees + k;
      else
        insert into public.youtube_synchro (playlist_id, derniere, statut) values (p.id, now(), 'erreur ' || st)
        on conflict (playlist_id) do update set derniere = now(), statut = excluded.statut;
      end if;
    exception when others then
      insert into public.youtube_synchro (playlist_id, derniere, statut) values (p.id, now(), left(sqlerrm, 200))
      on conflict (playlist_id) do update set derniere = now(), statut = excluded.statut;
    end;
  end loop;
  return total;
end;
$$;

create or replace function public.synchroniser_youtube_maintenant() returns integer
language plpgsql security definer set search_path = '' as $$
begin
  if not public.est_admin() then raise exception 'réservé à l''admin' using errcode = '42501'; end if;
  return public.synchroniser_youtube();
end;
$$;

revoke all on function public.playlist_youtube_norm() from public, anon, authenticated;
revoke all on function public.texte_xml(xml) from public, anon;
revoke all on function public.importer_flux_youtube(text, text) from public, anon, authenticated;
revoke all on function public.synchroniser_youtube() from public, anon, authenticated;
revoke all on function public.synchroniser_youtube_maintenant() from public, anon;
grant execute on function public.synchroniser_youtube_maintenant() to authenticated;

do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'http') and exists (select 1 from pg_namespace where nspname = 'extensions') then
    create extension if not exists http with schema extensions;
  end if;
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('synchro-youtube', '7,37 * * * *', 'select public.synchroniser_youtube()');
  end if;
end $$;

select 'ok' as synchro_youtube;
