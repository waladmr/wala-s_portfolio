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

set role authenticated; set request.jwt.claim.sub = 'd4d4d4d4-0000-4000-8000-000000000004';
do $$
declare c uuid := public.conversation_directe('b2b2b2b2-0000-4000-8000-000000000002'); a uuid;
begin
  a := public.appeler(c, true);
  perform set_config('essai.appel', a::text, false); perform set_config('essai.cappel', c::text, false);
  if (select etat from public.appels where id = a) <> 'sonne' then raise exception 'ÉCHEC : appel non créé'; end if;
  raise notice 'OK  appel lancé : ça sonne';
  if not public.t_echoue(format('select public.appeler(%L, false)', c), 'YA:deja_appel') then raise exception 'ÉCHEC : deux appels à la fois'; end if;
  if not public.t_echoue(format('select public.repondre_appel(%L, true)', a), 'YA:non_membre') then raise exception 'ÉCHEC : l''appelant répond à sa place'; end if;
  if not public.t_echoue(format('select public.envoyer_signal(%L, ''{"t":"x"}'')', a), 'YA:appel_fini') then raise exception 'ÉCHEC : signal avant réponse'; end if;
  if not public.t_echoue(format('insert into public.appels (conversation_id, appelant_id, appele_id) values (%L, %L, %L)', c, 'b2b2b2b2-0000-4000-8000-000000000002', 'd4d4d4d4-0000-4000-8000-000000000004'), '42501')
     or not public.t_echoue('update public.appels set etat = ''accepte''', '42501')
     or not public.t_echoue(format('select public.clore_appel(%L, ''manque'')', a), '42501') then raise exception 'ÉCHEC : écriture directe'; end if;
  raise notice 'OK  un seul appel à la fois, aucune écriture directe, l''appelant ne peut pas décrocher pour l''autre';
end $$;

set request.jwt.claim.sub = 'e5e5e5e5-0000-4000-8000-000000000005';
do $$
declare c uuid := public.conversation_directe('b2b2b2b2-0000-4000-8000-000000000002');
begin
  if exists (select 1 from public.appels) then raise exception 'ÉCHEC : appel visible par un tiers'; end if;
  if not public.t_echoue(format('select public.repondre_appel(%L, true)', current_setting('essai.appel')), 'YA:non_membre')
     or not public.t_echoue(format('select public.finir_appel(%L)', current_setting('essai.appel')), 'YA:non_membre')
     or not public.t_echoue(format('select public.appeler(%L, false)', current_setting('essai.cappel')), 'YA:non_membre') then raise exception 'ÉCHEC : un tiers agit sur l''appel'; end if;
  raise notice 'OK  un tiers ne voit pas l''appel, ne décroche pas et ne raccroche pas';
  if not public.t_echoue(format('select public.appeler(%L, false)', c), 'YA:occupe') then raise exception 'ÉCHEC : personne occupée appelée'; end if;
  raise notice 'OK  personne déjà en appel : occupé';
end $$;

set request.jwt.claim.sub = 'b2b2b2b2-0000-4000-8000-000000000002';
do $$
declare a uuid := current_setting('essai.appel')::uuid;
begin
  if not public.repondre_appel(a, true) or public.repondre_appel(a, true) then raise exception 'ÉCHEC : décrocher'; end if;
  raise notice 'OK  décroché une seule fois, même avec deux appareils';
  perform public.envoyer_signal(a, '{"t":"pret"}');
  if not public.t_echoue(format('select public.envoyer_signal(%L, jsonb_build_object(''t'', repeat(''x'', 50000)))', a), 'YA:signal') then raise exception 'ÉCHEC : signal géant'; end if;
  if not public.battre_appel(a) then raise exception 'ÉCHEC : présence'; end if;
end $$;
set request.jwt.claim.sub = 'e5e5e5e5-0000-4000-8000-000000000005';
do $$ begin
  if exists (select 1 from public.appel_signaux) or not public.t_echoue(format('select public.envoyer_signal(%L, ''{"t":"x"}'')', current_setting('essai.appel')), 'YA:appel_fini') then raise exception 'ÉCHEC : signaux ouverts à un tiers'; end if;
  if public.serveurs_appel(current_setting('essai.appel')::uuid) <> '[]'::jsonb then raise exception 'ÉCHEC : serveurs donnés à un tiers'; end if;
  raise notice 'OK  échanges techniques invisibles et fermés aux tiers';
