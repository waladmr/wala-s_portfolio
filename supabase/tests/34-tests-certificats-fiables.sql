\set ON_ERROR_STOP 1
reset role; reset request.jwt.claim.sub; reset request.jwt.claims;
insert into auth.users (id, email, raw_user_meta_data) values ('c5c5c5c5-4545-4000-8000-000000000045', 'fiable@test', '{"nom":"Fiable"}');
do $$ begin
  if public.duree_secondes('5:15') <> 315 or public.duree_secondes('1:02:03') <> 3723 or public.duree_secondes(null) is distinct from 0 or public.duree_secondes('bientôt') <> 0 then raise exception 'ÉCHEC : durées'; end if;
  raise notice 'OK  durées : m:ss et h:mm:ss lues, valeur inconnue comptée zéro';
end $$;

set role authenticated; set request.jwt.claim.sub = 'c5c5c5c5-4545-4000-8000-000000000045';
update public.profils set public = true where id = auth.uid();
insert into public.donnees_etudiant (user_id, cle, valeur, modifie_le) values ('c5c5c5c5-4545-4000-8000-000000000045', 'ya-certs', '["initiation-rdm"]', 1);
do $$ declare p json; n integer; begin
  p := public.profil_public(auth.uid());
  if p is null or json_array_length(p -> 'certificats') <> 0 then raise exception 'ÉCHEC : faux certificat sur le profil public %', p; end if;
  raise notice 'OK  profil public : un certificat inventé n''est pas affiché';
  insert into public.progression_videos (user_id, video_id, terminee_le) select auth.uid(), v.id, now() - interval '30 days' from public.videos v where v.playlist_id = 'initiation-rdm';
  if exists (select 1 from public.progression_videos where user_id = auth.uid() and terminee_le < now() - interval '1 minute') then raise exception 'ÉCHEC : date de vidéo choisie par l''étudiant'; end if;
  update public.progression_videos set terminee_le = now() - interval '30 days' where user_id = auth.uid();
  if exists (select 1 from public.progression_videos where user_id = auth.uid() and terminee_le < now() - interval '1 minute') then raise exception 'ÉCHEC : date de vidéo modifiée'; end if;
  raise notice 'OK  la date de fin d''une vidéo vient du serveur';
  insert into public.tentatives_quiz (user_id, note_id, score, total, cree_le)
  select auth.uid(), q.note_id, 999, 999, now() - interval '30 days' from public.quiz_questions q group by q.note_id;
  if exists (select 1 from public.tentatives_quiz t where t.user_id = auth.uid() and (t.cree_le < now() - interval '1 minute' or t.total <> (select count(*) from public.quiz_questions q where q.note_id = t.note_id))) then raise exception 'ÉCHEC : quiz non contrôlé'; end if;
  raise notice 'OK  quiz : total et date fixés par le serveur';
  begin perform public.delivrer_certificat('initiation-rdm'); raise exception 'ÉCHEC : certificat instantané';
  exception when sqlstate 'YA001' then raise notice 'OK  certificat refusé quand la formation est finie plus vite que la durée des vidéos'; end;
  begin perform public.bloque_entre('c5c5c5c5-4545-4000-8000-000000000045', '44444444-4444-4444-4444-444444444444'); raise exception 'ÉCHEC : blocages lisibles';
  exception when insufficient_privilege then raise notice 'OK  un étudiant ne peut pas interroger les blocages'; end;
end $$;
reset role; reset request.jwt.claim.sub;
update public.progression_videos set terminee_le = now() - interval '5 hours' where user_id = 'c5c5c5c5-4545-4000-8000-000000000045';
set role authenticated; set request.jwt.claim.sub = 'c5c5c5c5-4545-4000-8000-000000000045';
do $$ begin
  begin perform public.delivrer_certificat('initiation-rdm');
    if (select u.created_at from auth.users u where u.id = auth.uid()) > now() - interval '1 minute' then raise exception 'ÉCHEC : compte trop récent accepté'; end if;
  exception when sqlstate 'YA001' then raise notice 'OK  certificat refusé à un compte créé à l''instant';
    when insufficient_privilege then raise exception 'ÉCHEC : compte trop récent accepté'; end;
end $$;
reset role; reset request.jwt.claim.sub;
update auth.users set created_at = now() - interval '6 hours' where id = 'c5c5c5c5-4545-4000-8000-000000000045';
set role authenticated; set request.jwt.claim.sub = 'c5c5c5c5-4545-4000-8000-000000000045';
do $$ declare r json; p json; begin
  r := public.delivrer_certificat('initiation-rdm');
  if r ->> 'id' !~ '^YA-' then raise exception 'ÉCHEC : certificat honnête refusé %', r; end if;
  p := public.profil_public(auth.uid());
  if json_array_length(p -> 'certificats') <> 1 then raise exception 'ÉCHEC : vrai certificat absent du profil %', p; end if;
  raise notice 'OK  étudiant honnête : certificat délivré et affiché sur le profil';
end $$;
reset role; reset request.jwt.claim.sub;

set role authenticated; set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222'; set request.jwt.claims = '{"aal":"aal2"}';
update public.certificats set revoque = true, motif = 'Essai' where user_id = 'c5c5c5c5-4545-4000-8000-000000000045';
reset role; reset request.jwt.claim.sub; reset request.jwt.claims;
do $$ begin
  if json_array_length(public.profil_public('c5c5c5c5-4545-4000-8000-000000000045') -> 'certificats') <> 0 then raise exception 'ÉCHEC : certificat révoqué encore affiché'; end if;
  raise notice 'OK  certificat révoqué retiré du profil public';
end $$;
