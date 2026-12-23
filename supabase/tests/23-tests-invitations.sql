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

insert into auth.users (id, email, raw_user_meta_data) values
  ('17171717-0000-4000-8000-000000000017', 'ghada@test.local', '{"nom":"Ghada Inv"}'),
  ('18181818-0000-4000-8000-000000000018', 'hedi@test.local', '{"nom":"Hedi Inv"}'),
  ('19191919-0000-4000-8000-000000000019', 'ikram@test.local', '{"nom":"Ikram Inv"}');

set role authenticated; set request.jwt.claim.sub = '17171717-0000-4000-8000-000000000017';
do $$
declare h uuid := '18181818-0000-4000-8000-000000000018';
begin
  if not public.t_echoue(format('select public.conversation_directe(%L)', h), 'YA:invitation') or not public.t_echoue(format('select public.creer_groupe(%L, array[%L]::uuid[])', 'Forcé', h), 'YA:membres') then
    raise exception 'ÉCHEC : contact sans invitation';
  end if;
  raise notice 'OK  sans invitation acceptée : ni message, ni ajout à un groupe';
  if not public.t_echoue(format('select public.inviter(%L, %L)', h, repeat('x', 201)), 'YA:invitation_longue') or not public.t_echoue('select public.inviter(auth.uid())', 'YA:soi_meme') then raise exception 'ÉCHEC : contrôles'; end if;
  if public.inviter(h, 'On révise la RDM ?') <> 'attente' then raise exception 'ÉCHEC : envoi'; end if;
  if public.inviter(h) <> 'attente' then raise exception 'ÉCHEC : doublon'; end if;
  if (select count(*) from public.invitations) <> 1 then raise exception 'ÉCHEC : invitation'; end if;
  if (select lien from public.chercher_membres_lien('hedi inv')) <> 'attente' or exists (select 1 from public.chercher_membres_lien('hedi inv', true)) then raise exception 'ÉCHEC : lien de recherche'; end if;
  raise notice 'OK  invitation envoyée une seule fois, état visible dans la recherche';
  if not public.t_echoue(format('insert into public.invitations (de_id, a_id, etat) values (%L, auth.uid(), %L)', h, 'acceptee'), '42501') or not public.t_echoue('update public.invitations set etat = ''acceptee''', '42501')
     or not public.t_echoue(format('select public.repondre_invitation(%L, true)', (select id from public.invitations)), 'YA:introuvable') then raise exception 'ÉCHEC : auto-acceptation'; end if;
  raise notice 'OK  impossible d''accepter à la place de l''autre';
end $$;

set request.jwt.claim.sub = '19191919-0000-4000-8000-000000000019';
do $$ begin
  if exists (select 1 from public.invitations) or exists (select 1 from public.mes_invitations()) then raise exception 'ÉCHEC : invitation visible par un tiers'; end if;
  raise notice 'OK  invitation invisible pour les autres';
  perform public.inviter('18181818-0000-4000-8000-000000000018', 'Bonjour');
end $$;

set request.jwt.claim.sub = '18181818-0000-4000-8000-000000000018';
do $$
declare c uuid; x record;
begin
  if (select count(*) from public.mes_invitations() where recue) <> 2 then raise exception 'ÉCHEC : invitations reçues'; end if;
  select * into x from public.mes_invitations() where nom = 'Ghada Inv';
  if x.message <> 'On révise la RDM ?' then raise exception 'ÉCHEC : message d''invitation'; end if;
  c := public.repondre_invitation(x.id, true);
  perform public.envoyer_message(gen_random_uuid(), c, 'Avec plaisir', '[]');
  perform set_config('essai.ci', c::text, false);
  raise notice 'OK  invitation acceptée : la conversation s''ouvre';
  perform public.repondre_invitation((select id from public.mes_invitations() where nom = 'Ikram Inv'), false);
end $$;

set request.jwt.claim.sub = '19191919-0000-4000-8000-000000000019';
do $$ begin
  if exists (select 1 from public.invitations where etat = 'refusee') or (select count(*) from public.mes_invitations() where not recue) <> 1 or public.inviter('18181818-0000-4000-8000-000000000018') <> 'attente' then raise exception 'ÉCHEC : refus révélé'; end if;
  if not public.t_echoue('select public.conversation_directe(''18181818-0000-4000-8000-000000000018'')', 'YA:invitation') then raise exception 'ÉCHEC : refus contourné'; end if;
  raise notice 'OK  refus discret : l''autre voit « en attente » et ne peut pas insister';
