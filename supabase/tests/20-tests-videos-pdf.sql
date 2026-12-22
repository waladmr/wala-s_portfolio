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

create function public.t_piece(c uuid, m uuid, ext text, mime text, taille bigint) returns text language plpgsql as $$
declare ch text := c || '/' || m || '/' || gen_random_uuid() || '.' || ext;
begin
  insert into storage.objects (bucket_id, name, owner_id, metadata) values ('chat-pieces', ch, auth.uid()::text, jsonb_build_object('size', taille, 'mimetype', mime));
  return ch;
end;
$$;
grant execute on function public.t_piece(uuid, uuid, text, text, bigint) to authenticated;

set role authenticated; set request.jwt.claim.sub = 'd4d4d4d4-0000-4000-8000-000000000004';
do $$
declare c uuid := public.conversation_directe('b2b2b2b2-0000-4000-8000-000000000002'); m uuid; ch text; r record; v text := 'data:image/webp;base64,' || repeat('QUJD', 20);
begin
  m := gen_random_uuid(); ch := public.t_piece(c, m, 'mp4', 'video/mp4', 9000000);
  if not public.t_echoue(format('select public.envoyer_message(%L, %L, %L, %L::jsonb)', m, c, '', jsonb_build_array(jsonb_build_object('chemin', ch, 'duree', 9000, 'vignette', 'https://pirate.example/x.png'))), 'YA:fichier')
     or not public.t_echoue(format('select public.envoyer_message(%L, %L, %L, %L::jsonb)', m, c, '', jsonb_build_array(jsonb_build_object('chemin', ch, 'duree', 900000))), 'YA:fichier') then
    raise exception 'ÉCHEC : vignette externe ou vidéo trop longue acceptée';
  end if;
  raise notice 'OK  vidéo : 3 minutes au plus, vignette contrôlée';
  perform public.envoyer_message(m, c, 'Essai de traction', jsonb_build_array(jsonb_build_object('chemin', ch, 'duree', 9000, 'vignette', v, 'largeur', 640, 'hauteur', 360)));
  select x.type, x.contenu, p.duree, p.vignette, p.largeur into r from public.messages x join public.message_pieces p on p.message_id = x.id where x.id = m;
  if r.type <> 'video' or r.contenu <> 'Essai de traction' or r.duree <> 9000 or r.vignette <> v or r.largeur <> 640 then raise exception 'ÉCHEC : vidéo %', r; end if;
  perform set_config('essai.video', ch, false);
  raise notice 'OK  vidéo envoyée avec sa légende';

  m := gen_random_uuid(); ch := public.t_piece(c, m, 'pdf', 'application/pdf', 300000);
  if not public.t_echoue(format('select public.envoyer_message(%L, %L, %L, %L::jsonb)', m, c, '', jsonb_build_array(jsonb_build_object('chemin', ch))), 'YA:fichier') then raise exception 'ÉCHEC : PDF sans nom'; end if;
  perform public.envoyer_message(m, c, '', jsonb_build_array(jsonb_build_object('chemin', ch, 'nom', 'TD3 / flexion<b>.pdf')));
  select x.type, p.nom, p.taille into r from public.messages x join public.message_pieces p on p.message_id = x.id where x.id = m;
  if r.type <> 'fichier' or r.nom ~ '[/<>]' or r.nom not like 'TD3%.pdf' or r.taille <> 300000 then raise exception 'ÉCHEC : PDF %', r; end if;
  raise notice 'OK  PDF envoyé, nom de fichier nettoyé';

  m := gen_random_uuid(); ch := public.t_piece(c, m, 'pdf', 'text/html', 3000);
  if not public.t_echoue(format('select public.envoyer_message(%L, %L, %L, %L::jsonb)', m, c, '', jsonb_build_array(jsonb_build_object('chemin', ch, 'nom', 'x.pdf'))), 'YA:fichier') then raise exception 'ÉCHEC : HTML en PDF'; end if;
  m := gen_random_uuid(); ch := public.t_piece(c, m, 'pdf', 'application/pdf', 16000000);
  if not public.t_echoue(format('select public.envoyer_message(%L, %L, %L, %L::jsonb)', m, c, '', jsonb_build_array(jsonb_build_object('chemin', ch, 'nom', 'x.pdf'))), 'YA:fichier') then raise exception 'ÉCHEC : PDF de 16 Mo'; end if;
  m := gen_random_uuid(); ch := public.t_piece(c, m, 'mp4', 'video/mp4', 27000000);
  if not public.t_echoue(format('select public.envoyer_message(%L, %L, %L, %L::jsonb)', m, c, '', jsonb_build_array(jsonb_build_object('chemin', ch, 'duree', 9000))), 'YA:fichier') then raise exception 'ÉCHEC : vidéo de 27 Mo'; end if;
  m := gen_random_uuid(); ch := public.t_piece(c, m, 'webp', 'image/webp', 6000000);
  if not public.t_echoue(format('select public.envoyer_message(%L, %L, %L, %L::jsonb)', m, c, '', jsonb_build_array(jsonb_build_object('chemin', ch))), 'YA:piece_invalide') then raise exception 'ÉCHEC : image de 6 Mo'; end if;
  raise notice 'OK  faux PDF, PDF, vidéo et image trop lourds refusés';
  begin
    ch := public.t_piece(c, gen_random_uuid(), 'exe', 'application/pdf', 10);
    raise exception 'ÉCHEC : extension interdite déposée';
  exception when insufficient_privilege then
    raise notice 'OK  autre type de fichier : dépôt impossible';
  end;
