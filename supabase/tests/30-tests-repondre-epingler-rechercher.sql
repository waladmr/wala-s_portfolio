\set ON_ERROR_STOP 1
begin;
create function public.zz_echoue(q text, attendu text) returns boolean language plpgsql as $$
begin execute q; return false; exception when others then return sqlstate = attendu or position(attendu in sqlerrm) > 0; end $$;
create function public.zz_n(c text, q text) returns integer language sql as $$ select count(*)::integer from public.rechercher_messages(c::uuid, q) $$;
grant execute on function public.zz_echoue(text, text), public.zz_n(text, text) to authenticated;
insert into auth.users (id, email, raw_user_meta_data) values ('51515151-0000-4000-8000-000000000051', 'p51@test.local', '{"nom":"Prof"}'), ('52525252-0000-4000-8000-000000000052', 'e52@test.local', '{"nom":"Eleve"}'),
  ('53535353-0000-4000-8000-000000000053', 'e53@test.local', '{"nom":"Nouveau"}'), ('54545454-0000-4000-8000-000000000054', 'x54@test.local', '{"nom":"Etranger"}');
insert into public.conversations (id, type, titre, cree_par) values ('55555555-0000-4000-8000-000000000055', 'groupe', 'Cours', '51515151-0000-4000-8000-000000000051'), ('56565656-0000-4000-8000-000000000056', 'groupe', 'Autre', '51515151-0000-4000-8000-000000000051');
insert into public.conversation_membres (conversation_id, user_id, role, rejoint_le) values
  ('55555555-0000-4000-8000-000000000055', '51515151-0000-4000-8000-000000000051', 'proprietaire', now() - interval '9 days'), ('55555555-0000-4000-8000-000000000055', '52525252-0000-4000-8000-000000000052', 'membre', now() - interval '9 days'), ('55555555-0000-4000-8000-000000000055', '53535353-0000-4000-8000-000000000053', 'membre', now() - interval '1 hour'),
  ('56565656-0000-4000-8000-000000000056', '51515151-0000-4000-8000-000000000051', 'proprietaire', now() - interval '9 days');
insert into public.messages (id, conversation_id, auteur_id, contenu, cree_le) values
  ('30000000-0000-4000-8000-000000000001', '55555555-0000-4000-8000-000000000055', '51515151-0000-4000-8000-000000000051', 'L’Épreuve de RDM a lieu samedi à 18 h', now() - interval '2 days'),
  ('30000000-0000-4000-8000-000000000002', '55555555-0000-4000-8000-000000000055', '52525252-0000-4000-8000-000000000052', '100% des poutres_IPE', now() - interval '30 minutes'),
  ('30000000-0000-4000-8000-000000000003', '56565656-0000-4000-8000-000000000056', '51515151-0000-4000-8000-000000000051', 'Épreuve secrète', now() - interval '20 minutes'),
  ('30000000-0000-4000-8000-000000000004', '55555555-0000-4000-8000-000000000055', '51515151-0000-4000-8000-000000000051', 'أُحِبُّ الهندسة', now() - interval '10 minutes'),
  ('30000000-0000-4000-8000-000000000005', '55555555-0000-4000-8000-000000000055', '51515151-0000-4000-8000-000000000051', 'Corrigé supprimé', now() - interval '9 minutes');
update public.messages set supprime_le = now(), contenu = '' where id = '30000000-0000-4000-8000-000000000005';
insert into public.messages (id, conversation_id, auteur_id, type, contenu, cree_le) values ('30000000-0000-4000-8000-000000000006', '55555555-0000-4000-8000-000000000055', null, 'systeme', '{"a":"ajout"}', now() - interval '8 minutes'),
  ('30000000-0000-4000-8000-000000000007', '55555555-0000-4000-8000-000000000055', '51515151-0000-4000-8000-000000000051', 'fichier', '', now() - interval '7 minutes');
insert into public.message_pieces (message_id, conversation_id, auteur_id, chemin, mime, taille, nom) values ('30000000-0000-4000-8000-000000000007', '55555555-0000-4000-8000-000000000055', '51515151-0000-4000-8000-000000000051', 'zz/essai30.pdf', 'application/pdf', 1000, 'Série n°3 – Énoncé.pdf');

