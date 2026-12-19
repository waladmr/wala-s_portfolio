create or replace function public.reperes_lecon(titre text) returns text[]
language sql immutable set search_path = '' as $$
  select case when m is null then null else array[ltrim(m[1], '0'), coalesce(ltrim((regexp_match(titre, 'partie\s*(\d+)', 'i'))[1], '0'), '')] end
  from (select regexp_match(coalesce(titre, ''), 'ch(?:apitre)?\.?\s*(\d+)', 'i') m) x
$$;

drop function if exists public.importer_flux_youtube(text, text);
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
    if exists (select 1 from public.videos_versions where youtube = vid) then continue; end if;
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
  ns text[] := array[array['a', 'http://www.w3.org/2005/Atom'], array['yt', 'http://www.youtube.com/xml/schemas/2015']];
  p record; st integer; corps text; chaine text; st2 integer; corps2 text; k integer; total integer := 0;
begin
  for p in select id, youtube_liste from public.playlists where youtube_liste is not null loop
    begin
      execute 'select status, content from extensions.http_get($1)' into st, corps
        using 'https://www.youtube.com/feeds/videos.xml?playlist_id=' || p.youtube_liste;
      if st = 200 then
        k := public.importer_flux_youtube(p.id, corps, true);
        begin chaine := public.texte_xml((xpath('/a:feed/yt:channelId/text()', xmlparse(document corps), ns))[1]); exception when others then chaine := null; end;
        if chaine ~ '^UC[A-Za-z0-9_-]{22}$' then
          execute 'select status, content from extensions.http_get($1)' into st2, corps2
            using 'https://www.youtube.com/feeds/videos.xml?channel_id=' || chaine;
          if st2 = 200 then k := k + public.importer_flux_youtube(p.id, corps2, false); end if;
        end if;
        total := total + k;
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

revoke all on function public.reperes_lecon(text) from public, anon;
revoke all on function public.importer_flux_youtube(text, text, boolean) from public, anon, authenticated;
revoke all on function public.synchroniser_youtube() from public, anon, authenticated;

select 'ok' as synchro_youtube_chaine;