end $$;

set request.jwt.claim.sub = '17171717-0000-4000-8000-000000000017';
do $$
declare c uuid := current_setting('essai.ci')::uuid;
begin
  if public.creer_groupe('Révisions', array['18181818-0000-4000-8000-000000000018']::uuid[]) is null then raise exception 'ÉCHEC : groupe entre contacts'; end if;
  if not public.t_echoue('select lu_le from public.conversation_membres', '42501') then raise exception 'ÉCHEC : lecture brute accessible'; end if;
  if exists (select 1 from public.accuses where conversation_id = c and user_id = auth.uid()) then raise exception 'ÉCHEC : accusé trop tôt'; end if;
  perform public.marquer_recu();
  if (select recu_le is null or lu_le is not null from public.accuses where conversation_id = c and user_id = auth.uid()) then raise exception 'ÉCHEC : reçu'; end if;
end $$;
set request.jwt.claim.sub = '18181818-0000-4000-8000-000000000018';
do $$ begin
  if (select recu_le is null or lu_le is not null from public.accuses where conversation_id = current_setting('essai.ci')::uuid and user_id = '17171717-0000-4000-8000-000000000017') then raise exception 'ÉCHEC : reçu invisible'; end if;
  raise notice 'OK  « Reçu » visible par l''expéditeur, avant « Vu »';
end $$;
set request.jwt.claim.sub = '17171717-0000-4000-8000-000000000017';
select public.marquer_lu(current_setting('essai.ci')::uuid);
set request.jwt.claim.sub = '18181818-0000-4000-8000-000000000018';
do $$
declare c uuid := current_setting('essai.ci')::uuid;
begin
  if (select lu_le from public.accuses where conversation_id = c and user_id = '17171717-0000-4000-8000-000000000017') is null then raise exception 'ÉCHEC : vu'; end if;
  raise notice 'OK  « Vu » après ouverture de la conversation';
  update public.profils set lecture_cachee = true where id = auth.uid();
  if exists (select 1 from public.accuses) then raise exception 'ÉCHEC : réciprocité'; end if;
end $$;
set request.jwt.claim.sub = '17171717-0000-4000-8000-000000000017';
select public.envoyer_message(gen_random_uuid(), current_setting('essai.ci')::uuid, 'Tu as vu ?', '[]');
set request.jwt.claim.sub = '18181818-0000-4000-8000-000000000018';
select public.marquer_lu(current_setting('essai.ci')::uuid);
set request.jwt.claim.sub = '17171717-0000-4000-8000-000000000017';
do $$ begin
  if (select recu_le is null or lu_le is not null from public.accuses where conversation_id = current_setting('essai.ci')::uuid and user_id = '18181818-0000-4000-8000-000000000018') then raise exception 'ÉCHEC : « Vu » masqué'; end if;
  raise notice 'OK  « Vu » désactivé : l''autre voit seulement « Reçu », et c''est réciproque';
end $$;
set request.jwt.claim.sub = 'c3c3c3c3-0000-4000-8000-000000000003';
do $$ begin
  if exists (select 1 from public.accuses where conversation_id = current_setting('essai.ci')::uuid) then raise exception 'ÉCHEC : accusés visibles par un tiers'; end if;
  raise notice 'OK  « Vu » invisible hors de la conversation';
end $$;
set request.jwt.claim.sub = 'f6f6f6f6-0000-4000-8000-000000000006';
do $$ begin
  if public.conversation_directe('19191919-0000-4000-8000-000000000019') is null then raise exception 'ÉCHEC : admin'; end if;
  raise notice 'OK  admin : peut écrire à tout le monde sans invitation';
end $$;
reset request.jwt.claim.sub; set role anon;
do $$ begin
  if not public.t_echoue('select count(*) from public.invitations', '42501') or not public.t_echoue('select public.inviter(''18181818-0000-4000-8000-000000000018'')', '42501') then raise exception 'ÉCHEC : visiteur'; end if;
  raise notice 'OK  visiteur : aucun accès aux invitations';
end $$;
reset role;
drop function public.t_echoue(text, text);
