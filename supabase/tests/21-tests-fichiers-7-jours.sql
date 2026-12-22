\set ON_ERROR_STOP 1
do $$
declare c uuid; m uuid; k text; auteur uuid := 'd4d4d4d4-0000-4000-8000-000000000004'; ages text[] := array['recent', 'vieux', 'signale', 'orphelin', 'orphelin_recent'];
begin
  select id into c from public.conversations where cle_directe = least(auteur, 'b2b2b2b2-0000-4000-8000-000000000002')::text || ':' || greatest(auteur, 'b2b2b2b2-0000-4000-8000-000000000002')::text;
  foreach k in array ages loop
    m := gen_random_uuid();
    insert into storage.objects (bucket_id, name, owner_id, metadata, created_at) values ('chat-pieces', c || '/' || m || '/' || k || '.webp', auteur::text, '{"size": 1000}',
      now() - case k when 'recent' then interval '6 days' when 'orphelin' then interval '2 days' when 'orphelin_recent' then interval '2 hours' else interval '8 days' end);
    perform set_config('essai.' || k, c || '/' || m || '/' || k || '.webp', false);
    if k not like 'orphelin%' then
      insert into public.messages (id, conversation_id, auteur_id, type, contenu, cree_le) values (m, c, auteur, 'image', 'Texte gardé ' || k, now() - case k when 'recent' then interval '6 days' else interval '8 days' end);
      insert into public.message_pieces (message_id, conversation_id, auteur_id, chemin, mime, taille, cree_le) values (m, c, auteur, c || '/' || m || '/' || k || '.webp', 'image/webp', 1000, now() - case k when 'recent' then interval '6 days' else interval '8 days' end);
      if k = 'signale' then insert into public.message_signalements (message_id, auteur_id, raison) values (m, 'b2b2b2b2-0000-4000-8000-000000000002', 'spam'); end if;
    end if;
  end loop;
  update public.conversation_membres set rejoint_le = now() - interval '30 days' where conversation_id = c;
  if public.piece_a_effacer(current_setting('essai.recent')) or not public.piece_a_effacer(current_setting('essai.vieux')) then raise exception 'ÉCHEC : seuil de 7 jours'; end if;
  raise notice 'OK  fichier de 6 jours gardé, fichier de 8 jours à effacer';
  if public.piece_a_effacer(current_setting('essai.signale')) then raise exception 'ÉCHEC : preuve de signalement effacée'; end if;
  raise notice 'OK  fichier signalé : gardé tant que le signalement est ouvert';
  if not public.piece_a_effacer(current_setting('essai.orphelin')) or public.piece_a_effacer(current_setting('essai.orphelin_recent')) then raise exception 'ÉCHEC : fichiers sans message'; end if;
  raise notice 'OK  fichier jamais envoyé : à effacer après un jour';
end $$;

set role authenticated; set request.jwt.claim.sub = 'b2b2b2b2-0000-4000-8000-000000000002';
do $$
begin
  if not exists (select 1 from storage.objects where name = current_setting('essai.recent')) then raise exception 'ÉCHEC : fichier récent invisible'; end if;
  if exists (select 1 from storage.objects where name in (current_setting('essai.vieux'), current_setting('essai.signale'))) then raise exception 'ÉCHEC : fichier expiré encore lisible'; end if;
  if (select count(*) from public.messages where contenu like 'Texte gardé%') <> 3 then raise exception 'ÉCHEC : textes perdus'; end if;
  raise notice 'OK  après 7 jours : fichier illisible, texte du message conservé';
  begin perform public.nettoyer_fichiers(); raise exception 'ÉCHEC : nettoyage lancé par un étudiant';
  exception when insufficient_privilege then raise notice 'OK  un étudiant ne peut pas lancer le nettoyage'; end;
end $$;
reset role; reset request.jwt.claim.sub;

set role anon;
do $$
declare n integer;
begin
  if exists (select 1 from storage.objects where bucket_id = 'chat-pieces') then raise exception 'ÉCHEC : visiteur voit des fichiers'; end if;
  delete from storage.objects where bucket_id = 'chat-pieces'; get diagnostics n = row_count;
  if n <> 0 then raise exception 'ÉCHEC : visiteur efface hors nettoyage'; end if;
  raise notice 'OK  visiteur : ne voit et n''efface rien';
  perform set_config('storage.operation', 'storage.object.delete_many', true);
  delete from storage.objects where bucket_id = 'chat-pieces' and name in (current_setting('essai.recent'), current_setting('essai.vieux'), current_setting('essai.signale'), current_setting('essai.orphelin'), current_setting('essai.orphelin_recent'));
  get diagnostics n = row_count;
  if n <> 2 then raise exception 'ÉCHEC : % fichiers effacés au lieu de 2', n; end if;
  raise notice 'OK  nettoyage : efface seulement les fichiers expirés';
end $$;
reset role;

do $$
begin
  perform public.nettoyer_fichiers();
  if (select efface_le from public.message_pieces where chemin = current_setting('essai.vieux')) is null or (select efface_le from public.message_pieces where chemin = current_setting('essai.recent')) is not null then raise exception 'ÉCHEC : marquage'; end if;
  if not exists (select 1 from public.messages where contenu = 'Texte gardé vieux') then raise exception 'ÉCHEC : message supprimé'; end if;
  raise notice 'OK  message conservé, fichier marqué comme effacé';
end $$;
