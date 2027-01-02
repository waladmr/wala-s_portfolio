do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobname) from cron.job where jobname = 'publier-programmes';
  end if;
end $$;
drop function if exists public.publier_programmes(), public.bilan_mois(date), public.bilan_mois_chiffres(date, date);
drop table if exists public.annonces_programmees;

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
revoke all on function public.importer_flux_youtube(text, text, boolean) from public, anon, authenticated;

drop trigger if exists publication on public.playlists;
alter table public.playlists drop column if exists publier_le, drop column if exists publie_le;
drop trigger if exists publication on public.videos;
alter table public.videos drop column if exists publier_le, drop column if exists publie_le;
drop trigger if exists publication on public.documents;
alter table public.documents drop column if exists publier_le, drop column if exists publie_le;
drop trigger if exists publication on public.notes;
alter table public.notes drop column if exists publier_le, drop column if exists publie_le;
drop trigger if exists publication on public.reels;
alter table public.reels drop column if exists publier_le, drop column if exists publie_le;
drop function if exists public.marquer_publication();
