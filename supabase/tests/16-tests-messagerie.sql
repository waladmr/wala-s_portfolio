\set ON_ERROR_STOP 1
insert into auth.users (id, email, raw_user_meta_data) values
  ('a1a1a1a1-0000-4000-8000-000000000001', 'amel@test.local', '{"nom":"Amel Ben Ali"}'),
  ('b2b2b2b2-0000-4000-8000-000000000002', 'bilel@test.local', '{"nom":"Bilel Trabelsi"}'),
  ('c3c3c3c3-0000-4000-8000-000000000003', 'chaima@test.local', '{"nom":"Chaima"}'),
  ('d4d4d4d4-0000-4000-8000-000000000004', 'dhia@test.local', '{"nom":"Dhia"}'),
  ('e5e5e5e5-0000-4000-8000-000000000005', 'emna@test.local', '{"nom":"Emna"}'),
  ('f6f6f6f6-0000-4000-8000-000000000006', 'fares@test.local', '{"nom":"Fares Modération"}');
insert into auth.users (id, email, raw_user_meta_data)
  select ('99999999-0000-4000-8000-' || lpad(i::text, 12, '0'))::uuid, 'groupe' || i || '@test.local', jsonb_build_object('nom', 'Membre ' || i)
  from generate_series(1, 50) i;
insert into public.roles_utilisateurs (user_id, role) values ('f6f6f6f6-0000-4000-8000-000000000006', 'admin');

create function public.t_echoue(q text, attendu text) returns boolean language plpgsql as $$
begin
  execute q;
  return false;
exception when others then
  return sqlstate = attendu or position(attendu in sqlerrm) > 0;
end;
$$;
grant execute on function public.t_echoue(text, text) to anon, authenticated;

set role authenticated; set request.jwt.claim.sub = 'a1a1a1a1-0000-4000-8000-000000000001';
do $$
declare ab uuid; ab2 uuid; r jsonb;
begin
  ab := public.conversation_directe('b2b2b2b2-0000-4000-8000-000000000002');
  ab2 := public.conversation_directe('b2b2b2b2-0000-4000-8000-000000000002');
  if ab is null or ab <> ab2 then raise exception 'ÉCHEC : conversation directe dupliquée'; end if;
  perform set_config('essai.ab', ab::text, false);
  raise notice 'OK  conversation directe A–B créée une seule fois';
  if not public.t_echoue('select public.conversation_directe(''a1a1a1a1-0000-4000-8000-000000000001'')', 'YA:soi_meme') then
    raise exception 'ÉCHEC : conversation avec soi-même';
  end if;
  raise notice 'OK  conversation avec soi-même refusée';

  r := public.envoyer_message(gen_random_uuid(), ab, '  Bonjour Bilel <script>alert(1)</script>  ', '[]');
  if (select contenu from public.messages where id = (r ->> 'id')::uuid) <> 'Bonjour Bilel <script>alert(1)</script>' then
    raise exception 'ÉCHEC : contenu modifié';
  end if;
  perform set_config('essai.m1', r ->> 'id', false);
  raise notice 'OK  message A → B envoyé et conservé tel quel (affiché en texte brut)';
  if (public.envoyer_message((r ->> 'id')::uuid, ab, 'Bonjour Bilel', '[]') ->> 'id') <> r ->> 'id'
     or (select count(*) from public.messages where conversation_id = ab) <> 1 then
    raise exception 'ÉCHEC : nouvel essai dupliqué';
  end if;
  raise notice 'OK  nouvel essai du même message : aucun doublon';

  if not public.t_echoue(format('select public.envoyer_message(gen_random_uuid(), %L, %L)', ab, '   '), 'YA:vide') then raise exception 'ÉCHEC : message vide accepté'; end if;
  if not public.t_echoue(format('select public.envoyer_message(gen_random_uuid(), %L, %L)', ab, repeat('x', 2001)), 'YA:trop_long') then
    raise exception 'ÉCHEC : 2001 caractères acceptés';
  end if;
  raise notice 'OK  message vide et message de 2001 caractères refusés';

  if not public.t_echoue(format('insert into public.messages (conversation_id, auteur_id, contenu) values (%L, %L, %L)', ab, 'b2b2b2b2-0000-4000-8000-000000000002', 'faux'), '42501')
     or not public.t_echoue(format('insert into public.messages (conversation_id, type, contenu) values (%L, %L, %L)', ab, 'systeme', '{}'), '42501') then
    raise exception 'ÉCHEC : insertion directe de message';
  end if;
  raise notice 'OK  insertion directe impossible (ni au nom de B, ni message système)';
  if not public.t_echoue(format('insert into public.conversation_membres (conversation_id, user_id) values (%L, %L)', ab, 'c3c3c3c3-0000-4000-8000-000000000003'), '42501')
     or not public.t_echoue('update public.conversation_membres set lu_le = now() where user_id = ''b2b2b2b2-0000-4000-8000-000000000002''', '42501')
     or not public.t_echoue('insert into public.conversations (type, cle_directe) values (''direct'', ''x'')', '42501') then
    raise exception 'ÉCHEC : écriture directe dans les conversations';
  end if;
  raise notice 'OK  A ne peut ni créer de conversation à la main, ni ajouter quelqu''un, ni modifier la lecture de B';
  if not public.t_echoue('select public.envoyer_message(gen_random_uuid(), ''00000000-0000-4000-8000-000000000000'', ''x'')', 'YA:non_membre') then
    raise exception 'ÉCHEC : conversation inexistante';
  end if;
  raise notice 'OK  conversation inexistante : refusée proprement';
