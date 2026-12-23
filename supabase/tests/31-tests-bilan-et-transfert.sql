\set ON_ERROR_STOP 1
begin;
create function public.zz_echoue(q text, attendu text) returns boolean language plpgsql as $$
begin execute q; return false; exception when others then return sqlstate = attendu or position(attendu in sqlerrm) > 0; end $$;
grant execute on function public.zz_echoue(text, text) to authenticated;
insert into auth.users (id, email, raw_user_meta_data) values ('61616161-0000-4000-8000-000000000061', 'p61@test.local', '{"nom":"Prof"}'), ('62626262-0000-4000-8000-000000000062', 'e62@test.local', '{"nom":"Eleve"}'),
  ('63636363-0000-4000-8000-000000000063', 'e63@test.local', '{"nom":"Autre"}'), ('64646464-0000-4000-8000-000000000064', 'e64@test.local', '{"nom":"Manquant"}'), ('65656565-0000-4000-8000-000000000065', 'x65@test.local', '{"nom":"Etranger"}');
insert into public.conversations (id, type, titre, cree_par) values ('66666666-0000-4000-8000-000000000066', 'groupe', 'Cours RDM', '61616161-0000-4000-8000-000000000061'), ('67676767-0000-4000-8000-000000000067', 'groupe', 'Autre groupe', '62626262-0000-4000-8000-000000000062');
insert into public.conversation_membres (conversation_id, user_id, role) values ('66666666-0000-4000-8000-000000000066', '61616161-0000-4000-8000-000000000061', 'proprietaire'), ('66666666-0000-4000-8000-000000000066', '62626262-0000-4000-8000-000000000062', 'membre'), ('66666666-0000-4000-8000-000000000066', '63636363-0000-4000-8000-000000000063', 'membre'), ('66666666-0000-4000-8000-000000000066', '64646464-0000-4000-8000-000000000064', 'membre'), ('67676767-0000-4000-8000-000000000067', '62626262-0000-4000-8000-000000000062', 'proprietaire');

set local role authenticated; set local request.jwt.claim.sub = '62626262-0000-4000-8000-000000000062';
do $$ declare a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); begin
  perform public.envoyer_message(a, '66666666-0000-4000-8000-000000000066', 'Original', '[]'); perform public.transferer_message(b, '67676767-0000-4000-8000-000000000067', 'Original', '[]');
  if (select transfere from public.messages where id = a) or not (select transfere from public.messages where id = b) then raise exception 'ÉCHEC : transfert'; end if;
  perform public.transferer_message(a, '66666666-0000-4000-8000-000000000066', 'Original', '[]');
  if (select transfere from public.messages where id = a) then raise exception 'ÉCHEC : ancien message marqué'; end if;
  raise notice 'OK  transférer : message marqué, sans toucher aux anciens';
end $$;
set local request.jwt.claim.sub = '65656565-0000-4000-8000-000000000065';
do $$ begin
  if not public.zz_echoue('select public.transferer_message(gen_random_uuid(), ''66666666-0000-4000-8000-000000000066'', ''x'')', 'YA:non_membre') then raise exception 'ÉCHEC : étranger transfère'; end if;
  raise notice 'OK  transférer : seulement vers mes conversations';
end $$;

set local request.jwt.claim.sub = '61616161-0000-4000-8000-000000000061';
do $$ declare r uuid; begin
  r := (public.reunion_entrer('66666666-0000-4000-8000-000000000066', gen_random_uuid()) ->> 'id')::uuid; perform set_config('essai.r', r::text, true);
  perform public.reunion_regler(r, '{"bruit_fort":true}');
  if not (select bruit_fort from public.reunions where id = r) or not (select micro_libre from public.reunions where id = r) then raise exception 'ÉCHEC : bruit'; end if;
  perform public.reunion_regler(r, '{"verrou":false}');
  if not (select bruit_fort from public.reunions where id = r) then raise exception 'ÉCHEC : bruit effacé'; end if;
  raise notice 'OK  bruit : réglage de l''organisateur, gardé avec les autres';
