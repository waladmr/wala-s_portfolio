\set ON_ERROR_STOP 1
reset role; reset request.jwt.claim.sub; reset request.jwt.claims;
\ir ../56-publication-programmee.sql
do $$ declare c text; n integer; v record; a record; begin
  select id into c from public.categories order by ordre limit 1;
  insert into public.playlists (id, titre, categorie_id, publie, publier_le) values ('prog-f', 'Cours programmé', c, false, now() - interval '1 minute');
  insert into public.videos (id, playlist_id, categorie_id, ordre, publie, publier_le) values ('prog-1', 'prog-f', c, 1, false, now() - interval '1 minute'), ('prog-2', 'prog-f', c, 2, false, now() + interval '1 day'), ('prog-3', 'prog-f', c, 3, false, null), ('prog-4', 'prog-f', c, 4, true, now() + interval '1 day');
  insert into public.videos_versions (video_id, langue, titre, youtube) values ('prog-1', 'fr', 'Un', 'PROGRAMVID1'), ('prog-2', 'fr', 'Ch.7 · Partie 1 — Deux', null), ('prog-3', 'fr', 'Trois', null), ('prog-4', 'fr', 'Quatre', 'PROGRAMVID4');
  insert into public.reels (id, titre, youtube, ordre, publie, publier_le, date_publication) values ('prog-r', 'Reel', 'PROGRAMREE1', 9100, false, now() - interval '1 minute', '2020-01-01');
  insert into public.documents (id, titre, publie, publier_le) values ('prog-d', 'Fiche', false, now() - interval '1 minute');
  insert into public.notes (id, titre, publie, publier_le) values ('prog-n', 'Note', false, now() - interval '1 minute');
  insert into public.annonces_programmees (titre, texte, lien, epingle_jours, envoyer_le) values ('Annonce prévue', 'Bonjour', '#accueil', 3, now() - interval '1 minute'), ('Annonce future', null, null, 0, now() + interval '1 day');
  if (select publier_le from public.videos where id = 'prog-4') is not null or (select publie_le from public.videos where id = 'prog-4') is null then raise exception 'ÉCHEC : contenu déjà en ligne'; end if;
  raise notice 'OK  un contenu en ligne n''a plus de date prévue';
  n := public.publier_programmes();
  if n <> 6 then raise exception 'ÉCHEC : % sorties au lieu de 6', n; end if;
  for v in select id, publie, publier_le, publie_le from public.videos where id in ('prog-1', 'prog-2', 'prog-3') loop
    if v.publie <> (v.id = 'prog-1') or (v.id = 'prog-1' and (v.publier_le is not null or v.publie_le is null)) or (v.id = 'prog-2' and v.publier_le is null) then raise exception 'ÉCHEC : vidéo %', v; end if;
  end loop;
  if not (select publie from public.playlists where id = 'prog-f') or not (select publie from public.documents where id = 'prog-d') or not (select publie from public.notes where id = 'prog-n') then raise exception 'ÉCHEC : formation, fiche ou note'; end if;
  raise notice 'OK  les contenus arrivés à leur date sortent, les autres et les brouillons attendent';
  if (select date_publication from public.reels where id = 'prog-r' and publie) <> (now() at time zone 'Africa/Tunis' - interval '1 minute')::date then raise exception 'ÉCHEC : date du reel'; end if;
  raise notice 'OK  le reel prend la date de sa sortie';
  select * into a from public.annonces order by id desc limit 1;
  if a.titre <> 'Annonce prévue' or a.genre <> 'annonce' or a.epinglee_jusqua < now() + interval '2 days' or (select count(*) from public.annonces_programmees) <> 1 then raise exception 'ÉCHEC : annonce %', a; end if;
  raise notice 'OK  l''annonce prévue part une fois, la future reste';
  if public.publier_programmes() <> 0 then raise exception 'ÉCHEC : deuxième sortie'; end if;
  raise notice 'OK  rien ne sort deux fois';
  update public.videos set publie = false where id = 'prog-1';
  if public.publier_programmes() <> 0 or (select publie from public.videos where id = 'prog-1') then raise exception 'ÉCHEC : vidéo retirée remise en ligne'; end if;
  raise notice 'OK  un contenu retiré du site n''y revient pas seul';
  perform public.importer_flux_youtube('prog-f', '<feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns:media="http://search.yahoo.com/mrss/" xmlns="http://www.w3.org/2005/Atom"><entry><yt:videoId>PROGRAMVID2</yt:videoId><title>Ch7 Partie1 Deux</title><published>2026-12-19T21:20:41+00:00</published></entry></feed>');
  if (select youtube from public.videos_versions where video_id = 'prog-2' and langue = 'fr') is distinct from 'PROGRAMVID2' or (select publie from public.videos where id = 'prog-2') then raise exception 'ÉCHEC : synchronisation et date prévue'; end if;
  raise notice 'OK  la synchronisation YouTube respecte la date prévue';