end $$;

set request.jwt.claim.sub = 'b2b2b2b2-0000-4000-8000-000000000002';
do $$
declare ab uuid := current_setting('essai.ab')::uuid; m1 uuid := current_setting('essai.m1')::uuid;
begin
  if public.conversation_directe('a1a1a1a1-0000-4000-8000-000000000001') <> ab then raise exception 'ÉCHEC : B crée un doublon'; end if;
  raise notice 'OK  B → A retrouve la même conversation';
  if public.messages_non_lus() <> 1 or (select non_lus from public.mes_conversations() where id = ab) <> 1 then raise exception 'ÉCHEC : compteur de non lus'; end if;
  perform public.marquer_lu(ab);
  if public.messages_non_lus() <> 0 then raise exception 'ÉCHEC : non lus après lecture'; end if;
  raise notice 'OK  non lus : 1, puis 0 après lecture';
  if not public.t_echoue(format('select public.modifier_message(%L, %L)', m1, 'piraté'), 'YA:droits')
     or not public.t_echoue(format('update public.messages set contenu = %L where id = %L', 'piraté', m1), '42501')
     or not public.t_echoue(format('delete from public.messages where id = %L', m1), '42501')
     or not public.t_echoue(format('select public.supprimer_message(%L)', m1), 'YA:droits') then
    raise exception 'ÉCHEC : B modifie le message de A';
  end if;
  raise notice 'OK  B ne peut ni modifier ni supprimer le message de A';
  perform public.envoyer_message(gen_random_uuid(), ab, 'Salut Amel', '[]');
  raise notice 'OK  réponse B → A';
  update public.profils set desactive_le = now() where id = auth.uid();
  if (select desactive_le from public.profils where id = auth.uid()) is not null then raise exception 'ÉCHEC : étudiant se désactive lui-même'; end if;
  raise notice 'OK  un étudiant ne peut pas changer son statut de compte';
  insert into public.blocages (bloqueur_id, bloque_id) values (auth.uid(), 'a1a1a1a1-0000-4000-8000-000000000001');
  if not public.t_echoue('insert into public.blocages (bloqueur_id, bloque_id) values (''a1a1a1a1-0000-4000-8000-000000000001'', ''c3c3c3c3-0000-4000-8000-000000000003'')', '42501') then
    raise exception 'ÉCHEC : blocage au nom d''un autre';
  end if;
end $$;

set request.jwt.claim.sub = 'a1a1a1a1-0000-4000-8000-000000000001';
do $$
begin
  if not public.t_echoue(format('select public.envoyer_message(gen_random_uuid(), %L, %L)', current_setting('essai.ab'), 'Tu es là ?'), 'YA:bloque') then
    raise exception 'ÉCHEC : envoi malgré le blocage';
  end if;
  if exists (select 1 from public.chercher_membres('bilel')) then raise exception 'ÉCHEC : compte bloquant visible dans la recherche'; end if;
  raise notice 'OK  blocage : envoi refusé et compte absent de la recherche';
end $$;

set request.jwt.claim.sub = 'b2b2b2b2-0000-4000-8000-000000000002';
delete from public.blocages where bloque_id = 'a1a1a1a1-0000-4000-8000-000000000001';
update public.profils set messagerie_cachee = true where id = auth.uid();

