\set ON_ERROR_STOP 1
reset role; reset request.jwt.claim.sub; reset request.jwt.claims;
do $$ begin
  if public.theme_video('Résolution de l’équation des ondes') <> 'autres' or public.theme_video('Équation de Bernoulli') <> 'fluides' or public.theme_video('Flexion simple') <> 'rdm' or public.theme_video('Esquisse SOLIDWORKS') <> 'cao' then raise exception 'ÉCHEC : thèmes %', public.theme_video('Résolution de l’équation des ondes'); end if;
  raise notice 'OK  un titre non reconnu va dans « Autres vidéos », plus dans la RDM';
end $$;
do $$ declare a public.annonces; n integer; begin
  perform public.annoncer_nouveautes();
  if public.annoncer_nouveautes() <> 0 then raise exception 'ÉCHEC : nouveauté annoncée deux fois'; end if;
  raise notice 'OK  rien de nouveau : aucune notification';
  insert into public.reels (id, titre, youtube, ordre) values ('essai-n1', 'Reel un', 'NOUVEAUREE1', 9001);
  if public.annoncer_nouveautes() <> 1 then raise exception 'ÉCHEC : reel non annoncé'; end if;
  select * into a from public.annonces order by id desc limit 1;
  if a.genre <> 'nouveaute' or a.titre <> 'Nouveau Reel : Reel un' or a.lien <> '#reel-essai-n1' or a.texte is null then raise exception 'ÉCHEC : annonce du reel %', a; end if;
  raise notice 'OK  un Reel : une notification avec son titre et son lien';
  insert into public.reels (id, titre, youtube, ordre) values ('essai-n2', 'Reel deux', 'NOUVEAUREE2', 9002), ('essai-n3', 'Reel trois', 'NOUVEAUREE3', 9003);
  insert into public.videos (id, playlist_id, categorie_id, ordre, publie) values ('yt--_Essai-N4', null, 'autres', 1, true), ('essai-n5', null, 'autres', 2, true), ('essai-n6', null, 'autres', 3, false);
  insert into public.videos_versions (video_id, langue, titre, youtube) values ('yt--_Essai-N4', 'fr', 'Vidéo quatre', 'NOUVEAUVID4'), ('essai-n5', 'fr', 'Leçon prévue sans vidéo', null), ('essai-n6', 'fr', 'Vidéo cachée', 'NOUVEAUVID6');
  n := public.annoncer_nouveautes();
  select * into a from public.annonces order by id desc limit 1;
  if n <> 3 or a.titre <> '1 nouvelle vidéo et 2 nouveaux Reels' or a.texte <> 'Vidéo quatre · Reel deux · Reel trois' or a.lien <> '#videos' then raise exception 'ÉCHEC : groupe % %', n, a; end if;
  raise notice 'OK  plusieurs nouveautés : une seule notification, sans les leçons vides ou cachées';
  update public.videos set publie = true where id = 'essai-n6';
  perform public.annoncer_nouveautes();
  select * into a from public.annonces order by id desc limit 1;
  if a.lien <> '#video-essai-n6' then raise exception 'ÉCHEC : vidéo publiée plus tard %', a; end if;
  raise notice 'OK  une vidéo publiée plus tard est annoncée à ce moment';
end $$;

