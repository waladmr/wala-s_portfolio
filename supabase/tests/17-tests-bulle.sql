\set ON_ERROR_STOP 1
set role authenticated; set request.jwt.claim.sub = 'a1a1a1a1-0000-4000-8000-000000000001';
do $$
declare c record;
begin
  for c in select id from public.mes_conversations() loop perform public.marquer_lu(c.id); end loop;
  perform set_config('essai.cle_a', public.ma_cle_notifications()::text, false);
  perform set_config('essai.ab', public.conversation_directe('b2b2b2b2-0000-4000-8000-000000000002')::text, false);
end $$;
reset role; reset request.jwt.claim.sub;

set role anon;
do $$
begin
  if (public.bulle_appareil(current_setting('essai.cle_a')::uuid) ->> 'n')::integer <> 0 then raise exception 'ÉCHEC : non lus attendus à zéro'; end if;
  raise notice 'OK  bulle : aucun non lu après lecture';
end $$;
reset role;

set role authenticated; set request.jwt.claim.sub = 'b2b2b2b2-0000-4000-8000-000000000002';
select public.envoyer_message(gen_random_uuid(), current_setting('essai.ab')::uuid, 'Texte tres prive', '[]');
reset role; reset request.jwt.claim.sub;

set role anon;
do $$
declare r json := public.bulle_appareil(current_setting('essai.cle_a')::uuid);
begin
  if (r ->> 'n')::integer <> 1 or r ->> 'nom' <> 'Bilel Trabelsi' or r ->> 'conversation' <> current_setting('essai.ab') then raise exception 'ÉCHEC : bulle %', r; end if;
  raise notice 'OK  bulle : 1 non lu, bon expéditeur, bonne conversation';
  if r::text like '%prive%' or r::text like '%@%' then raise exception 'ÉCHEC : la bulle révèle le message ou l''e-mail'; end if;
  raise notice 'OK  bulle : ni le texte du message ni l''e-mail ne sont transmis';
  if public.bulle_appareil(gen_random_uuid()) is not null then raise exception 'ÉCHEC : clé inconnue acceptée'; end if;
  raise notice 'OK  bulle : clé inconnue, aucune réponse';
end $$;
reset role;

update public.profils set desactive_le = now() where id = 'a1a1a1a1-0000-4000-8000-000000000001';
do $$
begin
  if (select desactive_le from public.profils where id = 'a1a1a1a1-0000-4000-8000-000000000001') is null then
    set request.jwt.claim.sub = 'f6f6f6f6-0000-4000-8000-000000000006';
    perform public.admin_desactiver_compte('a1a1a1a1-0000-4000-8000-000000000001', true);
  end if;
  if public.bulle_appareil(current_setting('essai.cle_a')::uuid) is not null then raise exception 'ÉCHEC : compte suspendu reçoit la bulle'; end if;
  raise notice 'OK  bulle : compte suspendu, aucune réponse';
end $$;
reset request.jwt.claim.sub;