set request.jwt.claim.sub = 'a1a1a1a1-0000-4000-8000-000000000001';
do $$
begin
  if exists (select 1 from public.chercher_membres('bilel')) then raise exception 'ÉCHEC : compte caché visible'; end if;
  raise notice 'OK  « Ne pas apparaître dans la recherche » respecté';
end $$;

set request.jwt.claim.sub = 'f6f6f6f6-0000-4000-8000-000000000006';
do $$
begin
  if not exists (select 1 from public.chercher_membres('bilel')) then raise exception 'ÉCHEC : l''admin ne trouve pas un compte caché'; end if;
  raise notice 'OK  admin : trouve aussi les comptes qui ne veulent pas apparaître dans la recherche';
end $$;

set request.jwt.claim.sub = 'c3c3c3c3-0000-4000-8000-000000000003';
do $$
begin
  if public.t_echoue('select public.msg_est_admin()', '42501') = false then raise exception 'ÉCHEC : fonction interne appelable'; end if;
  raise notice 'OK  la vérification du rôle admin n''est pas appelable par un étudiant';
end $$;

set request.jwt.claim.sub = 'b2b2b2b2-0000-4000-8000-000000000002';
update public.profils set messagerie_cachee = false where id = auth.uid();

set request.jwt.claim.sub = 'a1a1a1a1-0000-4000-8000-000000000001';
do $$
declare r record;
begin
  select * into r from public.chercher_membres('bil');
  if r.id is distinct from 'b2b2b2b2-0000-4000-8000-000000000002'::uuid or r.nom <> 'Bilel Trabelsi' then raise exception 'ÉCHEC : recherche'; end if;
  if pg_get_function_result('public.chercher_membres(text)'::regprocedure) <> 'TABLE(id uuid, nom text, photo text)' then raise exception 'ÉCHEC : colonnes de la recherche'; end if;
  if exists (select 1 from public.chercher_membres('b')) or exists (select 1 from public.chercher_membres('amel')) or exists (select 1 from public.chercher_membres('%%')) then
    raise exception 'ÉCHEC : recherche trop large';
  end if;
  raise notice 'OK  recherche : identifiant, nom et photo seulement ; 2 caractères minimum ; ni soi-même ni jokers';
end $$;

set request.jwt.claim.sub = 'c3c3c3c3-0000-4000-8000-000000000003';
do $$
declare ab uuid := current_setting('essai.ab')::uuid;
begin
  if exists (select 1 from public.conversations) or exists (select 1 from public.messages) or exists (select 1 from public.conversation_membres)
     or exists (select 1 from public.mes_conversations()) or exists (select 1 from public.membres_conversation(ab)) then
    raise exception 'ÉCHEC : C voit la conversation de A et B';
  end if;
  if not public.t_echoue(format('select public.envoyer_message(gen_random_uuid(), %L, %L)', ab, 'intrus'), 'YA:non_membre')
     or not public.t_echoue(format('select public.signaler_message(%L, %L)', current_setting('essai.m1'), 'spam'), 'YA:non_membre') then
    raise exception 'ÉCHEC : C agit dans la conversation de A et B';
  end if;
  raise notice 'OK  C (hors conversation) ne voit rien et ne peut rien envoyer';
end $$;

reset request.jwt.claim.sub;
set role anon;
do $$
begin
  if not public.t_echoue('select count(*) from public.messages', '42501') or not public.t_echoue('select count(*) from public.conversations', '42501')
     or not public.t_echoue('select * from public.mes_conversations()', '42501') or not public.t_echoue('select * from public.chercher_membres(''bilel'')', '42501')
     or not public.t_echoue('select public.conversation_directe(''b2b2b2b2-0000-4000-8000-000000000002'')', '42501') then
    raise exception 'ÉCHEC : accès sans compte';
  end if;
  raise notice 'OK  visiteur sans compte : aucun accès';
end $$;
reset role;

set role authenticated; set request.jwt.claim.sub = 'b2b2b2b2-0000-4000-8000-000000000002';
do $$
begin
  perform public.signaler_message(current_setting('essai.m1')::uuid, 'harcelement', 'test');
  if not public.t_echoue(format('select public.admin_contexte_signalement(%s)', (select id from public.message_signalements limit 1)), '42501')
     or not public.t_echoue('select public.admin_desactiver_compte(''a1a1a1a1-0000-4000-8000-000000000001'', true)', '42501') then
    raise exception 'ÉCHEC : étudiant accède à la modération';
  end if;
  raise notice 'OK  signalement enregistré ; un étudiant n''accède ni au contexte ni à la désactivation';