insert into public.notif_appareils (user_id) values ('22222222-2222-2222-2222-222222222222'), ('44444444-4444-4444-4444-444444444444') on conflict do nothing;
do $$ declare b text; ka uuid; ke uuid; begin
  b := public.bilan_semaine();
  if b !~ 'Nouveaux comptes : \d+' or b !~ 'Leçons terminées : \d+' or b !~ 'Questions sans réponse : \d+' then raise exception 'ÉCHEC : bilan %', b; end if;
  raise notice 'OK  bilan de la semaine rempli';
  select cle into ka from public.notif_appareils where user_id = '22222222-2222-2222-2222-222222222222' limit 1;
  select cle into ke from public.notif_appareils where user_id = '44444444-4444-4444-4444-444444444444' limit 1;
  if public.notifications_appareil(ka) -> 'annonces' -> 0 ->> 'titre' <> 'Bilan de la semaine' then raise exception 'ÉCHEC : bilan absent du téléphone du fondateur'; end if;
  if public.notifications_appareil(ke) -> 'annonces' -> 0 ->> 'titre' is null or (public.notifications_appareil(ke) -> 'annonces')::text like '%Bilan%' then raise exception 'ÉCHEC : bilan sur le téléphone d''un étudiant'; end if;
  if json_array_length(public.notifications_appareil(ke) -> 'videos') <> 0 then raise exception 'ÉCHEC : alerte vidéo en double'; end if;
  raise notice 'OK  téléphone : bilan pour le fondateur seulement, plus d''alerte en double par vidéo';
end $$;
set role authenticated; set request.jwt.claim.sub = '44444444-4444-4444-4444-444444444444';
do $$ begin
  if exists (select 1 from public.annonces where genre = 'bilan') or not exists (select 1 from public.annonces where genre = 'nouveaute') then raise exception 'ÉCHEC : lecture étudiant'; end if;
  begin perform public.bilan_semaine(); raise exception 'ÉCHEC : bilan lancé par un étudiant'; exception when insufficient_privilege then null; end;
  begin perform public.annoncer_nouveautes(); raise exception 'ÉCHEC : annonce par un étudiant'; exception when insufficient_privilege then null; end;
  begin perform 1 from public.sauvegarde_jetons; raise exception 'ÉCHEC : jetons lisibles'; exception when insufficient_privilege then null; end;
  raise notice 'OK  étudiant : voit les nouveautés, pas le bilan, et ne lance rien';
end $$;
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222'; set request.jwt.claims = '{"aal":"aal2"}';
do $$ begin
  if not exists (select 1 from public.annonces where genre = 'bilan') then raise exception 'ÉCHEC : fondateur sans bilan'; end if;
  raise notice 'OK  fondateur : voit le bilan';
end $$;
reset role; reset request.jwt.claim.sub; reset request.jwt.claims;

insert into storage.objects (bucket_id, name) values ('fiches', 'essai/sauvegarde.pdf'), ('chat-pieces', 'essai/prive.jpg');
insert into public.sauvegarde_jetons values (encode(sha256(convert_to(repeat('a', 64), 'UTF8')), 'hex'), now() + interval '5 minutes'), (encode(sha256(convert_to(repeat('b', 64), 'UTF8')), 'hex'), now() - interval '1 minute');
set role anon;
do $$ begin
  if exists (select 1 from storage.objects where bucket_id = 'fiches') then raise exception 'ÉCHEC : fiches lisibles sans jeton'; end if;
  perform set_config('request.headers', '{"x-sauvegarde":"' || repeat('c', 64) || '"}', true);
  if exists (select 1 from storage.objects where bucket_id = 'fiches') then raise exception 'ÉCHEC : faux jeton'; end if;
  perform set_config('request.headers', '{"x-sauvegarde":"' || repeat('b', 64) || '"}', true);
  if exists (select 1 from storage.objects where bucket_id = 'fiches') then raise exception 'ÉCHEC : jeton expiré'; end if;
  raise notice 'OK  fichiers : illisibles sans jeton, avec un faux jeton ou un jeton expiré';
  perform set_config('request.headers', '{"x-sauvegarde":"' || repeat('a', 64) || '"}', true);
  if not exists (select 1 from storage.objects where name = 'essai/sauvegarde.pdf') then raise exception 'ÉCHEC : sauvegarde impossible'; end if;
  if exists (select 1 from storage.objects where name = 'essai/prive.jpg') then raise exception 'ÉCHEC : fichiers privés de la messagerie lisibles'; end if;
  raise notice 'OK  fichiers : la sauvegarde lit fiches et photos, jamais la messagerie';
end $$;
reset role;
delete from public.sauvegarde_jetons;
