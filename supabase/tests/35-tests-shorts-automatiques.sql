\set ON_ERROR_STOP 1
reset role; reset request.jwt.claim.sub; reset request.jwt.claims;
create schema if not exists extensions;
create table public.essai_flux (cle text primary key, corps text);
create function extensions.http_get(u text) returns table (status integer, content text) language sql as $$
  select coalesce((select 200 from public.essai_flux f where u like '%playlist_id=' || f.cle || '%'), 404), (select f.corps from public.essai_flux f where u like '%playlist_id=' || f.cle || '%')
$$;
create function public.essai_entree(v text, t text, d text) returns text language sql as $$
  select '<entry><yt:videoId>' || v || '</yt:videoId><title>' || t || '</title><published>' || d || '</published><media:group><media:description>Texte &amp; suite</media:description></media:group></entry>'
$$;
create function public.essai_doc(e text) returns text language sql as $$
  select '<?xml version="1.0" encoding="UTF-8"?><feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns:media="http://search.yahoo.com/mrss/" xmlns="http://www.w3.org/2005/Atom">' || e || '</feed>'
$$;
insert into public.videos (id, playlist_id, categorie_id, ordre) values ('essai-ch8', 'essai-yt-pl', 'essai-yt', 80);
insert into public.videos_versions (video_id, langue, titre) values ('essai-ch8', 'fr', 'Ch.8 — Flambement');
insert into public.reels (id, titre, youtube, ordre) values ('essai-deja', 'Déjà là', 'DEJADEJADE0', 900);
insert into public.essai_flux values
  ('UUSH', public.essai_doc(public.essai_entree('SHORTSHORT2', 'Ch8 What Is Tension ?', '2026-12-25T23:30:00+00:00') || public.essai_entree('SHORTSHORT1', 'What Is Compression ?', '2026-12-25T08:02:20+00:00') || public.essai_entree('DEJADEJADE0', 'Déjà là', '2026-12-20T08:02:20+00:00'))),
  ('UULF', public.essai_doc(public.essai_entree('LONGLONGLO1', 'Équation de Bernoulli', '2026-12-25T09:00:00+00:00') || public.essai_entree('LONGLONGLO2', 'Ch8 Flambement', '2026-12-25T10:00:00+00:00')));

do $$
declare n integer; a integer; b integer;
begin
  n := public.synchroniser_youtube();
  if n <> 4 then raise exception 'ÉCHEC : % ajouts au lieu de 4 (%)', n, (select json_agg(c) from public.youtube_chaine c); end if;
  select ordre into a from public.reels where id = 'yt-SHORTSHORT1' and publie and youtube = 'SHORTSHORT1' and description = 'Texte & suite' and date_publication = date '2026-12-25';
  select ordre into b from public.reels where id = 'yt-SHORTSHORT2' and publie and date_publication = date '2026-12-26';
  if a is null or b is null or a <= 900 or b <= a then raise exception 'ÉCHEC : Shorts non ajoutés aux reels dans l''ordre (% %)', a, b; end if;
  raise notice 'OK  un Short de la chaîne arrive dans les reels, le plus récent en premier, à l''heure de Tunis';
  if (select count(*) from public.reels where youtube = 'DEJADEJADE0') <> 1 then raise exception 'ÉCHEC : reel en double'; end if;
  raise notice 'OK  un Short déjà présent n''est pas ajouté deux fois';
  if exists (select 1 from public.videos_versions where youtube like 'SHORT%') then raise exception 'ÉCHEC : Short pris pour une leçon'; end if;
  if (select youtube from public.videos_versions where video_id = 'essai-ch8') <> 'LONGLONGLO2' then raise exception 'ÉCHEC : leçon prévue non remplie'; end if;
  raise notice 'OK  seule une vidéo longue remplit une leçon prévue, jamais un Short';
  if not exists (select 1 from public.videos where id = 'yt-LONGLONGLO1' and playlist_id is null and publie and categorie_id = public.theme_video('Bernoulli')) then raise exception 'ÉCHEC : vidéo hors playlist'; end if;
  raise notice 'OK  une vidéo sans playlist est publiée seule, avec son thème';
  if public.synchroniser_youtube() <> 0 then raise exception 'ÉCHEC : doublons au 2e passage'; end if;
  raise notice 'OK  2e passage : aucun doublon';
  delete from public.reels where id = 'yt-SHORTSHORT1';
  if public.synchroniser_youtube() <> 0 or exists (select 1 from public.reels where youtube = 'SHORTSHORT1') then raise exception 'ÉCHEC : reel supprimé revenu'; end if;
  raise notice 'OK  un reel supprimé par l''admin ne revient pas';
  insert into public.essai_flux select youtube_liste, public.essai_doc(public.essai_entree('LONGLONGLO1', 'Équation de Bernoulli', '2026-12-25T09:00:00+00:00')) from public.playlists where id = 'essai-yt-pl';
  perform public.synchroniser_youtube();
  if (select playlist_id from public.videos where id = 'yt-LONGLONGLO1') is distinct from 'essai-yt-pl' or (select count(*) from public.videos_versions where youtube = 'LONGLONGLO1') <> 1 then raise exception 'ÉCHEC : vidéo non rangée dans sa formation'; end if;
  raise notice 'OK  ajoutée plus tard à une playlist, la vidéo passe dans la formation sans doublon';
  delete from public.essai_flux where cle = 'UUSH';
  perform public.synchroniser_youtube();
  if (select statut from public.youtube_chaine where genre = 'shorts') <> 'erreur 404' or (select statut from public.youtube_chaine where genre = 'videos') <> 'ok' then raise exception 'ÉCHEC : état de la chaîne'; end if;
  raise notice 'OK  une panne sur les Shorts est notée et ne bloque pas le reste';
end $$;

set role authenticated; set request.jwt.claim.sub = '44444444-4444-4444-4444-444444444444';
do $$ begin
  begin perform public.importer_chaine_youtube('<feed/>', 'shorts'); raise exception 'ÉCHEC : import par un étudiant';
  exception when insufficient_privilege then null; end;
  begin perform 1 from public.youtube_importes; raise exception 'ÉCHEC : liste lisible';
  exception when insufficient_privilege then null; end;
  if exists (select 1 from public.youtube_chaine) then raise exception 'ÉCHEC : état lisible par un étudiant'; end if;
  raise notice 'OK  étudiant : ne peut ni importer ni lire l''état de la chaîne';
end $$;
reset role; reset request.jwt.claim.sub;
drop function extensions.http_get(text); drop function public.essai_entree(text, text, text); drop function public.essai_doc(text); drop table public.essai_flux;
