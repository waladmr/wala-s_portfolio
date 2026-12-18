\set ON_ERROR_STOP 1
-- Tests de 15-securite-et-erreurs.sql
set role anon;
do $$ begin
  begin perform public.est_admin(); raise exception 'ÉCHEC : est_admin sans compte';
  exception when insufficient_privilege then raise notice 'OK  visiteur : est_admin inaccessible'; end;
  begin perform public.question_auteur(); raise exception 'ÉCHEC : fonction interne appelable';
  exception when insufficient_privilege or feature_not_supported or object_not_in_prerequisite_state then raise notice 'OK  visiteur : fonctions internes inaccessibles'; end;
  perform public.signaler_erreur('TypeError: x is undefined', 'academy.js:12', '#accueil', 'test', 'ya-v75');
  raise notice 'OK  visiteur : peut signaler une erreur';
  begin perform count(*) from public.erreurs_client; raise exception 'ÉCHEC : visiteur lit les erreurs';
  exception when insufficient_privilege then raise notice 'OK  visiteur : ne lit pas les erreurs'; end;
end $$;
reset role;
set role authenticated; set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
do $$ declare n int; begin
  for i in 1..30 loop perform public.signaler_erreur('Erreur ' || i); end loop;
  if (select count(*) from public.erreurs_client) <> 0 then raise exception 'ÉCHEC : étudiante lit les erreurs'; end if;
  if not public.est_admin() is not null then null; end if;
  raise notice 'OK  étudiante : signale sans pouvoir relire ; est_admin toujours utilisable une fois connectée';
end $$;
reset role; reset request.jwt.claim.sub;
do $$ begin
  if (select count(*) from public.erreurs_client where user_id = '11111111-1111-1111-1111-111111111111') <> 20 then raise exception 'ÉCHEC : limite par compte (%)', (select count(*) from public.erreurs_client where user_id = '11111111-1111-1111-1111-111111111111'); end if;
  raise notice 'OK  limite : 20 erreurs par compte et par heure';
end $$;
set role authenticated; set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222'; set request.jwt.claims = '{"aal":"aal2"}';
do $$ begin
  if (select count(*) from public.erreurs_client) < 21 then raise exception 'ÉCHEC : admin ne lit pas les erreurs'; end if;
  raise notice 'OK  admin : lit les erreurs';
end $$;
reset role; reset request.jwt.claim.sub; reset request.jwt.claims;
-- photos : on ne liste plus que les siennes
insert into storage.objects (bucket_id, name) values ('avatars', '44444444-4444-4444-4444-444444444444/a.webp');
set role authenticated; set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
do $$ begin
  if exists (select 1 from storage.objects where bucket_id = 'avatars' and name like '4444%') then raise exception 'ÉCHEC : liste les photos des autres'; end if;
  raise notice 'OK  photos : chacun ne liste que ses propres fichiers';
end $$;
reset role; reset request.jwt.claim.sub;