set local role authenticated; set local request.jwt.claim.sub = '52525252-0000-4000-8000-000000000052';
do $$ declare r jsonb; begin
  r := public.repondre_message('30000000-0000-4000-8000-000000000011', '55555555-0000-4000-8000-000000000055', 'Merci', '[]', '30000000-0000-4000-8000-000000000001');
  if (select reponse_a from public.messages where id = '30000000-0000-4000-8000-000000000011') is distinct from '30000000-0000-4000-8000-000000000001' then raise exception 'ÉCHEC : réponse'; end if;
  perform public.repondre_message('30000000-0000-4000-8000-000000000011', '55555555-0000-4000-8000-000000000055', 'Merci', '[]', '30000000-0000-4000-8000-000000000002');
  if (select reponse_a from public.messages where id = '30000000-0000-4000-8000-000000000011') <> '30000000-0000-4000-8000-000000000001' then raise exception 'ÉCHEC : réponse changée après coup'; end if;
  raise notice 'OK  répondre : message lié, renvoi sans effet';
  perform public.repondre_message('30000000-0000-4000-8000-000000000012', '55555555-0000-4000-8000-000000000055', 'Ailleurs', '[]', '30000000-0000-4000-8000-000000000003'), public.repondre_message('30000000-0000-4000-8000-000000000013', '55555555-0000-4000-8000-000000000055', 'Système', '[]', '30000000-0000-4000-8000-000000000006'), public.repondre_message('30000000-0000-4000-8000-000000000014', '55555555-0000-4000-8000-000000000055', 'Soi', '[]', '30000000-0000-4000-8000-000000000014');
  if exists (select 1 from public.messages where id in ('30000000-0000-4000-8000-000000000012', '30000000-0000-4000-8000-000000000013', '30000000-0000-4000-8000-000000000014') and reponse_a is not null) then raise exception 'ÉCHEC : lien interdit'; end if;
  raise notice 'OK  répondre : jamais vers une autre conversation';
  if not public.zz_echoue('select public.repondre_message(gen_random_uuid(), ''56565656-0000-4000-8000-000000000056'', ''x'', ''[]'', ''30000000-0000-4000-8000-000000000003'')', 'YA:non_membre') then raise exception 'ÉCHEC : non membre'; end if;
  if not public.zz_echoue('update public.messages set reponse_a = null', '42501') or not public.zz_echoue('update public.messages set epingle_le = now()', '42501') then raise exception 'ÉCHEC : écriture directe'; end if;
  raise notice 'OK  répondre : réservé aux membres, aucune écriture directe';
  if not public.zz_echoue('select public.epingler_message(''30000000-0000-4000-8000-000000000001'')', '42501') then raise exception 'ÉCHEC : membre épingle'; end if;
  raise notice 'OK  épingler : refusé à un simple membre du groupe';
  if public.zz_n('55555555-0000-4000-8000-000000000055', 'epreuve') <> 1 or public.zz_n('55555555-0000-4000-8000-000000000055', 'SAMEDI rdm') <> 1 or public.zz_n('55555555-0000-4000-8000-000000000055', 'l''épreuve') <> 1 or public.zz_n('55555555-0000-4000-8000-000000000055', 'epreuve dimanche') <> 0 then raise exception 'ÉCHEC : recherche'; end if;
  raise notice 'OK  rechercher : sans accents, sans majuscules, mots dans le désordre';
  if public.zz_n('55555555-0000-4000-8000-000000000055', '100%') <> 1 or public.zz_n('55555555-0000-4000-8000-000000000055', '%%') <> 0 or public.zz_n('55555555-0000-4000-8000-000000000055', '__') <> 0 or public.zz_n('55555555-0000-4000-8000-000000000055', 'a') <> 0 or public.zz_n('55555555-0000-4000-8000-000000000055', '   ') <> 0 or public.zz_n('55555555-0000-4000-8000-000000000055', null) <> 0 then raise exception 'ÉCHEC : signes spéciaux'; end if;
  raise notice 'OK  rechercher : signes spéciaux sans effet';
  if public.zz_n('55555555-0000-4000-8000-000000000055', 'احب الهندسه') <> 1 then raise exception 'ÉCHEC : arabe'; end if;
  raise notice 'OK  rechercher : arabe avec ou sans voyelles';
  if public.zz_n('55555555-0000-4000-8000-000000000055', 'enonce serie') <> 1 or (select fichier from public.rechercher_messages('55555555-0000-4000-8000-000000000055', 'enonce')) not like 'Série%' then raise exception 'ÉCHEC : nom de fichier'; end if;
  raise notice 'OK  rechercher : nom des PDF';
  if public.zz_n('56565656-0000-4000-8000-000000000056', 'epreuve') <> 0 or public.zz_n('55555555-0000-4000-8000-000000000055', 'corrige') <> 0 or public.zz_n('55555555-0000-4000-8000-000000000055', 'ajout') <> 0 then raise exception 'ÉCHEC : fuite'; end if;
  raise notice 'OK  rechercher : rien d''une autre conversation ni d''un message supprimé';
  perform public.masquer_message('30000000-0000-4000-8000-000000000002');
  if public.zz_n('55555555-0000-4000-8000-000000000055', 'poutres') <> 0 then raise exception 'ÉCHEC : message masqué trouvé'; end if;
  raise notice 'OK  rechercher : pas les messages supprimés pour moi';
