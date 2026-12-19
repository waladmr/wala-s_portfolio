\set ON_ERROR_STOP 1
insert into public.videos (id, playlist_id, categorie_id, ordre) values ('essai-ch3', 'essai-yt-pl', 'essai-yt', 4), ('essai-ch2-1', 'essai-yt-pl', 'essai-yt', 5);
insert into public.videos_versions (video_id, langue, titre) values ('essai-ch3', 'fr', 'Ch.3 — Cisaillement simple'), ('essai-ch2-1', 'fr', 'Ch.2 · Partie 1 — Traction');
do $$
declare
  flux text := '<?xml version="1.0" encoding="UTF-8"?><feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns:media="http://search.yahoo.com/mrss/" xmlns="http://www.w3.org/2005/Atom">'
    || '<entry><yt:videoId>CCCCCCCCCC3</yt:videoId><title>Ch3 Cisaillement simple</title><published>2026-12-19T22:00:00+00:00</published></entry>'
    || '<entry><yt:videoId>DDDDDDDDDD4</yt:videoId><title>Ch2 Partie1 Contraintes et deformations</title><published>2026-12-19T22:01:00+00:00</published></entry>'
    || '<entry><yt:videoId>EEEEEEEEEE5</yt:videoId><title>What Is Mechanical Power ?</title><published>2026-12-19T22:02:00+00:00</published></entry>'
    || '<entry><yt:videoId>FFFFFFFFFF6</yt:videoId><title>Ch1 Partie2 Cohesion et sollicitations</title><published>2026-12-19T22:03:00+00:00</published></entry>'
    || '</feed>';
  n integer;
begin
  n := public.importer_flux_youtube('essai-yt-pl', flux, false);
  if (select youtube from public.videos_versions where video_id = 'essai-ch3') <> 'CCCCCCCCCC3' then raise exception 'ÉCHEC : chapitre sans partie non relié'; end if;
  raise notice 'OK  « Ch3 Cisaillement simple » relié à la leçon prévue Ch.3 (sans partie)';
  if (select youtube from public.videos_versions where video_id = 'essai-ch2-1') <> 'DDDDDDDDDD4' or (select youtube from public.videos_versions where video_id = 'essai-ch1-2') <> 'FFFFFFFFFF6' then raise exception 'ÉCHEC : Ch2 P1 / Ch1 P2'; end if;
  raise notice 'OK  vidéos de la chaîne reliées aux bonnes leçons prévues';
  if exists (select 1 from public.videos where id in ('yt-EEEEEEEEEE5')) or n <> 3 then raise exception 'ÉCHEC : vidéo de la chaîne sans leçon prévue ajoutée (%)', n; end if;
  raise notice 'OK  vidéo de la chaîne sans leçon prévue (ex. Short) ignorée';
  if public.reperes_lecon('Ch.10 · Partie 02 — x') <> array['10', '2'] or public.reperes_lecon('Introduction') is not null then raise exception 'ÉCHEC : repères'; end if;
  raise notice 'OK  repères chapitre / partie (Ch.10 · Partie 02 → 10 / 2)';
end $$;
