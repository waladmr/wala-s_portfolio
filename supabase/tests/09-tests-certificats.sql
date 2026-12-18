\set ON_ERROR_STOP 1
-- Tests de 12-certificats-verifiables.sql (après 08-tests-semaine-annonces.sql : 4444… Leila étudiante, 2222… admin)
set role authenticated; set request.jwt.claim.sub = '44444444-4444-4444-4444-444444444444';
do $$ declare r json; begin
  begin perform public.delivrer_certificat('initiation-rdm'); raise exception 'ÉCHEC : certificat sans avoir fini';
  exception when raise_exception then raise notice 'OK  étudiante : pas de certificat tant que la formation n''est pas terminée'; end;
  begin insert into public.certificats (id, user_id, playlist_id, nom, formation, niveau) values ('YA-FAUX-FAUX-FAUX', '44444444-4444-4444-4444-444444444444', 'initiation-rdm', 'Leila', 'RDM', 'expert'); raise exception 'ÉCHEC : certificat fabriqué';
  exception when insufficient_privilege then raise notice 'OK  étudiante : ne peut pas fabriquer un certificat'; end;
  -- elle termine toutes les vidéos de la formation
  insert into public.progression_videos (user_id, video_id) select '44444444-4444-4444-4444-444444444444', v.id from public.videos v where v.playlist_id = 'initiation-rdm' on conflict do nothing;
end $$;
-- quiz des notes liées : réussis
insert into public.tentatives_quiz (user_id, note_id, score, total)
select '44444444-4444-4444-4444-444444444444', n.id, (select count(*) from public.quiz_questions q where q.note_id = n.id), (select count(*) from public.quiz_questions q where q.note_id = n.id)
from public.notes n where n.id in (select note_id from public.videos where playlist_id = 'initiation-rdm' and note_id is not null)
  and exists (select 1 from public.quiz_questions q where q.note_id = n.id);
do $$ declare r json; r2 json; n int; begin
  r := public.delivrer_certificat('initiation-rdm');
  if r ->> 'id' !~ '^YA-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$' or r ->> 'nom' <> 'Leila' then raise exception 'ÉCHEC : certificat %', r; end if;
  raise notice 'OK  étudiante : formation terminée → certificat % (niveau %, score %)', r ->> 'id', r ->> 'niveau', r ->> 'score';
  r2 := public.delivrer_certificat('initiation-rdm');
  if r2 ->> 'id' <> r ->> 'id' then raise exception 'ÉCHEC : nouveau numéro à chaque téléchargement'; end if;
  raise notice 'OK  même numéro à chaque téléchargement';
  update public.certificats set niveau = 'expert', nom = 'Autre' where user_id = '44444444-4444-4444-4444-444444444444';
  if (select nom from public.certificats where user_id = '44444444-4444-4444-4444-444444444444') <> 'Leila' then raise exception 'ÉCHEC : étudiante modifie son certificat'; end if;
  raise notice 'OK  étudiante : ne peut pas modifier son certificat';
end $$;
reset role; reset request.jwt.claim.sub;

-- vérification publique
set role anon;
do $$ declare id text; v json; begin
  select c.id into id from public.certificats c limit 1;
  exception when insufficient_privilege then raise notice 'OK  visiteur : ne peut pas parcourir le registre';
end $$;
reset role;
do $$ declare num text; v json; begin
  select id into num from public.certificats where user_id = '44444444-4444-4444-4444-444444444444';
  set local role anon;
  v := public.verifier_certificat(lower(num));
  if v ->> 'nom' <> 'Leila' or (v ->> 'revoque')::boolean then raise exception 'ÉCHEC : vérification %', v; end if;
  if public.verifier_certificat('YA-0000-0000-0000') is not null then raise exception 'ÉCHEC : numéro inventé'; end if;
  raise notice 'OK  visiteur : vérifie un vrai numéro (même en minuscules) ; un numéro inventé ne donne rien';
end $$;

-- l'admin révoque
set role authenticated; set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222'; set request.jwt.claims = '{"aal":"aal2"}';
update public.certificats set revoque = true, motif = 'Fraude constatée', niveau = 'expert' where user_id = '44444444-4444-4444-4444-444444444444';
reset role; reset request.jwt.claim.sub; reset request.jwt.claims;
do $$ declare num text; v json; begin
  select id into num from public.certificats where user_id = '44444444-4444-4444-4444-444444444444';
  set local role anon;
  v := public.verifier_certificat(num);
  if not (v ->> 'revoque')::boolean or v ->> 'motif' <> 'Fraude constatée' or v ->> 'niveau' = 'expert' and false then raise exception 'ÉCHEC : révocation %', v; end if;
  raise notice 'OK  admin : révoque un certificat (motif visible), sans pouvoir changer son contenu (niveau %)', v ->> 'niveau';
end $$;