end $$;
set local request.jwt.claim.sub = '53535353-0000-4000-8000-000000000053';
do $$ begin
  if public.zz_n('55555555-0000-4000-8000-000000000055', 'epreuve') <> 0 or exists (select 1 from public.messages where id = '30000000-0000-4000-8000-000000000001') or public.zz_n('55555555-0000-4000-8000-000000000055', 'poutres') <> 1 then raise exception 'ÉCHEC : avant l''arrivée'; end if;
  perform public.repondre_message('30000000-0000-4000-8000-000000000015', '55555555-0000-4000-8000-000000000055', 'Quoi ?', '[]', '30000000-0000-4000-8000-000000000001');
  if (select reponse_a from public.messages where id = '30000000-0000-4000-8000-000000000015') is not null then raise exception 'ÉCHEC : réponse à un message invisible'; end if;
  raise notice 'OK  nouveau membre : rien de ce qui précède son arrivée';
end $$;
set local request.jwt.claim.sub = '54545454-0000-4000-8000-000000000054';
do $$ begin
  if public.zz_n('55555555-0000-4000-8000-000000000055', 'epreuve') <> 0 or not public.zz_echoue('select public.epingler_message(''30000000-0000-4000-8000-000000000001'')', 'YA:introuvable') then raise exception 'ÉCHEC : étranger'; end if;
  raise notice 'OK  étranger : ni recherche ni épingle';
end $$;
set local request.jwt.claim.sub = '51515151-0000-4000-8000-000000000051';
do $$ declare d timestamptz; begin
  d := public.epingler_message('30000000-0000-4000-8000-000000000001');
  if d is null or public.epingler_message('30000000-0000-4000-8000-000000000001') <> d or (select epingle_par from public.messages where id = '30000000-0000-4000-8000-000000000001') <> '51515151-0000-4000-8000-000000000051' then raise exception 'ÉCHEC : épingler'; end if;
  perform public.epingler_message('30000000-0000-4000-8000-000000000004'), public.epingler_message('30000000-0000-4000-8000-000000000007');
  if not public.zz_echoue('select public.epingler_message(''30000000-0000-4000-8000-000000000011'')', 'YA:epingles_trop') then raise exception 'ÉCHEC : limite'; end if;
  raise notice 'OK  épingler : organisateur, 3 au maximum';
  if not public.zz_echoue('select public.epingler_message(''30000000-0000-4000-8000-000000000005'')', 'YA:introuvable') or not public.zz_echoue('select public.epingler_message(''30000000-0000-4000-8000-000000000006'')', 'YA:introuvable') then raise exception 'ÉCHEC : supprimé ou système'; end if;
  if public.epingler_message('30000000-0000-4000-8000-000000000004', false) is not null then raise exception 'ÉCHEC : désépingler (retour)'; end if;
  if (select epingle_le from public.messages where id = '30000000-0000-4000-8000-000000000004') is not null then raise exception 'ÉCHEC : désépingler'; end if;
  perform public.supprimer_message('30000000-0000-4000-8000-000000000007'), public.epingler_message('30000000-0000-4000-8000-000000000011'), public.epingler_message('30000000-0000-4000-8000-000000000004');
  raise notice 'OK  épingler : un message supprimé libère sa place';
end $$;
reset role;
set local role anon;
do $$ begin
  if not public.zz_echoue('select * from public.rechercher_messages(''55555555-0000-4000-8000-000000000055'', ''epreuve'')', '42501') then raise exception 'ÉCHEC : visiteur'; end if;
exception when insufficient_privilege then null; end $$;
reset role;
do $$ begin
  if has_function_privilege('anon', 'public.rechercher_messages(uuid, text, timestamptz)', 'execute') or has_function_privilege('anon', 'public.epingler_message(uuid, boolean)', 'execute')
     or has_function_privilege('anon', 'public.repondre_message(uuid, uuid, text, jsonb, uuid)', 'execute') then raise exception 'ÉCHEC : visiteur'; end if;
  raise notice 'OK  visiteur : aucun accès';
  delete from public.messages where id = '30000000-0000-4000-8000-000000000001';
  if (select reponse_a from public.messages where id = '30000000-0000-4000-8000-000000000011') is not null then raise exception 'ÉCHEC : suppression du message d''origine'; end if;
  raise notice 'OK  répondre : la réponse survit au message d''origine';
end $$;
rollback;
