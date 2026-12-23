do $$ begin
  if exists (select 1 from cron.job where jobname = 'rappels-seances') then perform cron.unschedule('rappels-seances'); end if;
exception when undefined_table or invalid_schema_name then null;
end $$;
drop function if exists public.seance_enregistrer(uuid, uuid, text, timestamptz, integer);
drop function if exists public.seance_annuler(uuid);
drop function if exists public.seances_rappeler();
drop function if exists public.seance_annoncer(uuid, text, uuid);
drop table if exists public.seances;
drop function if exists public.reunion_binomes(uuid, jsonb);
alter table public.reunions drop column if exists binomes;
alter table public.annonces drop column if exists epinglee_jusqua;
create or replace function public.envoyer_message(p_id uuid, p_conversation uuid, p_contenu text, p_pieces jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  moi uuid := public.msg_moi(); txt text := btrim(coalesce(p_contenu, '')); pieces jsonb := coalesce(p_pieces, '[]'::jsonb);
  d timestamptz := clock_timestamp(); typ text; autre uuid; n integer; nmin integer; nh integer; ih integer; ij integer;
  ex record; o record; pc jsonb; taille bigint; mime text; motif text; vocal boolean := false; genre text;
begin
  if p_id is null then p_id := gen_random_uuid(); end if;
  select m.id, m.auteur_id, m.conversation_id, m.cree_le into ex from public.messages m where m.id = p_id;
  if found then
    if ex.auteur_id = moi and ex.conversation_id = p_conversation then return jsonb_build_object('id', ex.id, 'cree_le', ex.cree_le); end if;
    raise exception 'YA:identifiant';
  end if;
  select c.type into typ from public.conversations c where c.id = p_conversation;
  if typ is null or not exists (select 1 from public.conversation_membres p where p.conversation_id = p_conversation and p.user_id = moi and p.parti_le is null) then
    raise exception 'YA:non_membre' using errcode = '42501';
  end if;
  if char_length(txt) > 2000 then raise exception 'YA:trop_long'; end if;
  if jsonb_typeof(pieces) <> 'array' then raise exception 'YA:piece_invalide'; end if;
  n := jsonb_array_length(pieces);
  if n > 4 then raise exception 'YA:trop_images'; end if;
  if n = 0 and txt = '' then raise exception 'YA:vide'; end if;
  if n > 0 then
    select case when bool_or(x ~ '\.(webm|ogg|m4a)$') then 'audio' when bool_or(x ~ '\.(mp4|mov|webmv)$') then 'video' when bool_or(x ~ '\.pdf$') then 'fichier' else 'image' end into genre
    from (select coalesce(e.value ->> 'chemin', '') as x from jsonb_array_elements(pieces) e) y;
  end if;
  vocal := coalesce(genre = 'audio', false);
  if genre in ('video', 'fichier') and n <> 1 then raise exception 'YA:fichier'; end if;
  if genre = 'video' and (coalesce(pieces -> 0 ->> 'duree', '') !~ '^[0-9]{3,6}$' or (pieces -> 0 ->> 'duree')::integer not between 500 and 185000
                          or char_length(coalesce(pieces -> 0 ->> 'vignette', '')) > 20000
                          or coalesce(pieces -> 0 ->> 'vignette', '') !~ '^(data:image/(webp|jpeg);base64,[A-Za-z0-9+/=]+)?$') then
    raise exception 'YA:fichier';
  end if;
  if genre = 'fichier' and btrim(coalesce(pieces -> 0 ->> 'nom', '')) = '' then raise exception 'YA:fichier'; end if;
  if vocal and (n <> 1 or txt <> '' or coalesce(pieces -> 0 ->> 'duree', '') !~ '^[0-9]{3,6}$' or (pieces -> 0 ->> 'duree')::integer not between 500 and 185000
                or coalesce(pieces -> 0 ->> 'onde', '') !~ '^[0-9]{0,64}$') then
    raise exception 'YA:vocal';
  end if;
  if typ = 'direct' then
    select p.user_id into autre from public.conversation_membres p where p.conversation_id = p_conversation and p.user_id <> moi limit 1;
    if autre is null or not exists (select 1 from public.profils p where p.id = autre and p.desactive_le is null) then raise exception 'YA:destinataire'; end if;
    if public.bloque_entre(moi, autre) then raise exception 'YA:bloque'; end if;
  end if;
  select count(*) filter (where m.cree_le > d - interval '1 minute'), count(*) into nmin, nh
  from public.messages m where m.auteur_id = moi and m.cree_le > d - interval '1 hour';
  if nmin >= 20 or nh >= 300 then raise exception 'YA:debit'; end if;
  if n > 0 then
    select count(*) filter (where x.cree_le > d - interval '1 hour'), count(*) into ih, ij
    from public.message_pieces x where x.auteur_id = moi and x.cree_le > d - interval '1 day' and case when x.mime like 'audio/%' then 'audio' when x.mime like 'video/%' then 'video' when x.mime = 'application/pdf' then 'fichier' else 'image' end = genre;
    if vocal and (ih >= 60 or ij >= 200) then raise exception 'YA:limite_vocaux'; end if;
    if genre = 'video' and (ih >= 10 or ij >= 30) then raise exception 'YA:limite_videos'; end if;
    if genre = 'fichier' and (ih >= 20 or ij >= 60) then raise exception 'YA:limite_fichiers'; end if;
    if genre = 'image' and (ih + n > 30 or ij + n > 100) then raise exception 'YA:limite_images'; end if;
  end if;
  insert into public.messages (id, conversation_id, auteur_id, type, contenu, cree_le)
    values (p_id, p_conversation, moi, coalesce(genre, 'texte'), txt, d);
  motif := '^' || p_conversation::text || '/' || p_id::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.' || case genre when 'audio' then '(webm|ogg|m4a)$' when 'video' then '(mp4|mov|webmv)$' when 'fichier' then 'pdf$' else '(webp|jpg|png)$' end;
  for pc in select value from jsonb_array_elements(pieces) loop
    if jsonb_typeof(pc) <> 'object' or coalesce(pc ->> 'chemin', '') !~ motif then raise exception 'YA:piece_invalide'; end if;
    select s.owner_id, s.metadata into o from storage.objects s where s.bucket_id = 'chat-pieces' and s.name = pc ->> 'chemin';
    if not found or coalesce(o.owner_id, '') <> moi::text then raise exception 'YA:piece_invalide'; end if;
    taille := case when coalesce(o.metadata ->> 'size', '') ~ '^[0-9]{1,9}$' then (o.metadata ->> 'size')::bigint else 0 end;
    mime := coalesce(o.metadata ->> 'mimetype', '');
    if vocal and (taille not between 1 and 3145728 or mime not in ('audio/webm', 'audio/ogg', 'audio/mp4')) then raise exception 'YA:vocal'; end if;
    if genre = 'video' and (taille not between 1 and 26214400 or mime not in ('video/mp4', 'video/webm', 'video/quicktime')) then raise exception 'YA:fichier'; end if;
    if genre = 'fichier' and (taille not between 1 and 15728640 or mime <> 'application/pdf') then raise exception 'YA:fichier'; end if;
    if genre = 'image' and (taille not between 1 and 5242880 or mime not in ('image/jpeg', 'image/png', 'image/webp')) then raise exception 'YA:piece_invalide'; end if;
    insert into public.message_pieces (message_id, conversation_id, auteur_id, chemin, mime, taille, duree, onde, nom, vignette, largeur, hauteur)
    values (p_id, p_conversation, moi, pc ->> 'chemin', mime, taille,
            case when genre in ('audio', 'video') then (pc ->> 'duree')::integer end, case when vocal then pc ->> 'onde' end,
            case when genre = 'fichier' then left(btrim(regexp_replace(pc ->> 'nom', '[[:cntrl:]/\\<>:"|?*]', ' ', 'g')), 120) end, case when genre = 'video' then nullif(pc ->> 'vignette', '') end,
            case when coalesce(pc ->> 'largeur', '') ~ '^[0-9]{1,5}$' and (pc ->> 'largeur')::integer between 1 and 10000 then (pc ->> 'largeur')::integer end,
            case when coalesce(pc ->> 'hauteur', '') ~ '^[0-9]{1,5}$' and (pc ->> 'hauteur')::integer between 1 and 10000 then (pc ->> 'hauteur')::integer end);
  end loop;
  update public.conversations set dernier_message_le = d, modifie_le = d where id = p_conversation;
  update public.conversation_membres set lu_le = d where conversation_id = p_conversation and user_id = moi;
  return jsonb_build_object('id', p_id, 'cree_le', d);
end;
$$;
