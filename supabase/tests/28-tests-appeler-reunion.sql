\set ON_ERROR_STOP 1
begin;
create function public.zz_echoue(q text, attendu text) returns boolean language plpgsql as $$
begin execute q; return false; exception when others then return sqlstate = attendu or position(attendu in sqlerrm) > 0; end $$;
grant execute on function public.zz_echoue(text, text) to authenticated;
insert into auth.users (id, email, raw_user_meta_data) values ('31313131-0000-4000-8000-000000000031', 'h31@test.local', '{"nom":"Hote"}'), ('32323232-0000-4000-8000-000000000032', 'm32@test.local', '{"nom":"Membre"}'),
  ('33333333-0000-4000-8000-000000000033', 'n33@test.local', '{"nom":"Autre"}'), ('34343434-0000-4000-8000-000000000034', 'x34@test.local', '{"nom":"Dehors"}');
insert into public.conversations (id, type, titre, cree_par) values ('35353535-0000-4000-8000-000000000035', 'groupe', 'Appels', '31313131-0000-4000-8000-000000000031');
insert into public.conversation_membres (conversation_id, user_id, role) values ('35353535-0000-4000-8000-000000000035', '31313131-0000-4000-8000-000000000031', 'proprietaire'),
  ('35353535-0000-4000-8000-000000000035', '32323232-0000-4000-8000-000000000032', 'membre'), ('35353535-0000-4000-8000-000000000035', '33333333-0000-4000-8000-000000000033', 'membre');

set local role authenticated; set local request.jwt.claim.sub = '31313131-0000-4000-8000-000000000031';
do $$ declare r jsonb := public.reunion_entrer('35353535-0000-4000-8000-000000000035', gen_random_uuid()); begin
  perform set_config('essai.r', r ->> 'id', true);
  if public.reunion_appeler((r ->> 'id')::uuid, null) <> 2 then raise exception 'ÉCHEC : appeler tout le monde'; end if;
  if exists (select 1 from public.reunion_appels where user_id = '31313131-0000-4000-8000-000000000031') then raise exception 'ÉCHEC : s''appelle soi-même'; end if;
  raise notice 'OK  réunion : l''organisateur appelle tous les absents, sauf lui';
  if public.reunion_appeler((r ->> 'id')::uuid, null) <> 0 or not public.zz_echoue(format('select public.reunion_appeler(%L, %L)', r ->> 'id', '32323232-0000-4000-8000-000000000032'), 'YA:reunion_appel') then raise exception 'ÉCHEC : rappel immédiat'; end if;
  raise notice 'OK  réunion : pas de second appel dans les 30 secondes';
  if not public.zz_echoue(format('select public.reunion_appeler(%L, %L)', r ->> 'id', '34343434-0000-4000-8000-000000000034'), 'YA:reunion_appel') then raise exception 'ÉCHEC : hors groupe appelé'; end if;
  raise notice 'OK  réunion : impossible d''appeler quelqu''un hors du groupe';
end $$;
set local request.jwt.claim.sub = '34343434-0000-4000-8000-000000000034';
do $$ begin
  if exists (select 1 from public.reunion_appels) or not public.zz_echoue(format('select public.reunion_appeler(%L)', current_setting('essai.r')), '42501') then raise exception 'ÉCHEC : étranger'; end if;
  raise notice 'OK  réunion : appels invisibles hors du groupe';
end $$;
set local request.jwt.claim.sub = '32323232-0000-4000-8000-000000000032';
do $$ begin
  perform public.reunion_refuser(current_setting('essai.r')::uuid);
  if (select string_agg(etat, ',' order by user_id) from public.reunion_appels) <> 'refuse,sonne' then raise exception 'ÉCHEC : refus'; end if;
  raise notice 'OK  réunion : refuser ne change que son propre appel';
  perform public.reunion_entrer('35353535-0000-4000-8000-000000000035', gen_random_uuid());
  if (select role from public.reunion_membres where user_id = '32323232-0000-4000-8000-000000000032') <> 'membre' or not public.zz_echoue(format('select public.reunion_appeler(%L)', current_setting('essai.r')), '42501') then raise exception 'ÉCHEC : simple membre appelle'; end if;
  raise notice 'OK  réunion : un simple participant ne peut pas faire sonner';
  if not public.zz_echoue('insert into public.reunion_appels (reunion_id, user_id, de_id) values (current_setting(''essai.r'')::uuid, ''33333333-0000-4000-8000-000000000033'', ''32323232-0000-4000-8000-000000000032'')', '42501') then raise exception 'ÉCHEC : écriture directe'; end if;
  raise notice 'OK  réunion : aucune écriture directe';
end $$;
reset role;
update public.reunion_appels set cree_le = clock_timestamp() - interval '1 minute';
set local role authenticated; set local request.jwt.claim.sub = '31313131-0000-4000-8000-000000000031';
do $$ begin
  if public.reunion_appeler(current_setting('essai.r')::uuid, null) <> 1 then raise exception 'ÉCHEC : rappel non parti'; end if;
  if (select fois from public.reunion_appels where user_id = '33333333-0000-4000-8000-000000000033') <> 2 then raise exception 'ÉCHEC : rappel'; end if;
  raise notice 'OK  réunion : rappel possible ensuite, seulement pour les absents';
end $$;
rollback;
