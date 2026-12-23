\set ON_ERROR_STOP 1
begin;
alter table public.profils disable trigger user;
update public.profils set desactive_le = null where id in ('a1a1a1a1-0000-4000-8000-000000000001', 'b2b2b2b2-0000-4000-8000-000000000002');
alter table public.profils enable trigger user;
delete from public.blocages;
do $$
declare d uuid; g uuid := gen_random_uuid(); a uuid := 'a1a1a1a1-0000-4000-8000-000000000001'; b uuid := 'b2b2b2b2-0000-4000-8000-000000000002';
begin
  select c.id into d from public.conversations c where c.cle_directe = least(a, b)::text || ':' || greatest(a, b)::text;
  if d is null then raise exception 'ÉCHEC : conversation A-B absente'; end if;
  update public.conversation_membres set parti_le = null where conversation_id = d;
  insert into public.conversations (id, type, titre, cree_par) values (g, 'groupe', 'Groupe à vider', a);
  insert into public.conversation_membres (conversation_id, user_id, role, rejoint_le) values
    (g, a, 'proprietaire', now() - interval '1 hour'), (g, b, 'membre', now() - interval '1 hour');
  insert into public.messages (id, conversation_id, auteur_id, contenu) values
    ('26000000-0000-4000-8000-000000000001', d, a, 'De A'), ('26000000-0000-4000-8000-000000000002', d, b, 'De B'),
    ('26000000-0000-4000-8000-000000000003', d, b, 'Message signalé'), ('26000000-0000-4000-8000-000000000004', g, b, 'Dans le groupe');
  insert into public.message_signalements (message_id, auteur_id, raison) values ('26000000-0000-4000-8000-000000000003', a, 'harcelement');
  perform set_config('essai.d', d::text, true), set_config('essai.g', g::text, true);
end $$;