end $$;
set local request.jwt.claim.sub = '63636363-0000-4000-8000-000000000063';
do $$ begin perform public.reunion_entrer('66666666-0000-4000-8000-000000000066', gen_random_uuid()); end $$;
set local request.jwt.claim.sub = '62626262-0000-4000-8000-000000000062';
do $$ declare r uuid := current_setting('essai.r')::uuid; d timestamptz; s uuid := gen_random_uuid(); begin
  perform public.reunion_entrer('66666666-0000-4000-8000-000000000066', s); d := (select premier_le from public.reunion_membres where reunion_id = r and user_id = auth.uid());
  perform public.reunion_sortir(r, s); perform pg_sleep(.02); perform public.reunion_entrer('66666666-0000-4000-8000-000000000066', gen_random_uuid());
  if d is null or (select premier_le from public.reunion_membres where reunion_id = r and user_id = auth.uid()) <> d or (select entre_le from public.reunion_membres where reunion_id = r and user_id = auth.uid()) <= d then raise exception 'ÉCHEC : première entrée'; end if;
  raise notice 'OK  bilan : première arrivée gardée après une sortie';
  if not public.zz_echoue(format('select public.reunion_regler(%L, %L)', r, '{"bruit_fort":false}'), '42501') then raise exception 'ÉCHEC : bruit membre'; end if;
  if not public.zz_echoue(format('select public.reunion_question_garder(%L, %L)', r, '{"i":"q1","o":["a","b"]}'), '42501') or not public.zz_echoue(format('select public.reunion_bilan(%L)', r), '42501')
     or not public.zz_echoue('select * from public.reunion_questions', '42501') then raise exception 'ÉCHEC : droits membre'; end if;
  raise notice 'OK  bilan : invisible pour un simple membre';
end $$;
set local request.jwt.claim.sub = '61616161-0000-4000-8000-000000000061';
do $$ declare r uuid := current_setting('essai.r')::uuid; b jsonb; begin
  perform public.reunion_question_garder(r, jsonb_build_object('i', 'q1', 't', ' La flèche ? ', 'o', '["Vrai","Faux"]'::jsonb, 'b', 0, 'r', jsonb_build_object('62626262-0000-4000-8000-000000000062', 1)));
  perform public.reunion_question_garder(r, jsonb_build_object('i', 'q1', 't', ' La flèche ? ', 'o', '["Vrai","Faux"]'::jsonb, 'b', 0, 'r', jsonb_build_object('62626262-0000-4000-8000-000000000062', 0, '63636363-0000-4000-8000-000000000063', 1, '65656565-0000-4000-8000-000000000065', 0, 'faux', 1)));
  b := public.reunion_bilan(r);
  if jsonb_array_length(b -> 'questions') <> 1 or b #>> '{questions,0,t}' <> 'La flèche ?' or b #> '{questions,0,r}' <> '{"62626262-0000-4000-8000-000000000062":0,"63636363-0000-4000-8000-000000000063":1}'::jsonb or b #>> '{questions,0,b}' <> '0' then raise exception 'ÉCHEC : question %', b -> 'questions'; end if;
  raise notice 'OK  question : dernière réponse gardée, inconnus écartés';
  if not public.zz_echoue(format('select public.reunion_question_garder(%L, %L)', r, '{"i":"q2","o":["seule"]}'), 'YA:reunion') or not public.zz_echoue(format('select public.reunion_question_garder(%L, %L)', r, '{"i":"Q-2","o":["a","b"]}'), 'YA:reunion')
     or not public.zz_echoue(format('select public.reunion_question_garder(%L, %L)', r, '{"i":"q2","o":["a",3]}'), 'YA:reunion') or not public.zz_echoue(format('select public.reunion_question_garder(%L, null)', r), 'YA:reunion') then raise exception 'ÉCHEC : question invalide'; end if;
  perform public.reunion_question_garder(r, '{"i":"q3","o":["a","b"],"b":3,"r":{"62626262-0000-4000-8000-000000000062":2,"63636363-0000-4000-8000-000000000063":"1"}}');
  if public.reunion_bilan(r) #> '{questions,1,r}' <> '{}'::jsonb or public.reunion_bilan(r) #>> '{questions,1,b}' is not null then raise exception 'ÉCHEC : valeurs hors limites'; end if;
  raise notice 'OK  question : valeurs impossibles refusées';
  if jsonb_array_length(b -> 'presents') <> 3 or b #>> '{presents,0,nom}' <> 'Prof' or b -> 'absents' <> '["Manquant"]'::jsonb or b ->> 'fin' is not null or b ->> 'groupe' <> 'Cours RDM' then raise exception 'ÉCHEC : présence %', b; end if;
  raise notice 'OK  bilan : présents, organisateur en tête, et absents';
  perform public.reunion_agir(r, 'finir');
  if (select m.contenu::jsonb ->> 'i' from public.messages m where m.conversation_id = '66666666-0000-4000-8000-000000000066' and m.type = 'systeme' and m.contenu::jsonb ->> 'e' = 'fin') <> r::text then raise exception 'ÉCHEC : message de fin'; end if;
  perform public.reunion_question_garder(r, jsonb_build_object('i', 'q1', 't', ' La flèche ? ', 'o', '["Vrai","Faux"]'::jsonb, 'b', 0, 'r', jsonb_build_object('62626262-0000-4000-8000-000000000062', 0, '63636363-0000-4000-8000-000000000063', 0)));
  b := public.reunion_bilan(r);
  if b ->> 'fin' is null or b #>> '{questions,0,r,63636363-0000-4000-8000-000000000063}' <> '0' or exists (select 1 from jsonb_array_elements(b -> 'presents') e where e.value ->> 'sortie' is null) then raise exception 'ÉCHEC : après la fin'; end if;
  raise notice 'OK  bilan : complet après la fin, lié au message du groupe';
