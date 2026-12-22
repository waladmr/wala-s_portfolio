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
declare db uuid := public.conversation_directe('b2b2b2b2-0000-4000-8000-000000000002'); m uuid := gen_random_uuid(); m2 uuid := gen_random_uuid(); m3 uuid := gen_random_uuid(); ch text; ch2 text; ch3 text; r record;
begin
  ch := db || '/' || m || '/' || gen_random_uuid() || '.webm';
  insert into storage.objects (bucket_id, name, owner_id, metadata) values ('chat-pieces', ch, auth.uid()::text, '{"size": 48000, "mimetype": "audio/webm"}');
  if not public.t_echoue(format('select public.envoyer_message(%L, %L, %L, %L::jsonb)', m, db, '', jsonb_build_array(jsonb_build_object('chemin', ch, 'duree', 999999, 'onde', '123'))), 'YA:vocal')
     or not public.t_echoue(format('select public.envoyer_message(%L, %L, %L, %L::jsonb)', m, db, '', jsonb_build_array(jsonb_build_object('chemin', ch, 'duree', 4200, 'onde', '<b>'))), 'YA:vocal')
     or not public.t_echoue(format('select public.envoyer_message(%L, %L, %L, %L::jsonb)', m, db, '', jsonb_build_array(jsonb_build_object('chemin', ch))), 'YA:vocal') then
    raise exception 'ÉCHEC : durée ou forme d''onde invalide acceptée';
  end if;
  raise notice 'OK  vocal : durée de 3 minutes au plus, forme d''onde contrôlée';
  perform public.envoyer_message(m, db, '', jsonb_build_array(jsonb_build_object('chemin', ch, 'duree', 4200, 'onde', '0123456789')));
  select x.type, p.duree, p.onde, p.mime into r from public.messages x join public.message_pieces p on p.message_id = x.id where x.id = m;
  if r.type <> 'audio' or r.duree <> 4200 or r.onde <> '0123456789' or r.mime <> 'audio/webm' then raise exception 'ÉCHEC : vocal mal enregistré'; end if;
  perform set_config('essai.vocal', ch, false); perform set_config('essai.mvocal', m::text, false);
  raise notice 'OK  vocal envoyé avec sa durée';
  ch2 := db || '/' || m2 || '/' || gen_random_uuid() || '.webm';
  insert into storage.objects (bucket_id, name, owner_id, metadata) values ('chat-pieces', ch2, auth.uid()::text, '{"size": 48000, "mimetype": "text/html"}');
  if not public.t_echoue(format('select public.envoyer_message(%L, %L, %L, %L::jsonb)', m2, db, '', jsonb_build_array(jsonb_build_object('chemin', ch2, 'duree', 4200))), 'YA:vocal') then
    raise exception 'ÉCHEC : faux fichier audio accepté';
  end if;
  ch3 := db || '/' || m3 || '/' || gen_random_uuid() || '.webp';
  insert into storage.objects (bucket_id, name, owner_id, metadata) values ('chat-pieces', ch3, auth.uid()::text, '{"size": 48000, "mimetype": "image/webp"}');
  if not public.t_echoue(format('select public.envoyer_message(%L, %L, %L, %L::jsonb)', m2, db, '', jsonb_build_array(jsonb_build_object('chemin', ch2, 'duree', 4200), jsonb_build_object('chemin', ch3))), 'YA:vocal') then
    raise exception 'ÉCHEC : vocal mélangé à une image';
  end if;
  raise notice 'OK  vocal : faux fichier et mélange avec une image refusés';
  perform public.envoyer_message(m3, db, 'photo', jsonb_build_array(jsonb_build_object('chemin', ch3, 'largeur', 10, 'hauteur', 10)));
  if (select type from public.messages where id = m3) <> 'image' then raise exception 'ÉCHEC : images cassées'; end if;
  raise notice 'OK  les images fonctionnent toujours';
end $$;

set request.jwt.claim.sub = 'b2b2b2b2-0000-4000-8000-000000000002';
do $$
begin
  if not exists (select 1 from storage.objects where name = current_setting('essai.vocal')) then raise exception 'ÉCHEC : le destinataire n''entend pas le vocal'; end if;
  raise notice 'OK  vocal accessible au destinataire';
end $$;
set request.jwt.claim.sub = 'c3c3c3c3-0000-4000-8000-000000000003';
do $$
begin
  if exists (select 1 from storage.objects where name = current_setting('essai.vocal')) or exists (select 1 from public.message_pieces where chemin = current_setting('essai.vocal')) then raise exception 'ÉCHEC : vocal visible par un tiers'; end if;
  raise notice 'OK  vocal inaccessible hors de la conversation';
end $$;
set request.jwt.claim.sub = 'd4d4d4d4-0000-4000-8000-000000000004';
select public.supprimer_message(current_setting('essai.mvocal')::uuid);
set request.jwt.claim.sub = 'b2b2b2b2-0000-4000-8000-000000000002';
do $$
begin
  if exists (select 1 from storage.objects where name = current_setting('essai.vocal')) then raise exception 'ÉCHEC : vocal supprimé encore accessible'; end if;
  raise notice 'OK  vocal supprimé : plus accessible';
end $$;
reset role; reset request.jwt.claim.sub;
drop function public.t_echoue(text, text);
