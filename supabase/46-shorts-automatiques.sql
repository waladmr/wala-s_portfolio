create table if not exists public.youtube_importes (
  youtube    text primary key,
  importe_le timestamptz not null default now()
);
alter table public.youtube_importes enable row level security;
revoke all on public.youtube_importes from anon, authenticated;

create table if not exists public.youtube_chaine (
  genre    text primary key check (genre in ('shorts', 'videos')),
  derniere timestamptz not null default now(),
  statut   text not null,
  ajoutees integer not null default 0
);
alter table public.youtube_chaine enable row level security;
revoke all on public.youtube_chaine from anon, authenticated;
grant select on public.youtube_chaine to authenticated;
drop policy if exists "chaine youtube : admin lit" on public.youtube_chaine;
create policy "chaine youtube : admin lit" on public.youtube_chaine for select to authenticated using ((select public.est_admin()));

create or replace function public.theme_video(titre text) returns text
language sql stable security definer set search_path = '' as $$
  select c.id from public.categories c
  order by (c.id = case
    when titre ~* 'fluide|fluid|navier|bernoulli|continuit|hydraul|viscosit' then 'fluides'
    when titre ~* 'solidworks|catia|\mcao\M|\mcad\M|autocad|inventor' then 'cao'
    when titre ~* 'usinage|fabrication|tournage|fraisage|soudage|machining|manufactur|welding' then 'fabrication'
    when titre ~* 'dynami|cin[ée]mat|kinemat|vitesse|acc[ée]l[ée]rat|newton' then 'dynamique'
    else 'rdm' end) desc, c.ordre, c.id
  limit 1
$$;

create or replace function public.memoriser_youtube() returns void
language sql security definer set search_path = '' as $$
  insert into public.youtube_importes (youtube)
  select x.youtube from public.videos_versions x where coalesce(x.youtube, '') <> ''
  union select r.youtube from public.reels r where coalesce(r.youtube, '') <> ''
  on conflict (youtube) do nothing
$$;

create or replace function public.importer_chaine_youtube(flux text, type_flux text) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  ns text[] := array[array['a', 'http://www.w3.org/2005/Atom'], array['yt', 'http://www.youtube.com/xml/schemas/2015'], array['media', 'http://search.yahoo.com/mrss/']];
  doc xml; e record; vid text; titre text; descr text; cat text; n integer := 0;
begin
  begin doc := xmlparse(document flux); exception when others then return 0; end;
  perform public.memoriser_youtube();
  for e in
    select x, coalesce(public.texte_xml((xpath('/a:entry/a:published/text()', x, ns))[1]), '') as pub
    from unnest(xpath('/a:feed/a:entry', doc, ns)) x order by 2
  loop
    vid := public.texte_xml((xpath('/a:entry/yt:videoId/text()', e.x, ns))[1]);
    if vid is null or vid !~ '^[A-Za-z0-9_-]{11}$' or e.pub !~ '^\d{4}-\d\d-\d\dT' then continue; end if;
    if exists (select 1 from public.youtube_importes i where i.youtube = vid) then continue; end if;
    titre := left(coalesce(public.texte_xml((xpath('/a:entry/a:title/text()', e.x, ns))[1]), 'Vidéo'), 200);
    descr := nullif(left(coalesce(public.texte_xml((xpath('/a:entry/media:group/media:description/text()', e.x, ns))[1]), ''), 4000), '');
    if type_flux = 'shorts' then
      insert into public.reels (id, titre, date_publication, youtube, description, ordre, publie)
      values ('yt-' || vid, titre, (e.pub::timestamptz at time zone 'Africa/Tunis')::date, vid, descr, (select coalesce(max(r.ordre), -1) + 1 from public.reels r), true)
      on conflict (id) do nothing;
    else
      cat := public.theme_video(titre);
      if cat is null then continue; end if;
      insert into public.videos (id, playlist_id, categorie_id, ordre, publie)
      values ('yt-' || vid, null, cat, (select coalesce(max(v.ordre), 0) + 1 from public.videos v where v.playlist_id is null), true) on conflict (id) do nothing;
      insert into public.videos_versions (video_id, langue, titre, description, youtube) values ('yt-' || vid, 'fr', titre, descr, vid)
      on conflict (video_id, langue) do nothing;
    end if;
    insert into public.youtube_importes (youtube) values (vid) on conflict (youtube) do nothing;
    n := n + 1;
  end loop;
  return n;
end;
$$;

