\set ON_ERROR_STOP 1
insert into public.categories (id, titre) values ('essai-yt', 'Essai YouTube') on conflict do nothing;
insert into public.playlists (id, titre, categorie_id, youtube_liste) values ('essai-yt-pl', 'Formation d''essai', 'essai-yt', 'https://www.youtube.com/playlist?list=PLessaiABCDEF123');
insert into public.videos (id, playlist_id, categorie_id, ordre) values ('essai-ch1-1', 'essai-yt-pl', 'essai-yt', 1), ('essai-ch1-2', 'essai-yt-pl', 'essai-yt', 2);
insert into public.videos_versions (video_id, langue, titre, fichier) values
  ('essai-ch1-1', 'fr', 'Ch.1 · Partie 1 — Hypothèses générales', 'videos/essai/a.mp4'),
  ('essai-ch1-2', 'fr', 'Ch.1 · Partie 2 — Cohésion', 'videos/essai/b.mp4');
do $$
declare
  flux text := '<?xml version="1.0" encoding="UTF-8"?><feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns:media="http://search.yahoo.com/mrss/" xmlns="http://www.w3.org/2005/Atom">'
    || '<entry><yt:videoId>AAAAAAAAAA1</yt:videoId><title>Ch1 Partie1 Hypothèses génerales</title><published>2026-12-19T21:20:41+00:00</published><media:group><media:description>Première &amp; meilleure</media:description></media:group></entry>'
    || '<entry><yt:videoId>BBBBBBBBBB2</yt:videoId><title>Bonus : exercices corrigés d&apos;RDM</title><published>2026-12-20T10:00:00+00:00</published><media:group><media:description></media:description></media:group></entry>'
    || '<entry><yt:videoId>pas-valide</yt:videoId><title>Ch9 Partie9</title><published>2026-12-21T10:00:00+00:00</published></entry>'
    || '</feed>';
  n integer;
begin
  if (select youtube_liste from public.playlists where id = 'essai-yt-pl') <> 'PLessaiABCDEF123' then raise exception 'ÉCHEC : lien de playlist non normalisé'; end if;
  raise notice 'OK  lien YouTube de la playlist réduit à son identifiant';
  n := public.importer_flux_youtube('essai-yt-pl', flux);
  if n <> 2 then raise exception 'ÉCHEC : % vidéos importées au lieu de 2', n; end if;
  if (select youtube from public.videos_versions where video_id = 'essai-ch1-1' and langue = 'fr') <> 'AAAAAAAAAA1' then raise exception 'ÉCHEC : leçon prévue non reliée'; end if;
  if (select description from public.videos_versions where video_id = 'essai-ch1-1') <> 'Première & meilleure' then raise exception 'ÉCHEC : description mal décodée'; end if;
  if coalesce((select youtube from public.videos_versions where video_id = 'essai-ch1-2'), '') <> '' then raise exception 'ÉCHEC : mauvaise leçon reliée'; end if;
  raise notice 'OK  « Ch1 Partie1 » relié à la leçon prévue Ch.1 · Partie 1 (notes et quiz conservés)';
  if (select ordre from public.videos where id = 'yt-BBBBBBBBBB2') <> 3 or (select titre from public.videos_versions where video_id = 'yt-BBBBBBBBBB2') <> 'Bonus : exercices corrigés d''RDM' then raise exception 'ÉCHEC : nouvelle leçon'; end if;
  raise notice 'OK  vidéo sans leçon prévue ajoutée à la fin de la formation';
  if exists (select 1 from public.videos_versions where youtube = 'pas-valide') then raise exception 'ÉCHEC : identifiant invalide accepté'; end if;
  raise notice 'OK  identifiant YouTube invalide ignoré';
  if public.importer_flux_youtube('essai-yt-pl', flux) <> 0 or (select count(*) from public.videos where playlist_id = 'essai-yt-pl') <> 3 then raise exception 'ÉCHEC : doublons au 2e passage'; end if;
  raise notice 'OK  2e synchronisation : aucun doublon';
  if public.importer_flux_youtube('essai-yt-pl', 'pas du xml') <> 0 then raise exception 'ÉCHEC : flux invalide'; end if;
  raise notice 'OK  flux illisible ignoré sans erreur';
end $$;

set role authenticated; set request.jwt.claim.sub = '44444444-4444-4444-4444-444444444444';
do $$ begin
  begin perform public.importer_flux_youtube('essai-yt-pl', '<feed/>'); raise exception 'ÉCHEC : import appelable par un étudiant';
  exception when insufficient_privilege then raise notice 'OK  étudiant : ne peut pas importer de vidéos'; end;
  begin perform public.synchroniser_youtube_maintenant(); raise exception 'ÉCHEC : synchro lancée par un étudiant';
  exception when insufficient_privilege then raise notice 'OK  étudiant : ne peut pas lancer la synchronisation'; end;
  if exists (select 1 from public.youtube_synchro) then raise exception 'ÉCHEC : état de synchro lisible'; end if;
end $$;
reset role; reset request.jwt.claim.sub;
set role anon;
do $$ begin
  begin perform public.synchroniser_youtube(); raise exception 'ÉCHEC : synchro appelable sans compte';
  exception when insufficient_privilege then raise notice 'OK  sans compte : synchronisation impossible'; end;
end $$;
reset role;
