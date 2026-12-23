\set ON_ERROR_STOP 1
begin;
create function public.zz_echoue(q text, attendu text) returns boolean language plpgsql as $$
begin execute q; return false; exception when others then return sqlstate = attendu or position(attendu in sqlerrm) > 0; end $$;
grant execute on function public.zz_echoue(text, text) to authenticated;
insert into auth.users (id, email, raw_user_meta_data) values ('71717171-0000-4000-8000-000000000071', 'f71@test.local', '{"nom":"Fondateur"}'), ('72727272-0000-4000-8000-000000000072', 'h72@test.local', '{"nom":"Hote"}'),
  ('73737373-0000-4000-8000-000000000073', 'e73@test.local', '{"nom":"Eleve"}'), ('74747474-0000-4000-8000-000000000074', 'a74@test.local', '{"nom":"Admin du groupe"}'), ('75757575-0000-4000-8000-000000000075', 'z75@test.local', '{"nom":"Absent"}');
insert into public.roles_utilisateurs (user_id, role) values ('71717171-0000-4000-8000-000000000071', 'admin');
insert into public.conversations (id, type, titre, cree_par) values ('76767676-0000-4000-8000-000000000076', 'groupe', 'Micros', '72727272-0000-4000-8000-000000000072');
insert into public.conversation_membres (conversation_id, user_id, role) values ('76767676-0000-4000-8000-000000000076', '72727272-0000-4000-8000-000000000072', 'proprietaire'), ('76767676-0000-4000-8000-000000000076', '71717171-0000-4000-8000-000000000071', 'membre'), ('76767676-0000-4000-8000-000000000076', '73737373-0000-4000-8000-000000000073', 'membre'), ('76767676-0000-4000-8000-000000000076', '74747474-0000-4000-8000-000000000074', 'admin'), ('76767676-0000-4000-8000-000000000076', '75757575-0000-4000-8000-000000000075', 'membre');
set local role authenticated; set local request.jwt.claim.sub = '72727272-0000-4000-8000-000000000072';
do $$ begin perform set_config('essai.r', public.reunion_entrer('76767676-0000-4000-8000-000000000076', gen_random_uuid()) ->> 'id', true); end $$;
set local request.jwt.claim.sub = '73737373-0000-4000-8000-000000000073';
do $$ begin perform public.reunion_entrer('76767676-0000-4000-8000-000000000076', gen_random_uuid()); end $$;
set local request.jwt.claim.sub = '74747474-0000-4000-8000-000000000074';
do $$ begin perform public.reunion_entrer('76767676-0000-4000-8000-000000000076', gen_random_uuid()); end $$;

set local request.jwt.claim.sub = '71717171-0000-4000-8000-000000000071';
do $$ declare r uuid := current_setting('essai.r')::uuid; begin
  if not public.zz_echoue(format('select public.reunion_ouvrir_micro(%L, %L)', r, '73737373-0000-4000-8000-000000000073'), '42501') then raise exception 'ÉCHEC : fondateur hors réunion'; end if;
  raise notice 'OK  micro : le fondateur doit être dans la réunion';
  perform public.reunion_entrer('76767676-0000-4000-8000-000000000076', gen_random_uuid());
  if public.reunion_ouvrir_micro(r, '75757575-0000-4000-8000-000000000075') <> 0 or public.reunion_ouvrir_micro(r, '71717171-0000-4000-8000-000000000071') <> 0 then raise exception 'ÉCHEC : absent ou soi-même'; end if;
  raise notice 'OK  micro : seulement les autres personnes présentes';
end $$;

set local request.jwt.claim.sub = '72727272-0000-4000-8000-000000000072';
do $$ declare r uuid := current_setting('essai.r')::uuid; begin
  if not public.zz_echoue(format('select public.reunion_ouvrir_micro(%L, %L)', r, '73737373-0000-4000-8000-000000000073'), '42501') or not public.zz_echoue(format('select public.reunion_ouvrir_micro(%L)', r), '42501') then raise exception 'ÉCHEC : organisateur'; end if;
  raise notice 'OK  micro : refusé à l''organisateur qui n''est pas le fondateur';
end $$;
set local request.jwt.claim.sub = '74747474-0000-4000-8000-000000000074';
do $$ declare r uuid := current_setting('essai.r')::uuid; begin
  if not public.zz_echoue(format('select public.reunion_ouvrir_micro(%L, %L)', r, '73737373-0000-4000-8000-000000000073'), '42501') then raise exception 'ÉCHEC : admin du groupe'; end if;
  raise notice 'OK  micro : refusé à un administrateur de groupe';