end $$;
reset role;
do $$ begin
  update public.reunions set fini_le = clock_timestamp() - interval '11 minutes' where id = current_setting('essai.r')::uuid;
  insert into public.seances (conversation_id, auteur_id, titre, debut, duree) select '66666666-0000-4000-8000-000000000066', '61616161-0000-4000-8000-000000000061', 'Flexion', cree_le - interval '5 minutes', 60 from public.reunions where id = current_setting('essai.r')::uuid;
end $$;
set local role authenticated; set local request.jwt.claim.sub = '61616161-0000-4000-8000-000000000061';
do $$ begin
  if not public.zz_echoue(format('select public.reunion_question_garder(%L, %L)', current_setting('essai.r'), '{"i":"q4","o":["a","b"]}'), '42501') then raise exception 'ÉCHEC : trop tard'; end if;
  raise notice 'OK  question : plus rien à écrire 10 minutes après la fin';
end $$;
reset role;
do $$ begin
  update public.reunions set fini_le = clock_timestamp() where id = current_setting('essai.r')::uuid;
  if has_function_privilege('anon', 'public.reunion_bilan(uuid)', 'execute') or has_function_privilege('anon', 'public.reunion_question_garder(uuid, jsonb)', 'execute') or has_function_privilege('anon', 'public.transferer_message(uuid, uuid, text, jsonb)', 'execute')
     or has_function_privilege('authenticated', 'public.reunion_clore(uuid)', 'execute') then raise exception 'ÉCHEC : accès'; end if;
  raise notice 'OK  visiteur : aucun accès';
end $$;
set local role authenticated; set local request.jwt.claim.sub = '61616161-0000-4000-8000-000000000061';
do $$ begin
  if public.reunion_bilan(current_setting('essai.r')::uuid) ->> 'cours' <> 'Flexion' then raise exception 'ÉCHEC : titre du cours'; end if;
  raise notice 'OK  bilan : titre du cours programmé';
end $$;
rollback;