end $$;

do $$
declare c uuid := public.conversation_directe('b2b2b2b2-0000-4000-8000-000000000002'); m uuid := gen_random_uuid(); ch text; i integer;
begin
  ch := public.t_piece(c, m, 'webm', 'audio/webm', 5000);
  perform public.envoyer_message(m, c, '', jsonb_build_array(jsonb_build_object('chemin', ch, 'duree', 1500, 'onde', '12345678')));
  m := gen_random_uuid(); ch := public.t_piece(c, m, 'webmv', 'video/webm', 5000);
  perform public.envoyer_message(m, c, '', jsonb_build_array(jsonb_build_object('chemin', ch, 'duree', 1500)));
  perform set_config('essai.vid', m::text, false); perform set_config('essai.vidch', ch, false);
  raise notice 'OK  vocaux toujours acceptés, vidéo WebM reconnue';
  begin
    for i in 1..9 loop perform public.t_piece(c, gen_random_uuid(), 'mp4', 'video/mp4', 26000000); end loop;
    raise exception 'ÉCHEC : plus de 200 Mo déposés en un jour';
  exception when insufficient_privilege then
    raise notice 'OK  200 Mo par jour et par personne au plus';
  end;
end $$;
set request.jwt.claim.sub = 'b2b2b2b2-0000-4000-8000-000000000002';
do $$
begin
  if (select count(*) from storage.objects where bucket_id = 'chat-pieces' and name in (current_setting('essai.video'), current_setting('essai.vidch'))) <> 2
     or not exists (select 1 from public.message_pieces where mime = 'application/pdf') then raise exception 'ÉCHEC : le destinataire ne voit pas les fichiers'; end if;
  raise notice 'OK  vidéos et PDF accessibles au destinataire';
end $$;
set request.jwt.claim.sub = 'c3c3c3c3-0000-4000-8000-000000000003';
do $$
begin
  if exists (select 1 from storage.objects where bucket_id = 'chat-pieces' and name ~ '\.(mp4|pdf|webmv)$') or exists (select 1 from public.message_pieces where mime = 'application/pdf') then raise exception 'ÉCHEC : fichiers visibles par un tiers'; end if;
  raise notice 'OK  vidéos et PDF invisibles hors de la conversation';
end $$;
reset role; reset request.jwt.claim.sub;
drop function public.t_piece(uuid, uuid, text, text, bigint);
drop function public.t_echoue(text, text);