end $$;
set local request.jwt.claim.sub = '73737373-0000-4000-8000-000000000073';
do $$ declare r uuid := current_setting('essai.r')::uuid; begin
  if not public.zz_echoue(format('select public.reunion_ouvrir_micro(%L, %L)', r, '74747474-0000-4000-8000-000000000074'), '42501') then raise exception 'ÉCHEC : étudiant'; end if;
  if not public.zz_echoue('update public.reunion_membres set micro_accord = true', '42501') then raise exception 'ÉCHEC : écriture directe'; end if;
  raise notice 'OK  micro : refusé aux étudiants, aucune écriture directe';
  if (select micro_accord from public.reunion_membres where reunion_id = r and user_id = '73737373-0000-4000-8000-000000000073') then raise exception 'ÉCHEC : accord par défaut'; end if;
  perform public.reunion_moi(r, '{"accord":true}');
  if not (select micro_accord from public.reunion_membres where reunion_id = r and user_id = '73737373-0000-4000-8000-000000000073') or (select micro_accord from public.reunion_membres where reunion_id = r and user_id = '74747474-0000-4000-8000-000000000074') then raise exception 'ÉCHEC : accord'; end if;
  raise notice 'OK  accord : non par défaut, chacun donne seulement le sien';
end $$;

set local request.jwt.claim.sub = '71717171-0000-4000-8000-000000000071';
do $$ declare r uuid := current_setting('essai.r')::uuid; begin
  if public.reunion_ouvrir_micro(r, '73737373-0000-4000-8000-000000000073') <> 1 or public.reunion_ouvrir_micro(r, '73737373-0000-4000-8000-000000000073') <> 0 then raise exception 'ÉCHEC : ouverture'; end if;
  raise notice 'OK  micro : ouvert par le fondateur, sans répétition immédiate';
end $$;
do $$ declare r uuid := current_setting('essai.r')::uuid; begin
  if (select micro_demande from public.reunion_membres where reunion_id = r and user_id = '73737373-0000-4000-8000-000000000073') is null or (select micro from public.reunion_membres where reunion_id = r and user_id = '73737373-0000-4000-8000-000000000073') or (select micro_ok from public.reunion_membres where reunion_id = r and user_id = '73737373-0000-4000-8000-000000000073') is not null or (select micro_demande from public.reunion_membres where reunion_id = r and user_id = '74747474-0000-4000-8000-000000000074') is not null then raise exception 'ÉCHEC : état'; end if;
  raise notice 'OK  micro : la base transmet la demande, l''appareil de l''étudiant ouvre';
end $$;
set local request.jwt.claim.sub = '73737373-0000-4000-8000-000000000073';
do $$ declare r uuid := current_setting('essai.r')::uuid; begin perform public.reunion_moi(r, '{"micro":true}'); end $$;
do $$ declare r uuid := current_setting('essai.r')::uuid; begin
  if (select micro_demande from public.reunion_membres where reunion_id = r and user_id = '73737373-0000-4000-8000-000000000073') is not null or not (select micro from public.reunion_membres where reunion_id = r and user_id = '73737373-0000-4000-8000-000000000073') then raise exception 'ÉCHEC : après ouverture'; end if;
  perform public.reunion_moi(r, '{"micro":false}');
  raise notice 'OK  demande : effacée quand le micro s''ouvre';
end $$;

set local request.jwt.claim.sub = '72727272-0000-4000-8000-000000000072';
do $$ begin perform public.reunion_regler(current_setting('essai.r')::uuid, '{"micro_libre":false}'); end $$;
set local request.jwt.claim.sub = '71717171-0000-4000-8000-000000000071';
do $$ begin if public.reunion_ouvrir_micro(current_setting('essai.r')::uuid) <> 3 then raise exception 'ÉCHEC : tous'; end if; end $$;
do $$ declare r uuid := current_setting('essai.r')::uuid; begin
  if not coalesce((select micro_ok from public.reunion_membres where reunion_id = r and user_id = '73737373-0000-4000-8000-000000000073'), false) or (select micro_ok from public.reunion_membres where reunion_id = r and user_id = '72727272-0000-4000-8000-000000000072') is not null or (select micro_demande from public.reunion_membres where reunion_id = r and user_id = '71717171-0000-4000-8000-000000000071') is not null then raise exception 'ÉCHEC : micro réservé'; end if;
  raise notice 'OK  micro : tous d''un coup, même si les micros sont réservés';
end $$;
set local request.jwt.claim.sub = '73737373-0000-4000-8000-000000000073';
do $$ begin perform public.reunion_moi(current_setting('essai.r')::uuid, '{"demande":false}'); end $$;
do $$ declare r uuid := current_setting('essai.r')::uuid; begin
  if (select micro_demande from public.reunion_membres where reunion_id = r and user_id = '73737373-0000-4000-8000-000000000073') is not null or (select micro from public.reunion_membres where reunion_id = r and user_id = '73737373-0000-4000-8000-000000000073') or not (select micro_accord from public.reunion_membres where reunion_id = r and user_id = '73737373-0000-4000-8000-000000000073') or (select micro_demande from public.reunion_membres where reunion_id = r and user_id = '74747474-0000-4000-8000-000000000074') is null then raise exception 'ÉCHEC : refus'; end if;
  raise notice 'OK  demande : refusée par l''étudiant, micro toujours fermé';
end $$;
reset role;
do $$ begin
  if has_function_privilege('anon', 'public.reunion_ouvrir_micro(uuid, uuid)', 'execute') or has_function_privilege('anon', 'public.reunion_moi(uuid, jsonb)', 'execute') then raise exception 'ÉCHEC : accès'; end if;
  raise notice 'OK  visiteur : aucun accès';
end $$;
rollback;
