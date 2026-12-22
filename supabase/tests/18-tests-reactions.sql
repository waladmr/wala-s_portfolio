\set ON_ERROR_STOP 1
create function public.t_echoue(q text, attendu text) returns boolean language plpgsql as $$
begin
  execute q;
  return false;
exception when others then
  return sqlstate = attendu or position(attendu in sqlerrm) > 0;
end;
$$;
grant execute on function public.t_echoue(text, text) to anon, authenticated;

set role authenticated; set request.jwt.claim.sub = 'f6f6f6f6-0000-4000-8000-000000000006';
select public.admin_desactiver_compte('a1a1a1a1-0000-4000-8000-000000000001', false);

set request.jwt.claim.sub = 'b2b2b2b2-0000-4000-8000-000000000002';
do $$
declare ab uuid := public.conversation_directe('a1a1a1a1-0000-4000-8000-000000000001'); r jsonb;
begin
  r := public.envoyer_message(gen_random_uuid(), ab, 'Exercice 3 corrigé', '[]');
  perform set_config('essai.m', r ->> 'id', false);
end $$;

set request.jwt.claim.sub = 'a1a1a1a1-0000-4000-8000-000000000001';
do $$
declare m uuid := current_setting('essai.m')::uuid;
begin
  perform public.reagir_message(m, '❤️');
  if public.t_echoue(format('select public.reagir_message(%L, %L)', m, '👍'), 'YA:debit') = false then raise exception 'ÉCHEC : rafale acceptée'; end if;
  perform pg_sleep(0.2);
  perform public.reagir_message(m, '🔥');
  if (select count(*) from public.message_reactions where message_id = m) <> 1 or (select emoji from public.message_reactions where message_id = m) <> '🔥' then
    raise exception 'ÉCHEC : une seule réaction par personne';
  end if;
  raise notice 'OK  réaction : une par personne, remplacée quand on en choisit une autre';
  if not public.t_echoue(format('select public.reagir_message(%L, %L)', m, '<b>x</b>'), 'YA:reaction') then raise exception 'ÉCHEC : texte libre accepté'; end if;
  raise notice 'OK  réaction : seulement les emojis prévus';
  if not public.t_echoue(format('insert into public.message_reactions (message_id, conversation_id, user_id, emoji) select id, conversation_id, %L, %L from public.messages where id = %L', 'b2b2b2b2-0000-4000-8000-000000000002', '👍', m), '42501')
     or not public.t_echoue('update public.message_reactions set emoji = null', '42501') then
    raise exception 'ÉCHEC : écriture directe des réactions';
  end if;
  raise notice 'OK  réaction : impossible au nom d''un autre';
end $$;

set request.jwt.claim.sub = 'b2b2b2b2-0000-4000-8000-000000000002';
do $$
begin
  if (select emoji from public.message_reactions where message_id = current_setting('essai.m')::uuid) <> '🔥' then raise exception 'ÉCHEC : B ne voit pas la réaction'; end if;
  raise notice 'OK  réaction : visible par l''autre participant';
end $$;

set request.jwt.claim.sub = 'c3c3c3c3-0000-4000-8000-000000000003';
do $$
begin
  if exists (select 1 from public.message_reactions where message_id = current_setting('essai.m')::uuid) then raise exception 'ÉCHEC : C voit la réaction'; end if;
  if not public.t_echoue(format('select public.reagir_message(%L, %L)', current_setting('essai.m'), '👍'), 'YA:non_membre') then raise exception 'ÉCHEC : C réagit'; end if;
  raise notice 'OK  réaction : invisible et impossible hors de la conversation';
end $$;
reset request.jwt.claim.sub; set role anon;
do $$
begin
  if not public.t_echoue('select count(*) from public.message_reactions', '42501') or not public.t_echoue(format('select public.reagir_message(%L, %L)', current_setting('essai.m'), '👍'), '42501') then
    raise exception 'ÉCHEC : visiteur';
  end if;
  raise notice 'OK  réaction : aucun accès sans compte';
end $$;
reset role;

set role authenticated; set request.jwt.claim.sub = 'b2b2b2b2-0000-4000-8000-000000000002';
insert into public.blocages (bloqueur_id, bloque_id) values (auth.uid(), 'a1a1a1a1-0000-4000-8000-000000000001');
set request.jwt.claim.sub = 'a1a1a1a1-0000-4000-8000-000000000001';
do $$
begin
  if not public.t_echoue(format('select public.reagir_message(%L, %L)', current_setting('essai.m'), '👍'), 'YA:bloque') then raise exception 'ÉCHEC : réaction malgré le blocage'; end if;
  raise notice 'OK  réaction : refusée en cas de blocage';
end $$;
set request.jwt.claim.sub = 'b2b2b2b2-0000-4000-8000-000000000002';
delete from public.blocages where bloque_id = 'a1a1a1a1-0000-4000-8000-000000000001';

set request.jwt.claim.sub = 'a1a1a1a1-0000-4000-8000-000000000001';
do $$
begin
  perform pg_sleep(0.2);
  perform public.reagir_message(current_setting('essai.m')::uuid, null);
  if (select emoji from public.message_reactions where message_id = current_setting('essai.m')::uuid) is not null then raise exception 'ÉCHEC : réaction non retirée'; end if;
  raise notice 'OK  réaction : retirée par son auteur';
end $$;

set request.jwt.claim.sub = 'b2b2b2b2-0000-4000-8000-000000000002';
do $$
begin
  perform public.supprimer_message(current_setting('essai.m')::uuid);
  if exists (select 1 from public.message_reactions where message_id = current_setting('essai.m')::uuid) then raise exception 'ÉCHEC : réactions d''un message supprimé visibles'; end if;
  if not public.t_echoue(format('select public.reagir_message(%L, %L)', current_setting('essai.m'), '👍'), 'YA:reaction') then raise exception 'ÉCHEC : réaction à un message supprimé'; end if;
  raise notice 'OK  réaction : message supprimé, plus de réactions';
end $$;
reset role; reset request.jwt.claim.sub;
drop function public.t_echoue(text, text);