end $$;

set request.jwt.claim.sub = 'f6f6f6f6-0000-4000-8000-000000000006';
do $$
declare r jsonb; sid bigint;
begin
  if exists (select 1 from public.messages) or exists (select 1 from public.conversations) then raise exception 'ÉCHEC : l''admin lit les messages privés'; end if;
  select id into sid from public.admin_signalements_messages() limit 1;
  if sid is null then raise exception 'ÉCHEC : liste des signalements'; end if;
  r := public.admin_contexte_signalement(sid);
  if not exists (select 1 from jsonb_array_elements(r -> 'contexte') e where (e ->> 'signale')::boolean and e ->> 'contenu' like 'Bonjour Bilel%') then
    raise exception 'ÉCHEC : contexte du signalement %', r;
  end if;
  if (select count(*) from public.journal_moderation where signalement_id = sid and action = 'consultation') <> 1 then raise exception 'ÉCHEC : consultation non journalisée'; end if;
  perform public.admin_traiter_signalement(sid, 'traite');
  raise notice 'OK  admin : pas d''accès libre aux messages ; consultation d''un signalement limitée et journalisée';
  perform public.admin_desactiver_compte('c3c3c3c3-0000-4000-8000-000000000003', true);
end $$;

set request.jwt.claim.sub = 'c3c3c3c3-0000-4000-8000-000000000003';
do $$
begin
  if not public.t_echoue('select public.conversation_directe(''a1a1a1a1-0000-4000-8000-000000000001'')', 'YA:desactive') then raise exception 'ÉCHEC : compte désactivé actif'; end if;
end $$;
set request.jwt.claim.sub = 'a1a1a1a1-0000-4000-8000-000000000001';
do $$
begin
  if exists (select 1 from public.chercher_membres('chaima')) then raise exception 'ÉCHEC : compte désactivé dans la recherche'; end if;
  if not public.t_echoue('select public.conversation_directe(''c3c3c3c3-0000-4000-8000-000000000003'')', 'YA:introuvable') then raise exception 'ÉCHEC : conversation avec un compte désactivé'; end if;
  raise notice 'OK  compte désactivé : ne peut plus écrire, introuvable, aucune conversation possible';
end $$;
set request.jwt.claim.sub = 'f6f6f6f6-0000-4000-8000-000000000006';
select public.admin_desactiver_compte('c3c3c3c3-0000-4000-8000-000000000003', false);

set request.jwt.claim.sub = 'a1a1a1a1-0000-4000-8000-000000000001';
do $$
declare g uuid;
begin
  g := public.creer_groupe('Révisions RDM', array['b2b2b2b2-0000-4000-8000-000000000002', 'c3c3c3c3-0000-4000-8000-000000000003']::uuid[]);
  perform set_config('essai.g', g::text, false);
  perform public.envoyer_message(gen_random_uuid(), g, 'Avant l''arrivée de Dhia', '[]');
  if (select role from public.conversation_membres where conversation_id = g and user_id = auth.uid()) <> 'proprietaire'
     or (select membres from public.mes_conversations() where id = g) <> 3 then
    raise exception 'ÉCHEC : création du groupe';
  end if;
  raise notice 'OK  groupe créé avec 3 membres, A propriétaire';
  if not public.t_echoue(format('select public.creer_groupe(%L, %L::uuid[])', 'Trop grand',
       (select array_agg(('99999999-0000-4000-8000-' || lpad(i::text, 12, '0'))::uuid) from generate_series(1, 50) i)), 'YA:groupe_plein') then
    raise exception 'ÉCHEC : groupe de 51 membres';
  end if;
  raise notice 'OK  limite de 50 membres respectée';
end $$;

set request.jwt.claim.sub = 'c3c3c3c3-0000-4000-8000-000000000003';
do $$
declare g uuid := current_setting('essai.g')::uuid;
begin
  if not public.t_echoue(format('select public.ajouter_membres(%L, array[%L]::uuid[])', g, 'd4d4d4d4-0000-4000-8000-000000000004'), 'YA:droits')
     or not public.t_echoue(format('select public.renommer_groupe(%L, %L)', g, 'Pirate'), 'YA:droits')
     or not public.t_echoue(format('select public.changer_role(%L, %L, %L)', g, 'c3c3c3c3-0000-4000-8000-000000000003', 'admin'), 'YA:droits')
     or not public.t_echoue(format('select public.retirer_membre(%L, %L)', g, 'b2b2b2b2-0000-4000-8000-000000000002'), 'YA:droits') then
    raise exception 'ÉCHEC : un membre simple gère le groupe';
  end if;
  raise notice 'OK  membre simple : ni ajout, ni retrait, ni renommage, ni promotion';
