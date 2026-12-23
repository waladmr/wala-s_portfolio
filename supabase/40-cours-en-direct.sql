create table if not exists public.seances (
  id               uuid primary key default gen_random_uuid(),
  conversation_id  uuid not null references public.conversations (id) on delete cascade,
  auteur_id        uuid references auth.users (id) on delete set null,
  titre            text not null check (char_length(btrim(titre)) between 1 and 120),
  debut            timestamptz not null,
  duree            integer not null check (duree between 15 and 240),
  etat             text not null default 'prevue' check (etat in ('prevue', 'annulee')),
  versions         integer not null default 1,
  rappel_le        timestamptz,
  cree_le          timestamptz not null default clock_timestamp()
);
create index if not exists seances_a_venir on public.seances (conversation_id, debut);
create index if not exists seances_rappel on public.seances (debut) where etat = 'prevue' and rappel_le is null;
create index if not exists seances_auteur on public.seances (auteur_id, cree_le desc);
alter table public.seances enable row level security;
revoke all on public.seances from anon, authenticated;
grant select on public.seances to authenticated;
drop policy if exists "séances : mes groupes" on public.seances;
create policy "séances : mes groupes" on public.seances for select to authenticated using (public.est_participant(conversation_id));

create or replace function public.seance_annoncer(p_seance uuid, p_genre text, p_auteur uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare s record; d timestamptz := clock_timestamp();
begin
  select * into s from public.seances where id = p_seance;
  insert into public.messages (conversation_id, auteur_id, type, contenu, cree_le) values (s.conversation_id, p_auteur, 'appel',
    jsonb_build_object('a', 'seance', 'e', p_genre, 'i', s.id, 't', s.titre, 'd', to_char(s.debut at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'), 'm', s.duree)::text, d);
  update public.conversations set dernier_message_le = d, modifie_le = d where id = s.conversation_id;
end;
$$;

create or replace function public.seance_enregistrer(p_id uuid, p_conversation uuid, p_titre text, p_debut timestamptz, p_duree integer) returns uuid
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); s record; d timestamptz := clock_timestamp(); n uuid; proche timestamptz;
begin
  if coalesce(public.msg_role(p_conversation, moi), 'membre') = 'membre' then raise exception 'YA:droits' using errcode = '42501'; end if;
  if char_length(btrim(coalesce(p_titre, ''))) not between 1 and 120 or p_duree is null or p_duree not between 15 and 240
     or p_debut is null or p_debut < d or p_debut > d + interval '366 days' then raise exception 'YA:seance'; end if;
  proche := case when p_debut < d + interval '12 minutes' then d end;
  if p_id is null then
    if (select count(*) from public.seances where conversation_id = p_conversation and etat = 'prevue' and debut > d) >= 30
       or (select count(*) from public.seances where auteur_id = moi and cree_le > d - interval '1 hour') >= 20 then raise exception 'YA:seances_trop'; end if;
    insert into public.seances (conversation_id, auteur_id, titre, debut, duree, rappel_le) values (p_conversation, moi, btrim(p_titre), p_debut, p_duree, proche) returning id into n;
    perform public.seance_annoncer(n, 'prevue', moi);
    return n;
  end if;
  select * into s from public.seances where id = p_id and conversation_id = p_conversation and etat = 'prevue' for update;
  if not found then raise exception 'YA:introuvable'; end if;
  if s.versions >= 20 then raise exception 'YA:seances_trop'; end if;
  if (s.titre, s.debut, s.duree) is not distinct from (btrim(p_titre), p_debut, p_duree) then return p_id; end if;
  update public.seances set titre = btrim(p_titre), debut = p_debut, duree = p_duree, versions = versions + 1,
    rappel_le = case when p_debut = s.debut then s.rappel_le else proche end where id = p_id;
  perform public.seance_annoncer(p_id, 'modifiee', moi);
  return p_id;
end;
$$;

create or replace function public.seance_annuler(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); s record;
begin
  select * into s from public.seances where id = p_id and etat = 'prevue' for update;
  if not found then raise exception 'YA:introuvable'; end if;
  if coalesce(public.msg_role(s.conversation_id, moi), 'membre') = 'membre' then raise exception 'YA:droits' using errcode = '42501'; end if;
  update public.seances set etat = 'annulee' where id = p_id;
  if s.debut + make_interval(mins => s.duree) > clock_timestamp() then perform public.seance_annoncer(p_id, 'annulee', moi); end if;
end;
$$;

create or replace function public.seances_rappeler() returns integer
language plpgsql security definer set search_path = '' as $$
declare s record; d timestamptz := clock_timestamp(); n integer := 0;
begin
  for s in update public.seances set rappel_le = d where etat = 'prevue' and rappel_le is null and debut <= d + interval '10 minutes' and debut > d - interval '5 minutes'
           returning id, conversation_id loop
    perform public.seance_annoncer(s.id, 'rappel', null);
    perform public.prevenir_appareils(array(select cm.user_id from public.conversation_membres cm where cm.conversation_id = s.conversation_id and cm.parti_le is null), 'message', '{}');
    n := n + 1;
  end loop;
  return n;
end;
$$;

revoke all on function public.seance_annoncer(uuid, text, uuid), public.seances_rappeler(), public.seance_annuler(uuid),
  public.seance_enregistrer(uuid, uuid, text, timestamptz, integer) from public, anon, authenticated;
grant execute on function public.seance_annuler(uuid), public.seance_enregistrer(uuid, uuid, text, timestamptz, integer) to authenticated;

do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then perform cron.schedule('rappels-seances', '* * * * *', 'select public.seances_rappeler()'); end if;
end $$;

alter table public.annonces add column if not exists epinglee_jusqua timestamptz;

alter table public.reunions add column if not exists binomes jsonb;
create or replace function public.reunion_binomes(p_reunion uuid, p_binomes jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(public.reunion_role(p_reunion), 'membre') = 'membre' then raise exception 'YA:droits' using errcode = '42501'; end if;
  if p_binomes is not null then
    if jsonb_typeof(p_binomes) <> 'object' then raise exception 'YA:reunion'; end if;
    if exists (select 1 from jsonb_each_text(p_binomes) e where e.value !~ '^[1-8]$'
               or not exists (select 1 from public.reunion_membres m where m.reunion_id = p_reunion and m.user_id::text = e.key and m.etat = 'present')) then raise exception 'YA:reunion'; end if;
  end if;
  update public.reunions set binomes = p_binomes where id = p_reunion and etat = 'ouverte';
end;
$$;
revoke all on function public.reunion_binomes(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.reunion_binomes(uuid, jsonb) to authenticated;

alter table public.message_pieces drop constraint if exists message_pieces_duree_check;
alter table public.message_pieces add constraint message_pieces_duree_check check (duree between 500 and case when mime like 'video/%' then 5400000 else 185000 end);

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
  if genre = 'video' and (coalesce(pieces -> 0 ->> 'duree', '') !~ '^[0-9]{3,7}$' or (pieces -> 0 ->> 'duree')::integer not between 500 and 5400000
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

select 'ok' as cours_en_direct;
