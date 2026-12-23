\set ON_ERROR_STOP 1
begin;
create function public.zz_echoue(q text, attendu text) returns boolean language plpgsql as $$
begin execute q; return false; exception when others then return sqlstate = attendu or position(attendu in sqlerrm) > 0; end $$;
grant execute on function public.zz_echoue(text, text) to authenticated;
insert into auth.users (id, email, raw_user_meta_data) values ('41414141-0000-4000-8000-000000000041', 'a41@test.local', '{"nom":"Prof"}'), ('42424242-0000-4000-8000-000000000042', 'b42@test.local', '{"nom":"Eleve"}'), ('43434343-0000-4000-8000-000000000043', 'c43@test.local', '{"nom":"Eleve2"}'), ('44444444-0000-4000-8000-000000000044', 'x44@test.local', '{"nom":"Dehors"}');
insert into public.conversations (id, type, titre, cree_par) values ('45454545-0000-4000-8000-000000000045', 'groupe', 'Cours', '41414141-0000-4000-8000-000000000041');
insert into public.conversation_membres (conversation_id, user_id, role) values ('45454545-0000-4000-8000-000000000045', '41414141-0000-4000-8000-000000000041', 'proprietaire'), ('45454545-0000-4000-8000-000000000045', '42424242-0000-4000-8000-000000000042', 'membre'), ('45454545-0000-4000-8000-000000000045', '43434343-0000-4000-8000-000000000043', 'membre');

set local role authenticated; set local request.jwt.claim.sub = '41414141-0000-4000-8000-000000000041';
do $$ declare s uuid; begin
  s := public.seance_enregistrer(null, '45454545-0000-4000-8000-000000000045', '  Flexion  ', clock_timestamp() + interval '2 days', 60);
  perform set_config('essai.s', s::text, true);
  if (select titre from public.seances where id = s) <> 'Flexion' or (select count(*) from public.messages where conversation_id = '45454545-0000-4000-8000-000000000045' and type = 'appel' and contenu::jsonb ->> 'e' = 'prevue') <> 1 then raise exception 'ÉCHEC : créer'; end if;
  raise notice 'OK  séance : l''organisateur programme un cours, annoncé dans le groupe';
  if not public.zz_echoue('select public.seance_enregistrer(null, ''45454545-0000-4000-8000-000000000045'', ''Passé'', clock_timestamp() - interval ''1 hour'', 60)', 'YA:seance') or not public.zz_echoue('select public.seance_enregistrer(null, ''45454545-0000-4000-8000-000000000045'', '' '', clock_timestamp() + interval ''1 day'', 60)', 'YA:seance')
     or not public.zz_echoue('select public.seance_enregistrer(null, ''45454545-0000-4000-8000-000000000045'', ''Long'', clock_timestamp() + interval ''1 day'', 999)', 'YA:seance') then raise exception 'ÉCHEC : valeurs'; end if;
  raise notice 'OK  séance : date passée, titre vide ou durée impossible refusés';
  perform public.seance_enregistrer(s, '45454545-0000-4000-8000-000000000045', 'Flexion', clock_timestamp() + interval '3 days', 90);
  if (select versions from public.seances where id = s) <> 2 then raise exception 'ÉCHEC : modifier'; end if;
  raise notice 'OK  séance : modification annoncée';
end $$;
set local request.jwt.claim.sub = '42424242-0000-4000-8000-000000000042';
do $$ begin
  if (select count(*) from public.seances) <> 1 then raise exception 'ÉCHEC : lecture membre'; end if;
  if not public.zz_echoue('select public.seance_enregistrer(null, ''45454545-0000-4000-8000-000000000045'', ''Moi'', clock_timestamp() + interval ''1 day'', 60)', '42501') or not public.zz_echoue(format('select public.seance_annuler(%L)', current_setting('essai.s')), '42501') then raise exception 'ÉCHEC : membre programme'; end if;
  if not public.zz_echoue('update public.seances set titre = ''x''', '42501') or not public.zz_echoue('select public.seances_rappeler()', '42501') or not public.zz_echoue(format('select public.seance_annoncer(%L, ''rappel'', null)', current_setting('essai.s')), '42501') then raise exception 'ÉCHEC : écriture directe'; end if;
  raise notice 'OK  séance : un membre lit, mais ne programme, ne modifie et n''annule rien';