end $$;

set request.jwt.claim.sub = 'a1a1a1a1-0000-4000-8000-000000000001';
do $$
declare g uuid := current_setting('essai.g')::uuid;
begin
  perform public.ajouter_membres(g, array['d4d4d4d4-0000-4000-8000-000000000004']::uuid[]);
  perform public.retirer_membre(g, 'c3c3c3c3-0000-4000-8000-000000000003');
end $$;

set request.jwt.claim.sub = 'd4d4d4d4-0000-4000-8000-000000000004';
do $$
declare g uuid := current_setting('essai.g')::uuid;
begin
  if exists (select 1 from public.messages where conversation_id = g and type <> 'systeme') then raise exception 'ÉCHEC : le nouveau membre voit l''historique'; end if;
  if not exists (select 1 from public.messages where conversation_id = g and type = 'systeme') then raise exception 'ÉCHEC : annonce d''arrivée invisible'; end if;
  raise notice 'OK  nouveau membre : ne voit pas les messages d''avant son arrivée';
end $$;

set request.jwt.claim.sub = 'c3c3c3c3-0000-4000-8000-000000000003';
do $$
declare g uuid := current_setting('essai.g')::uuid;
begin
  if exists (select 1 from public.messages where conversation_id = g) or exists (select 1 from public.conversations where id = g) then raise exception 'ÉCHEC : membre retiré voit le groupe'; end if;
  if not public.t_echoue(format('select public.envoyer_message(gen_random_uuid(), %L, %L)', g, 'encore là'), 'YA:non_membre') then raise exception 'ÉCHEC : membre retiré écrit'; end if;
  raise notice 'OK  membre retiré : plus aucun accès au groupe';
end $$;

set request.jwt.claim.sub = 'a1a1a1a1-0000-4000-8000-000000000001';
select public.quitter_groupe(current_setting('essai.g')::uuid);
set request.jwt.claim.sub = 'b2b2b2b2-0000-4000-8000-000000000002';
do $$
begin
  if (select role from public.conversation_membres where conversation_id = current_setting('essai.g')::uuid and user_id = auth.uid()) <> 'proprietaire' then
    raise exception 'ÉCHEC : propriété non transférée';
  end if;
  raise notice 'OK  le propriétaire part : la propriété passe au membre le plus ancien';
end $$;

set request.jwt.claim.sub = 'a1a1a1a1-0000-4000-8000-000000000001';
do $$
declare ab uuid := current_setting('essai.ab')::uuid; ad uuid; mid uuid := gen_random_uuid(); m2 uuid := gen_random_uuid(); m3 uuid := gen_random_uuid(); ch text; ch2 text; ch3 text;
begin
  ch := ab || '/' || mid || '/' || gen_random_uuid() || '.webp';
  insert into storage.objects (bucket_id, name, owner_id, metadata) values ('chat-pieces', ch, auth.uid()::text, '{"size": 120000, "mimetype": "image/webp"}');
  if not public.t_echoue(format('insert into storage.objects (bucket_id, name, owner_id) values (%L, %L, %L)', 'chat-pieces', ab || '/' || mid || '/schema.svg', auth.uid()), '42501') then
    raise exception 'ÉCHEC : SVG déposé';
  end if;
  perform public.envoyer_message(mid, ab, 'Voici le schéma', jsonb_build_array(jsonb_build_object('chemin', ch, 'largeur', 1200, 'hauteur', 800)));
  if (select type from public.messages where id = mid) <> 'image' or (select count(*) from public.message_pieces where message_id = mid) <> 1 then raise exception 'ÉCHEC : message avec image'; end if;
  perform set_config('essai.ch', ch, false); perform set_config('essai.mid', mid::text, false);
  raise notice 'OK  image déposée dans sa conversation puis envoyée avec une légende';
  if not public.t_echoue(format('select public.envoyer_message(gen_random_uuid(), %L, %L, %L::jsonb)', ab, '', '[{},{},{},{},{}]'), 'YA:trop_images') then raise exception 'ÉCHEC : 5 images'; end if;
  raise notice 'OK  cinquième image refusée';
  ad := public.conversation_directe('d4d4d4d4-0000-4000-8000-000000000004');
  ch2 := ad || '/' || m2 || '/' || gen_random_uuid() || '.webp';
  insert into storage.objects (bucket_id, name, owner_id, metadata) values ('chat-pieces', ch2, auth.uid()::text, '{"size": 1000, "mimetype": "image/webp"}');
  if not public.t_echoue(format('select public.envoyer_message(%L, %L, %L, %L::jsonb)', m2, ab, '', jsonb_build_array(jsonb_build_object('chemin', ch2))), 'YA:piece_invalide')
     or not public.t_echoue(format('select public.envoyer_message(%L, %L, %L, %L::jsonb)', m3, ab, '', jsonb_build_array(jsonb_build_object('chemin', ab || '/' || m3 || '/' || gen_random_uuid() || '.png'))), 'YA:piece_invalide') then
    raise exception 'ÉCHEC : image d''une autre conversation ou absente';
  end if;
  raise notice 'OK  image d''une autre conversation ou jamais déposée : refusée';
  ch3 := ab || '/' || m3 || '/' || gen_random_uuid() || '.png';
  insert into storage.objects (bucket_id, name, owner_id, metadata) values ('chat-pieces', ch3, auth.uid()::text, '{"size": 6000000, "mimetype": "text/html"}');
  if not public.t_echoue(format('select public.envoyer_message(%L, %L, %L, %L::jsonb)', m3, ab, '', jsonb_build_array(jsonb_build_object('chemin', ch3))), 'YA:piece_invalide') then
    raise exception 'ÉCHEC : fichier trop lourd ou HTML accepté';
  end if;
  raise notice 'OK  fichier de plus de 5 Mo ou qui n''est pas une image : refusé';