end $$;

insert into public.progression_videos (user_id, video_id) select '44444444-4444-4444-4444-444444444444', id from public.videos where id in ('prog-4') on conflict do nothing;
set role anon;
do $$ begin
  begin if exists (select 1 from public.videos where id = 'prog-2') then raise exception 'ÉCHEC : vidéo programmée visible'; end if; exception when insufficient_privilege then null; end;
  begin perform 1 from public.annonces_programmees; raise exception 'ÉCHEC : annonces prévues lisibles'; exception when insufficient_privilege then null; end;
  begin perform public.bilan_mois(current_date); raise exception 'ÉCHEC : bilan visiteur'; exception when insufficient_privilege then null; end;
  raise notice 'OK  visiteur : ne voit ni les sorties prévues ni le bilan';
end $$;
reset role; set role authenticated; set request.jwt.claim.sub = '44444444-4444-4444-4444-444444444444';
do $$ begin
  if exists (select 1 from public.videos where id = 'prog-2') or exists (select 1 from public.annonces_programmees) then raise exception 'ÉCHEC : sorties prévues lues par un étudiant'; end if;
  begin insert into public.annonces_programmees (titre, envoyer_le) values ('Intrus', now()); raise exception 'ÉCHEC : annonce prévue par un étudiant'; exception when insufficient_privilege then null; end;
  begin perform public.publier_programmes(); raise exception 'ÉCHEC : sortie lancée par un étudiant'; exception when insufficient_privilege then null; end;
  begin perform public.bilan_mois(current_date); raise exception 'ÉCHEC : bilan étudiant'; exception when insufficient_privilege then null; end;
  begin perform public.bilan_mois_chiffres(current_date, current_date); raise exception 'ÉCHEC : chiffres étudiant'; exception when insufficient_privilege then null; end;
  raise notice 'OK  étudiant : ne voit, n''ajoute et ne lance rien';
end $$;
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222'; set request.jwt.claims = '{"aal":"aal2"}';
do $$ declare b json; begin
  insert into public.annonces_programmees (titre, envoyer_le) values ('Par le fondateur', now() + interval '2 days');
  update public.annonces_programmees set titre = 'Corrigée' where titre = 'Par le fondateur';
  delete from public.annonces_programmees where titre = 'Corrigée';
  raise notice 'OK  fondateur : ajoute, corrige et supprime une annonce prévue';
  b := public.bilan_mois(public.aujourdhui_tunis());
  if (b -> 'mois' ->> 'lecons')::int < 1 or (b -> 'mois' ->> 'inscrits')::int < 1 or (b -> 'mois' ->> 'comptes')::int < (b -> 'mois' ->> 'inscrits')::int or (b -> 'mois' ->> 'actifs')::int < 1 then raise exception 'ÉCHEC : chiffres %', b -> 'mois'; end if;
  if json_array_length(b -> 'videos') < 1 or json_array_length(b -> 'formations') < 1 or not (b ->> 'en_cours')::boolean or json_array_length(b -> 'inscriptions_jour') <> extract(day from public.aujourdhui_tunis()) then raise exception 'ÉCHEC : détail %', b; end if;
  if (select sum((x ->> 'n')::int) from json_array_elements(b -> 'inscriptions_jour') x) <> (b -> 'mois' ->> 'inscrits')::int then raise exception 'ÉCHEC : total des inscriptions'; end if;
  raise notice 'OK  bilan du mois : chiffres et détail cohérents';
  b := public.bilan_mois((public.aujourdhui_tunis() - interval '3 years')::date);
  if (b -> 'mois' ->> 'lecons')::int <> 0 or (b ->> 'en_cours')::boolean then raise exception 'ÉCHEC : ancien mois %', b -> 'mois'; end if;
  begin perform public.bilan_mois((public.aujourdhui_tunis() + interval '2 months')::date); raise exception 'ÉCHEC : mois à venir'; exception when invalid_parameter_value then null; end;
  raise notice 'OK  mois ancien vide, mois à venir refusé';
end $$;
reset role; reset request.jwt.claim.sub; reset request.jwt.claims;
\ir ../56-publication-programmee-annulation.sql
\ir ../56-publication-programmee.sql
do $$ begin raise notice 'OK  annulation puis nouvelle installation sans erreur'; end $$;