end $$;

set request.jwt.claim.sub = 'd4d4d4d4-0000-4000-8000-000000000004';
do $$
declare a uuid := current_setting('essai.appel')::uuid; c uuid := current_setting('essai.cappel')::uuid; m record;
begin
  if (select count(*) from public.appel_signaux where appel_id = a) <> 1 then raise exception 'ÉCHEC : signal non reçu'; end if;
  if public.serveurs_appel(a) <> '[]'::jsonb then raise exception 'ÉCHEC : serveurs'; end if;
  if not public.finir_appel(a) or public.finir_appel(a) then raise exception 'ÉCHEC : raccrocher'; end if;
  select * into m from public.messages where conversation_id = c order by cree_le desc limit 1;
  if m.type <> 'systeme' or m.contenu::jsonb ->> 'e' <> 'termine' or exists (select 1 from public.appel_signaux where appel_id = a) then raise exception 'ÉCHEC : fin d''appel %', m.contenu; end if;
  raise notice 'OK  raccroché : durée notée dans la conversation, échanges techniques effacés';
  a := public.appeler(c, false);
  perform public.finir_appel(a);
  perform set_config('essai.appel', a::text, false);
end $$;

set request.jwt.claim.sub = 'b2b2b2b2-0000-4000-8000-000000000002';
do $$
declare c uuid := current_setting('essai.cappel')::uuid; m record;
begin
  select * into m from public.messages where conversation_id = c order by cree_le desc limit 1;
  if m.type <> 'appel' or m.contenu::jsonb ->> 'e' <> 'manque' or public.messages_non_lus() < 1 then raise exception 'ÉCHEC : appel manqué'; end if;
  raise notice 'OK  appel manqué : signalé comme message non lu';
  insert into public.blocages (bloqueur_id, bloque_id) values (auth.uid(), 'd4d4d4d4-0000-4000-8000-000000000004');
end $$;
set request.jwt.claim.sub = 'd4d4d4d4-0000-4000-8000-000000000004';
do $$ begin
  if not public.t_echoue(format('select public.appeler(%L, false)', current_setting('essai.cappel')), 'YA:bloque') then raise exception 'ÉCHEC : appel malgré le blocage'; end if;
  raise notice 'OK  appel refusé en cas de blocage';
end $$;
set request.jwt.claim.sub = 'b2b2b2b2-0000-4000-8000-000000000002';
delete from public.blocages where bloque_id = 'd4d4d4d4-0000-4000-8000-000000000004';

set request.jwt.claim.sub = 'd4d4d4d4-0000-4000-8000-000000000004';
do $$
declare i integer; a uuid; c uuid := current_setting('essai.cappel')::uuid;
begin
  for i in 1..4 loop a := public.appeler(c, false); perform public.finir_appel(a); end loop;
  if not public.t_echoue(format('select public.appeler(%L, false)', c), 'YA:debit_appels') then raise exception 'ÉCHEC : harcèlement par appels'; end if;
  raise notice 'OK  5 appels sans réponse en 10 minutes : pause obligatoire';
end $$;
reset role; reset request.jwt.claim.sub;

do $$
declare c uuid := current_setting('essai.cappel')::uuid; a uuid; n integer;
begin
  insert into public.appels (conversation_id, appelant_id, appele_id, cree_le, vu_le) values (c, 'd4d4d4d4-0000-4000-8000-000000000004', 'b2b2b2b2-0000-4000-8000-000000000002', now() - interval '3 minutes', now() - interval '3 minutes') returning id into a;
  n := public.clore_appels_perdus();
  if n <> 1 or (select etat from public.appels where id = a) <> 'manque' then raise exception 'ÉCHEC : appel perdu (% fermés, %)', n, (select etat from public.appels where id = a); end if;
  raise notice 'OK  appel abandonné (téléphone éteint) : fermé tout seul';
end $$;
set role anon;
do $$ begin
  if not public.t_echoue('select count(*) from public.appels', '42501') or not public.t_echoue(format('select public.appeler(%L, false)', current_setting('essai.cappel')), '42501') then raise exception 'ÉCHEC : visiteur'; end if;
  raise notice 'OK  visiteur sans compte : aucun accès aux appels';
end $$;
reset role;
drop function public.t_echoue(text, text);