end $$;
set local request.jwt.claim.sub = '44444444-0000-4000-8000-000000000044';
do $$ begin
  if exists (select 1 from public.seances) then raise exception 'ÉCHEC : étranger'; end if;
  raise notice 'OK  séance : invisible hors du groupe';
end $$;
reset role;
do $$ begin
  if public.seances_rappeler() <> 0 then raise exception 'ÉCHEC : rappel trop tôt'; end if;
  update public.seances set debut = clock_timestamp() + interval '9 minutes';
  if public.seances_rappeler() <> 1 or public.seances_rappeler() <> 0 then raise exception 'ÉCHEC : rappel'; end if;
  if (select count(*) from public.messages where conversation_id = '45454545-0000-4000-8000-000000000045' and auteur_id is null and type = 'appel' and contenu::jsonb ->> 'e' = 'rappel') <> 1 then raise exception 'ÉCHEC : message de rappel'; end if;
  raise notice 'OK  séance : un seul rappel, 10 minutes avant';
end $$;
set local role authenticated; set local request.jwt.claim.sub = '41414141-0000-4000-8000-000000000041';
do $$ begin
  perform public.seance_annuler(current_setting('essai.s')::uuid);
  if (select etat from public.seances) <> 'annulee' or not public.zz_echoue(format('select public.seance_annuler(%L)', current_setting('essai.s')), 'YA:introuvable') then raise exception 'ÉCHEC : annuler'; end if;
  raise notice 'OK  séance : annulation';
end $$;
do $$ declare r uuid := (public.reunion_entrer('45454545-0000-4000-8000-000000000045', gen_random_uuid()) ->> 'id')::uuid; begin perform set_config('essai.r', r::text, true); end $$;
set local request.jwt.claim.sub = '42424242-0000-4000-8000-000000000042';
do $$ begin
  perform public.reunion_entrer('45454545-0000-4000-8000-000000000045', gen_random_uuid());
  if not public.zz_echoue(format('select public.reunion_binomes(%L, null)', current_setting('essai.r')), '42501') then raise exception 'ÉCHEC : binômes membre'; end if;
  raise notice 'OK  binômes : réservés à l''organisateur';
end $$;
set local request.jwt.claim.sub = '41414141-0000-4000-8000-000000000041';
do $$ declare r uuid := current_setting('essai.r')::uuid; begin
  perform public.reunion_binomes(r, jsonb_build_object('42424242-0000-4000-8000-000000000042', 1));
  if (select binomes ->> '42424242-0000-4000-8000-000000000042' from public.reunions where id = r) <> '1' then raise exception 'ÉCHEC : binômes'; end if;
  if not public.zz_echoue(format('select public.reunion_binomes(%L, %L)', r, '{"43434343-0000-4000-8000-000000000043":1}'), 'YA:reunion') or not public.zz_echoue(format('select public.reunion_binomes(%L, %L)', r, '{"42424242-0000-4000-8000-000000000042":99}'), 'YA:reunion') then raise exception 'ÉCHEC : binômes invalides'; end if;
  perform public.reunion_binomes(r, null);
  if (select binomes from public.reunions where id = r) is not null then raise exception 'ÉCHEC : fin des binômes'; end if;
  raise notice 'OK  binômes : seulement les présents, puis retour de tous';
end $$;
reset role;
do $$ declare m uuid := gen_random_uuid(); begin
  insert into public.messages (id, conversation_id, auteur_id, type, contenu) values (m, '45454545-0000-4000-8000-000000000045', '41414141-0000-4000-8000-000000000041', 'video', '');
  insert into public.message_pieces (message_id, conversation_id, auteur_id, chemin, mime, taille, duree) values (m, '45454545-0000-4000-8000-000000000045', '41414141-0000-4000-8000-000000000041', 'zz/long.mp4', 'video/mp4', 1000, 2400000);
  if not public.zz_echoue(format('insert into public.message_pieces (message_id, conversation_id, auteur_id, chemin, mime, taille, duree) values (%L, %L, %L, ''zz/long.webm'', ''audio/webm'', 1000, 2400000)', m, '45454545-0000-4000-8000-000000000045', '41414141-0000-4000-8000-000000000041'), '23514') then raise exception 'ÉCHEC : vocal long'; end if;
  raise notice 'OK  fichiers : cours enregistré de 40 minutes accepté, vocal long refusé';
end $$;
rollback;