create or replace function public.importer_flux_youtube(pl text, flux text, creer boolean default true) returns integer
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
    if exists (select 1 from public.videos_versions where youtube = vid) then
      if creer then
        update public.videos set playlist_id = pl, categorie_id = cat, modifie_le = now(),
               ordre = (select coalesce(max(o.ordre), 0) + 1 from public.videos o where o.playlist_id = pl)
         where id = 'yt-' || vid and playlist_id is null;
      end if;
      continue;
    end if;
    titre := left(coalesce(public.texte_xml((xpath('/a:entry/a:title/text()', e.x, ns))[1]), 'Vidéo'), 200);
    descr := nullif(left(coalesce(public.texte_xml((xpath('/a:entry/media:group/media:description/text()', e.x, ns))[1]), ''), 4000), '');
    ch := public.reperes_lecon(titre);
    cible := null;
    if ch is not null then
      select v.id into cible
      from public.videos v join public.videos_versions vv on vv.video_id = v.id and vv.langue = 'fr'
      where v.playlist_id = pl and coalesce(vv.youtube, '') = '' and public.reperes_lecon(vv.titre) = ch
      order by v.ordre limit 1;
    end if;
    if cible is not null then
      update public.videos_versions set youtube = vid, description = coalesce(description, descr) where video_id = cible and langue = 'fr';
      update public.videos set publie = true, modifie_le = now() where id = cible;
      n := n + 1;
    elsif creer then
      select coalesce(max(ordre), 0) + 1 into ord from public.videos where playlist_id = pl;
      insert into public.videos (id, playlist_id, categorie_id, ordre, publie) values ('yt-' || vid, pl, cat, ord, true) on conflict (id) do nothing;
      insert into public.videos_versions (video_id, langue, titre, description, youtube) values ('yt-' || vid, 'fr', titre, descr, vid)
        on conflict (video_id, langue) do update set youtube = excluded.youtube;
      n := n + 1;
    end if;
  end loop;
  return n;
end;
$$;

create or replace function public.synchroniser_youtube() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  chaine constant text := 'IB9RH0-B3-Lt9zXenEkKVQ';
  adresse constant text := 'https://www.youtube.com/feeds/videos.xml?playlist_id=';
  p record; g record; st integer; corps text; k integer; total integer := 0;
begin
  for p in select id, youtube_liste from public.playlists where youtube_liste is not null order by ordre, id loop
    begin
      execute 'select status, content from extensions.http_get($1)' into st, corps using adresse || p.youtube_liste;
      if st = 200 then
        k := public.importer_flux_youtube(p.id, corps, true); total := total + k;
        insert into public.youtube_synchro (playlist_id, derniere, statut, ajoutees) values (p.id, now(), 'ok', k)
        on conflict (playlist_id) do update set derniere = now(), statut = 'ok', ajoutees = public.youtube_synchro.ajoutees + k;
      else
        insert into public.youtube_synchro (playlist_id, derniere, statut) values (p.id, now(), 'erreur ' || coalesce(st::text, '?'))
        on conflict (playlist_id) do update set derniere = now(), statut = excluded.statut;
      end if;
    exception when others then
      insert into public.youtube_synchro (playlist_id, derniere, statut) values (p.id, now(), left(sqlerrm, 200))
      on conflict (playlist_id) do update set derniere = now(), statut = excluded.statut;
    end;
  end loop;
  for g in select * from (values ('videos', 'UULF'), ('shorts', 'UUSH')) x(genre, prefixe) loop
    begin
      execute 'select status, content from extensions.http_get($1)' into st, corps using adresse || g.prefixe || chaine;
      if st = 200 then
        k := 0;
        if g.genre = 'videos' then
          for p in select id from public.playlists where youtube_liste is not null order by ordre, id loop
            k := k + public.importer_flux_youtube(p.id, corps, false);
          end loop;
        end if;
        k := k + public.importer_chaine_youtube(corps, g.genre); total := total + k;
        insert into public.youtube_chaine (genre, derniere, statut, ajoutees) values (g.genre, now(), 'ok', k)
        on conflict (genre) do update set derniere = now(), statut = 'ok', ajoutees = public.youtube_chaine.ajoutees + k;
      else
        insert into public.youtube_chaine (genre, derniere, statut) values (g.genre, now(), 'erreur ' || coalesce(st::text, '?'))
        on conflict (genre) do update set derniere = now(), statut = excluded.statut;
      end if;
    exception when others then
      insert into public.youtube_chaine (genre, derniere, statut) values (g.genre, now(), left(sqlerrm, 200))
      on conflict (genre) do update set derniere = now(), statut = excluded.statut;
    end;
  end loop;
  return total;
end;
$$;

select public.memoriser_youtube();

revoke all on function public.theme_video(text), public.memoriser_youtube(), public.importer_chaine_youtube(text, text) from public, anon, authenticated;
revoke all on function public.importer_flux_youtube(text, text, boolean) from public, anon, authenticated;
revoke all on function public.synchroniser_youtube() from public, anon, authenticated;

do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('synchro-youtube', '7,22,37,52 * * * *', 'select public.synchroniser_youtube()');
  end if;
end $$;

select 'ok' as shorts_automatiques;