create function public.zz_vus(c text) returns integer language sql as $$ select count(*)::integer from public.messages m where m.conversation_id = c::uuid $$;
create function public.zz_dans_liste(c text) returns boolean language sql as $$ select exists (select 1 from public.mes_conversations() x where x.id = c::uuid) $$;
create function public.zz_refuse(q text, attendu text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then if sqlerrm like attendu then return; end if; raise exception 'ÉCHEC : % au lieu de %', sqlerrm, attendu; end;
  raise exception 'ÉCHEC : accepté, % attendu', attendu;
end $$;

set local role authenticated; set local request.jwt.claim.sub = 'b2b2b2b2-0000-4000-8000-000000000002';
do $$
declare n integer := public.zz_vus(current_setting('essai.d'));
begin
  perform public.masquer_message('26000000-0000-4000-8000-000000000001');
  if public.zz_vus(current_setting('essai.d')) <> n - 1 then raise exception 'ÉCHEC : message non masqué'; end if;
  raise notice 'OK  suppressions : message reçu supprimé pour moi';
  perform public.zz_refuse('select public.masquer_message(gen_random_uuid())', 'YA:droits%');
  perform public.zz_refuse('insert into public.messages_masques values (auth.uid(), gen_random_uuid())', 'permission denied%');
  perform public.zz_refuse('select public.supprimer_conversation(''' || current_setting('essai.g') || ''', true)', 'YA:droits%');
  raise notice 'OK  suppressions : un simple membre ne vide pas le groupe pour tous';
end $$;
set local request.jwt.claim.sub = 'a1a1a1a1-0000-4000-8000-000000000001';
do $$
begin
  if not exists (select 1 from public.messages where id = '26000000-0000-4000-8000-000000000001') then raise exception 'ÉCHEC : masqué chez l''autre aussi'; end if;
  raise notice 'OK  suppressions : l''autre garde le message';
  perform public.supprimer_conversation(current_setting('essai.d')::uuid);
  if public.zz_vus(current_setting('essai.d')) <> 0 or public.zz_dans_liste(current_setting('essai.d')) then raise exception 'ÉCHEC : conversation encore visible'; end if;
  raise notice 'OK  suppressions : conversation supprimée pour moi';
  perform public.conversation_directe('b2b2b2b2-0000-4000-8000-000000000002');
  if not public.zz_dans_liste(current_setting('essai.d')) or public.zz_vus(current_setting('essai.d')) <> 0 then raise exception 'ÉCHEC : réouverture'; end if;
  raise notice 'OK  suppressions : réouverte vide depuis la recherche';
  if exists (select 1 from public.effacements where user_id <> auth.uid()) then raise exception 'ÉCHEC : effacements d''autrui visibles'; end if;
end $$;
set local request.jwt.claim.sub = 'b2b2b2b2-0000-4000-8000-000000000002';
do $$
begin
  if public.zz_vus(current_setting('essai.d')) < 2 or not public.zz_dans_liste(current_setting('essai.d')) then raise exception 'ÉCHEC : l''autre a perdu ses messages'; end if;
  raise notice 'OK  suppressions : l''autre garde sa conversation';
  insert into public.blocages (bloqueur_id, bloque_id) values (auth.uid(), 'a1a1a1a1-0000-4000-8000-000000000001');
end $$;
set local request.jwt.claim.sub = 'a1a1a1a1-0000-4000-8000-000000000001';
do $$ begin
  perform public.zz_refuse('select public.supprimer_conversation(''' || current_setting('essai.d') || ''', true)', 'YA:bloque%');
  raise notice 'OK  suppressions : un compte bloqué ne peut pas effacer chez l''autre';
end $$;
set local request.jwt.claim.sub = 'b2b2b2b2-0000-4000-8000-000000000002';
do $$ begin
  delete from public.blocages where bloqueur_id = auth.uid();
  perform public.supprimer_conversation(current_setting('essai.d')::uuid, true);
  if public.zz_vus(current_setting('essai.d')) <> 0 or public.zz_dans_liste(current_setting('essai.d')) then raise exception 'ÉCHEC : encore visible chez moi'; end if;
end $$;
set local request.jwt.claim.sub = 'a1a1a1a1-0000-4000-8000-000000000001';
do $$ begin
  if public.zz_vus(current_setting('essai.d')) <> 0 or public.zz_dans_liste(current_setting('essai.d')) then raise exception 'ÉCHEC : encore visible chez l''autre'; end if;
  raise notice 'OK  suppressions : conversation supprimée des deux côtés';
end $$;
reset role;
do $$ begin
  if (select contenu from public.messages where id = '26000000-0000-4000-8000-000000000002') <> '' then raise exception 'ÉCHEC : texte encore en base'; end if;
  if (select contenu from public.messages where id = '26000000-0000-4000-8000-000000000003') <> 'Message signalé' then raise exception 'ÉCHEC : preuve perdue'; end if;
  raise notice 'OK  suppressions : texte effacé de la base, message signalé gardé pour la modération';
  insert into public.messages (conversation_id, auteur_id, contenu) values (current_setting('essai.d')::uuid, 'b2b2b2b2-0000-4000-8000-000000000002', 'Nouveau');
end $$;
set local role authenticated;
do $$ begin
  if public.zz_vus(current_setting('essai.d')) <> 1 or (select x.non_lus from public.mes_conversations() x where x.id = current_setting('essai.d')::uuid) is distinct from 1 then raise exception 'ÉCHEC : retour au nouveau message'; end if;
  raise notice 'OK  suppressions : la conversation revient avec le seul nouveau message';
  perform public.supprimer_conversation(current_setting('essai.g')::uuid, true);
end $$;
set local request.jwt.claim.sub = 'b2b2b2b2-0000-4000-8000-000000000002';
do $$ begin
  if public.zz_vus(current_setting('essai.g')) <> 0 or not public.zz_dans_liste(current_setting('essai.g')) then raise exception 'ÉCHEC : groupe vidé'; end if;
  raise notice 'OK  suppressions : groupe vidé pour tous, toujours dans la liste';
end $$;
reset role;
rollback;