end $$;

set request.jwt.claim.sub = 'c3c3c3c3-0000-4000-8000-000000000003';
do $$
begin
  if exists (select 1 from storage.objects where bucket_id = 'chat-pieces') then raise exception 'ÉCHEC : C voit les images de A et B'; end if;
  if not public.t_echoue(format('insert into storage.objects (bucket_id, name, owner_id) values (%L, %L, %L)', 'chat-pieces',
       current_setting('essai.ab') || '/' || gen_random_uuid() || '/' || gen_random_uuid() || '.webp', auth.uid()), '42501') then
    raise exception 'ÉCHEC : C dépose dans la conversation de A et B';
  end if;
  raise notice 'OK  hors conversation : ni lecture ni dépôt d''image (même avec le chemin)';
end $$;

set request.jwt.claim.sub = 'b2b2b2b2-0000-4000-8000-000000000002';
do $$
begin
  if not exists (select 1 from storage.objects where name = current_setting('essai.ch')) then raise exception 'ÉCHEC : B ne voit pas l''image'; end if;
  raise notice 'OK  B voit l''image reçue';
end $$;

set request.jwt.claim.sub = 'a1a1a1a1-0000-4000-8000-000000000001';
do $$
declare chemins text[]; n integer;
begin
  chemins := public.supprimer_message(current_setting('essai.mid')::uuid);
  if chemins <> array[current_setting('essai.ch')] then raise exception 'ÉCHEC : chemins à effacer'; end if;
  if (select contenu from public.messages where id = current_setting('essai.mid')::uuid) <> '' then raise exception 'ÉCHEC : texte conservé après suppression'; end if;
  delete from storage.objects where name = current_setting('essai.ch'); get diagnostics n = row_count;
  if n <> 1 then raise exception 'ÉCHEC : l''auteur ne peut pas effacer son image'; end if;
  raise notice 'OK  message supprimé : texte effacé, image effaçable par son auteur';
end $$;

set request.jwt.claim.sub = 'e5e5e5e5-0000-4000-8000-000000000005';
do $$
declare ea uuid := public.conversation_directe('a1a1a1a1-0000-4000-8000-000000000001'); i integer;
begin
  for i in 1..20 loop perform public.envoyer_message(gen_random_uuid(), ea, 'message ' || i, '[]'); end loop;
  if not public.t_echoue(format('select public.envoyer_message(gen_random_uuid(), %L, %L)', ea, 'un de trop'), 'YA:debit') then raise exception 'ÉCHEC : limite de débit'; end if;
  raise notice 'OK  limite de débit : 21e message en une minute refusé';
end $$;

reset role; reset request.jwt.claim.sub;
drop function public.t_echoue(text, text);
