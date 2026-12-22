create table if not exists public.sauvegarde_profils_20261222 as select * from public.profils;
alter table public.sauvegarde_profils_20261222 enable row level security;
revoke all on public.sauvegarde_profils_20261222 from anon, authenticated;

alter table public.profils add column if not exists desactive_le timestamptz;
alter table public.profils add column if not exists messagerie_cachee boolean not null default false;

create table if not exists public.conversations (
  id                  uuid primary key default gen_random_uuid(),
  type                text not null check (type in ('direct', 'groupe')),
  titre               text,
  cree_par            uuid references auth.users (id) on delete set null,
  cle_directe         text unique,
  cree_le             timestamptz not null default clock_timestamp(),
  modifie_le          timestamptz not null default clock_timestamp(),
  dernier_message_le  timestamptz,
  constraint conversations_forme check (
    (type = 'direct' and cle_directe is not null and titre is null)
    or (type = 'groupe' and cle_directe is null and titre is not null and char_length(btrim(titre)) between 1 and 60))
);
create index if not exists conversations_cree_par on public.conversations (cree_par, cree_le desc);

create table if not exists public.conversation_membres (
  conversation_id  uuid not null references public.conversations (id) on delete cascade,
  user_id          uuid not null references auth.users (id) on delete cascade,
  role             text not null default 'membre' check (role in ('proprietaire', 'admin', 'membre')),
  rejoint_le       timestamptz not null default clock_timestamp(),
  parti_le         timestamptz,
  lu_le            timestamptz,
  ajoute_par       uuid references auth.users (id) on delete set null,
  primary key (conversation_id, user_id)
);
create index if not exists conversation_membres_actifs on public.conversation_membres (user_id) where parti_le is null;

create table if not exists public.messages (
  id               uuid primary key default gen_random_uuid(),
  conversation_id  uuid not null references public.conversations (id) on delete cascade,
  auteur_id        uuid references auth.users (id) on delete set null,
  type             text not null default 'texte' check (type in ('texte', 'image', 'systeme')),
  contenu          text not null default '' check (char_length(contenu) <= 2000),
  cree_le          timestamptz not null default clock_timestamp(),
  modifie_le       timestamptz,
  supprime_le      timestamptz,
  constraint messages_texte_non_vide check (type <> 'texte' or supprime_le is not null or char_length(btrim(contenu)) between 1 and 2000)
);
create index if not exists messages_conversation on public.messages (conversation_id, cree_le desc);
create index if not exists messages_auteur on public.messages (auteur_id, cree_le desc);

create table if not exists public.message_pieces (
  id               uuid primary key default gen_random_uuid(),
  message_id       uuid not null references public.messages (id) on delete cascade,
  conversation_id  uuid not null references public.conversations (id) on delete cascade,
  auteur_id        uuid references auth.users (id) on delete set null,
  chemin           text not null unique check (char_length(chemin) <= 200),
  mime             text not null check (mime in ('image/jpeg', 'image/png', 'image/webp')),
  taille           integer not null check (taille between 1 and 5242880),
  largeur          integer check (largeur between 1 and 10000),
  hauteur          integer check (hauteur between 1 and 10000),
  cree_le          timestamptz not null default clock_timestamp()
);
create index if not exists message_pieces_message on public.message_pieces (message_id);
create index if not exists message_pieces_auteur on public.message_pieces (auteur_id, cree_le desc);

create table if not exists public.message_signalements (
  id          bigint generated always as identity primary key,
  message_id  uuid not null references public.messages (id) on delete cascade,
  auteur_id   uuid not null references auth.users (id) on delete cascade,
  raison      text not null check (raison in ('spam', 'harcelement', 'inapproprie', 'autre')),
  details     text check (char_length(details) <= 500),
  statut      text not null default 'ouvert' check (statut in ('ouvert', 'traite', 'rejete')),
  cree_le     timestamptz not null default clock_timestamp(),
  traite_le   timestamptz,
  traite_par  uuid references auth.users (id) on delete set null,
  unique (message_id, auteur_id)
);
create index if not exists message_signalements_auteur on public.message_signalements (auteur_id, cree_le desc);

create table if not exists public.blocages (
  bloqueur_id  uuid not null references auth.users (id) on delete cascade,
  bloque_id    uuid not null references auth.users (id) on delete cascade,
  cree_le      timestamptz not null default clock_timestamp(),
  primary key (bloqueur_id, bloque_id),
  check (bloqueur_id <> bloque_id)
);
create index if not exists blocages_bloque on public.blocages (bloque_id);

create table if not exists public.journal_moderation (
  id              bigint generated always as identity primary key,
  admin_id        uuid references auth.users (id) on delete set null,
  action          text not null check (char_length(action) <= 40),
  signalement_id  bigint,
  cible_id        uuid,
  details         jsonb,
  cree_le         timestamptz not null default clock_timestamp()
);

create or replace function public.uuid_sur(t text) returns uuid
language sql immutable set search_path = '' as $$
  select case when t ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then t::uuid end
$$;

create or replace function public.est_participant(c uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.conversation_membres p where p.conversation_id = c and p.user_id = auth.uid() and p.parti_le is null)
$$;

create or replace function public.peut_voir_message(c uuid, d timestamptz) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.conversation_membres p
                 where p.conversation_id = c and p.user_id = auth.uid() and p.parti_le is null and d >= p.rejoint_le)
$$;

create or replace function public.bloque_entre(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.blocages x where (x.bloqueur_id = a and x.bloque_id = b) or (x.bloqueur_id = b and x.bloque_id = a))
$$;

create or replace function public.msg_moi() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := auth.uid();
begin
  if u is null then raise exception 'YA:connexion' using errcode = '42501'; end if;
  if exists (select 1 from public.profils p where p.id = u and p.desactive_le is not null) then
    raise exception 'YA:desactive' using errcode = '42501';
  end if;
  return u;
end;
$$;

create or replace function public.msg_est_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.roles_utilisateurs r where r.user_id = auth.uid() and r.role = 'admin')
$$;

create or replace function public.msg_nom(u uuid) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce((select nullif(btrim(p.nom), '') from public.profils p where p.id = u), 'Étudiant')
$$;

create or replace function public.msg_systeme(c uuid, p_contenu jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare d timestamptz := clock_timestamp();
begin
  insert into public.messages (conversation_id, auteur_id, type, contenu, cree_le) values (c, null, 'systeme', left(p_contenu::text, 2000), d);
  update public.conversations set dernier_message_le = d, modifie_le = d where id = c;
end;
$$;

create or replace function public.msg_role(c uuid, u uuid) returns text
language sql stable security definer set search_path = '' as $$
  select p.role from public.conversation_membres p
  join public.conversations x on x.id = p.conversation_id and x.type = 'groupe'
  where p.conversation_id = c and p.user_id = u and p.parti_le is null
$$;

create or replace function public.conversation_directe(p_autre uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); cle text; cid uuid;
begin
  if p_autre is null or p_autre = moi then raise exception 'YA:soi_meme'; end if;
  if not exists (select 1 from public.profils p where p.id = p_autre and p.desactive_le is null) then raise exception 'YA:introuvable'; end if;
  if public.bloque_entre(moi, p_autre) then raise exception 'YA:bloque'; end if;
  cle := least(moi, p_autre)::text || ':' || greatest(moi, p_autre)::text;
  select c.id into cid from public.conversations c where c.cle_directe = cle;
  if cid is null then
    if not public.msg_est_admin() and (select count(*) from public.conversations c where c.cree_par = moi and c.cree_le > clock_timestamp() - interval '1 hour') >= 20 then
      raise exception 'YA:debit_conversations';
    end if;
    insert into public.conversations (type, cree_par, cle_directe) values ('direct', moi, cle)
      on conflict (cle_directe) do nothing returning id into cid;
    if cid is null then select c.id into cid from public.conversations c where c.cle_directe = cle; end if;
  end if;
  insert into public.conversation_membres (conversation_id, user_id, role, ajoute_par)
    values (cid, moi, 'membre', moi), (cid, p_autre, 'membre', moi) on conflict do nothing;
  return cid;
end;
$$;

create or replace function public.creer_groupe(p_titre text, p_membres uuid[]) returns uuid
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); t text := btrim(coalesce(p_titre, '')); ids uuid[]; cid uuid;
begin
  if char_length(t) not between 1 and 60 then raise exception 'YA:titre'; end if;
  if (select count(*) from public.conversations c where c.cree_par = moi and c.type = 'groupe' and c.cree_le > clock_timestamp() - interval '1 day') >= 5 then
    raise exception 'YA:debit_groupes';
  end if;
  select coalesce(array_agg(distinct m), '{}') into ids from unnest(coalesce(p_membres, '{}'::uuid[])) m
  where m <> moi and exists (select 1 from public.profils p where p.id = m and p.desactive_le is null) and not public.bloque_entre(moi, m);
  if cardinality(ids) < 1 then raise exception 'YA:membres'; end if;
  if cardinality(ids) + 1 > 50 then raise exception 'YA:groupe_plein'; end if;
  insert into public.conversations (type, titre, cree_par) values ('groupe', t, moi) returning id into cid;
  insert into public.conversation_membres (conversation_id, user_id, role, ajoute_par) values (cid, moi, 'proprietaire', moi);
  insert into public.conversation_membres (conversation_id, user_id, role, ajoute_par) select cid, m, 'membre', moi from unnest(ids) m;
  perform public.msg_systeme(cid, jsonb_build_object('a', 'creation', 'par', public.msg_nom(moi), 'titre', t));
  return cid;
end;
$$;

create or replace function public.ajouter_membres(p_conversation uuid, p_membres uuid[]) returns integer
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); r text := public.msg_role(p_conversation, moi); ids uuid[]; noms text;
begin
  if r is null then raise exception 'YA:non_membre' using errcode = '42501'; end if;
  if r not in ('proprietaire', 'admin') then raise exception 'YA:droits' using errcode = '42501'; end if;
  select coalesce(array_agg(distinct m), '{}') into ids from unnest(coalesce(p_membres, '{}'::uuid[])) m
  where m <> moi and exists (select 1 from public.profils p where p.id = m and p.desactive_le is null) and not public.bloque_entre(moi, m)
    and not exists (select 1 from public.conversation_membres x where x.conversation_id = p_conversation and x.user_id = m and x.parti_le is null);
  if cardinality(ids) = 0 then raise exception 'YA:membres'; end if;
  if (select count(*) from public.conversation_membres x where x.conversation_id = p_conversation and x.parti_le is null) + cardinality(ids) > 50 then
    raise exception 'YA:groupe_plein';
  end if;
  insert into public.conversation_membres (conversation_id, user_id, role, ajoute_par, rejoint_le)
    select p_conversation, m, 'membre', moi, clock_timestamp() from unnest(ids) m
    on conflict (conversation_id, user_id) do update
      set parti_le = null, role = 'membre', ajoute_par = excluded.ajoute_par, rejoint_le = excluded.rejoint_le, lu_le = null;
  select string_agg(public.msg_nom(m), ', ') into noms from unnest(ids) m;
  perform public.msg_systeme(p_conversation, jsonb_build_object('a', 'ajout', 'par', public.msg_nom(moi), 'cible', noms));
  return cardinality(ids);
end;
$$;

create or replace function public.retirer_membre(p_conversation uuid, p_membre uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); r text := public.msg_role(p_conversation, moi); rc text;
begin
  if r is null then raise exception 'YA:non_membre' using errcode = '42501'; end if;
  if r not in ('proprietaire', 'admin') then raise exception 'YA:droits' using errcode = '42501'; end if;
  if p_membre = moi then raise exception 'YA:soi_meme'; end if;
  rc := public.msg_role(p_conversation, p_membre);
  if rc is null then raise exception 'YA:introuvable'; end if;
  if rc = 'proprietaire' or (rc = 'admin' and r <> 'proprietaire') then raise exception 'YA:droits' using errcode = '42501'; end if;
  update public.conversation_membres set parti_le = clock_timestamp() where conversation_id = p_conversation and user_id = p_membre;
  perform public.msg_systeme(p_conversation, jsonb_build_object('a', 'retrait', 'par', public.msg_nom(moi), 'cible', public.msg_nom(p_membre)));
end;
$$;

create or replace function public.quitter_groupe(p_conversation uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare moi uuid := auth.uid(); r text; suivant uuid;
begin
  if moi is null then raise exception 'YA:connexion' using errcode = '42501'; end if;
  r := public.msg_role(p_conversation, moi);
  if r is null then raise exception 'YA:non_membre' using errcode = '42501'; end if;
  update public.conversation_membres set parti_le = clock_timestamp() where conversation_id = p_conversation and user_id = moi;
  if r = 'proprietaire' and not exists (select 1 from public.conversation_membres x where x.conversation_id = p_conversation and x.parti_le is null and x.role = 'proprietaire') then
    select x.user_id into suivant from public.conversation_membres x
    where x.conversation_id = p_conversation and x.parti_le is null order by (x.role = 'admin') desc, x.rejoint_le limit 1;
    if suivant is not null then
      update public.conversation_membres set role = 'proprietaire' where conversation_id = p_conversation and user_id = suivant;
    end if;
  end if;
  perform public.msg_systeme(p_conversation, jsonb_build_object('a', 'depart', 'par', public.msg_nom(moi)));
end;
$$;

create or replace function public.renommer_groupe(p_conversation uuid, p_titre text) returns void
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); r text := public.msg_role(p_conversation, moi); t text := btrim(coalesce(p_titre, ''));
begin
  if r is null then raise exception 'YA:non_membre' using errcode = '42501'; end if;
  if r not in ('proprietaire', 'admin') then raise exception 'YA:droits' using errcode = '42501'; end if;
  if char_length(t) not between 1 and 60 then raise exception 'YA:titre'; end if;
  update public.conversations set titre = t, modifie_le = clock_timestamp() where id = p_conversation;
  perform public.msg_systeme(p_conversation, jsonb_build_object('a', 'titre', 'par', public.msg_nom(moi), 'titre', t));
end;
$$;

create or replace function public.changer_role(p_conversation uuid, p_membre uuid, p_role text) returns void
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); r text := public.msg_role(p_conversation, moi); rc text;
begin
  if r is null then raise exception 'YA:non_membre' using errcode = '42501'; end if;
  if r <> 'proprietaire' then raise exception 'YA:droits' using errcode = '42501'; end if;
  if p_role not in ('admin', 'membre') then raise exception 'YA:role'; end if;
  rc := public.msg_role(p_conversation, p_membre);
  if rc is null or rc = 'proprietaire' then raise exception 'YA:introuvable'; end if;
  update public.conversation_membres set role = p_role where conversation_id = p_conversation and user_id = p_membre;
  perform public.msg_systeme(p_conversation, jsonb_build_object('a', 'role', 'par', public.msg_nom(moi), 'cible', public.msg_nom(p_membre), 'role', p_role));
end;
$$;

create or replace function public.envoyer_message(p_id uuid, p_conversation uuid, p_contenu text, p_pieces jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  moi uuid := public.msg_moi(); txt text := btrim(coalesce(p_contenu, '')); pieces jsonb := coalesce(p_pieces, '[]'::jsonb);
  d timestamptz := clock_timestamp(); typ text; autre uuid; n integer; nmin integer; nh integer; ih integer; ij integer;
  ex record; o record; pc jsonb; taille bigint; mime text; motif text;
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
    from public.message_pieces x where x.auteur_id = moi and x.cree_le > d - interval '1 day';
    if ih + n > 30 or ij + n > 100 then raise exception 'YA:limite_images'; end if;
  end if;
  insert into public.messages (id, conversation_id, auteur_id, type, contenu, cree_le)
    values (p_id, p_conversation, moi, case when n > 0 then 'image' else 'texte' end, txt, d);
  motif := '^' || p_conversation::text || '/' || p_id::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(webp|jpg|png)$';
  for pc in select value from jsonb_array_elements(pieces) loop
    if jsonb_typeof(pc) <> 'object' or coalesce(pc ->> 'chemin', '') !~ motif then raise exception 'YA:piece_invalide'; end if;
    select s.owner_id, s.metadata into o from storage.objects s where s.bucket_id = 'chat-pieces' and s.name = pc ->> 'chemin';
    if not found or coalesce(o.owner_id, '') <> moi::text then raise exception 'YA:piece_invalide'; end if;
    taille := case when coalesce(o.metadata ->> 'size', '') ~ '^[0-9]{1,9}$' then (o.metadata ->> 'size')::bigint else 0 end;
    mime := coalesce(o.metadata ->> 'mimetype', '');
    if taille not between 1 and 5242880 or mime not in ('image/jpeg', 'image/png', 'image/webp') then raise exception 'YA:piece_invalide'; end if;
    insert into public.message_pieces (message_id, conversation_id, auteur_id, chemin, mime, taille, largeur, hauteur)
    values (p_id, p_conversation, moi, pc ->> 'chemin', mime, taille,
            case when coalesce(pc ->> 'largeur', '') ~ '^[0-9]{1,5}$' and (pc ->> 'largeur')::integer between 1 and 10000 then (pc ->> 'largeur')::integer end,
            case when coalesce(pc ->> 'hauteur', '') ~ '^[0-9]{1,5}$' and (pc ->> 'hauteur')::integer between 1 and 10000 then (pc ->> 'hauteur')::integer end);
  end loop;
  update public.conversations set dernier_message_le = d, modifie_le = d where id = p_conversation;
  update public.conversation_membres set lu_le = d where conversation_id = p_conversation and user_id = moi;
  return jsonb_build_object('id', p_id, 'cree_le', d);
end;
$$;

create or replace function public.modifier_message(p_id uuid, p_contenu text) returns void
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); txt text := btrim(coalesce(p_contenu, ''));
begin
  if char_length(txt) > 2000 then raise exception 'YA:trop_long'; end if;
  if txt = '' then raise exception 'YA:vide'; end if;
  update public.messages m set contenu = txt, modifie_le = clock_timestamp()
  where m.id = p_id and m.auteur_id = moi and m.type = 'texte' and m.supprime_le is null
    and exists (select 1 from public.conversation_membres p where p.conversation_id = m.conversation_id and p.user_id = moi and p.parti_le is null);
  if not found then raise exception 'YA:droits' using errcode = '42501'; end if;
end;
$$;

create or replace function public.supprimer_message(p_id uuid) returns text[]
language plpgsql security definer set search_path = '' as $$
declare moi uuid := auth.uid(); chemins text[];
begin
  if moi is null then raise exception 'YA:connexion' using errcode = '42501'; end if;
  update public.messages m set supprime_le = clock_timestamp(), contenu = ''
  where m.id = p_id and m.auteur_id = moi and m.type <> 'systeme' and m.supprime_le is null;
  if not found then raise exception 'YA:droits' using errcode = '42501'; end if;
  select coalesce(array_agg(x.chemin), '{}') into chemins from public.message_pieces x where x.message_id = p_id;
  return chemins;
end;
$$;

create or replace function public.marquer_lu(p_conversation uuid) returns void
language sql security definer set search_path = '' as $$
  update public.conversation_membres set lu_le = clock_timestamp()
  where conversation_id = p_conversation and user_id = auth.uid() and parti_le is null
$$;

create or replace function public.messages_non_lus() returns integer
language sql stable security definer set search_path = '' as $$
  select coalesce(sum((select count(*) from public.messages m
                       where m.conversation_id = p.conversation_id and m.cree_le > greatest(coalesce(p.lu_le, p.rejoint_le), p.rejoint_le)
                         and m.auteur_id is distinct from p.user_id and m.supprime_le is null and m.type <> 'systeme')), 0)::integer
  from public.conversation_membres p where p.user_id = auth.uid() and p.parti_le is null
$$;

create or replace function public.mes_conversations() returns table (
  id uuid, type text, titre text, role text, membres integer,
  autre_id uuid, autre_nom text, autre_photo text, autre_inactif boolean, bloque boolean,
  dernier_id uuid, dernier_type text, dernier_contenu text, dernier_supprime boolean, dernier_auteur_id uuid, dernier_auteur text,
  dernier_le timestamptz, non_lus integer)
language sql stable security definer set search_path = '' as $$
  select c.id, c.type, c.titre, p.role,
    (select count(*)::integer from public.conversation_membres x where x.conversation_id = c.id and x.parti_le is null),
    o.user_id, case when o.user_id is not null then coalesce(nullif(btrim(op.nom), ''), 'Étudiant') end, op.photo,
    c.type = 'direct' and (o.user_id is null or op.desactive_le is not null),
    o.user_id is not null and public.bloque_entre(p.user_id, o.user_id),
    lm.id, lm.type, case when lm.supprime_le is null then left(lm.contenu, 160) else '' end, lm.supprime_le is not null,
    lm.auteur_id, case when lm.auteur_id is not null then coalesce(nullif(btrim(an.nom), ''), 'Étudiant') end,
    coalesce(lm.cree_le, c.cree_le),
    (select count(*)::integer from public.messages m
     where m.conversation_id = c.id and m.cree_le > greatest(coalesce(p.lu_le, p.rejoint_le), p.rejoint_le)
       and m.auteur_id is distinct from p.user_id and m.supprime_le is null and m.type <> 'systeme')
  from public.conversation_membres p
  join public.conversations c on c.id = p.conversation_id
  left join lateral (select x.user_id from public.conversation_membres x
                     where c.type = 'direct' and x.conversation_id = c.id and x.user_id <> p.user_id limit 1) o on true
  left join public.profils op on op.id = o.user_id
  left join lateral (select m.id, m.type, m.contenu, m.supprime_le, m.auteur_id, m.cree_le from public.messages m
                     where m.conversation_id = c.id and m.cree_le >= p.rejoint_le order by m.cree_le desc limit 1) lm on true
  left join public.profils an on an.id = lm.auteur_id
  where p.user_id = auth.uid() and p.parti_le is null
  order by coalesce(lm.cree_le, c.cree_le) desc
  limit 300
$$;

create or replace function public.membres_conversation(p_conversation uuid) returns table (
  user_id uuid, nom text, photo text, role text, actif boolean, desactive boolean)
language sql stable security definer set search_path = '' as $$
  select p.user_id, coalesce(nullif(btrim(pr.nom), ''), 'Étudiant'), pr.photo, p.role, p.parti_le is null, pr.desactive_le is not null
  from public.conversation_membres p
  left join public.profils pr on pr.id = p.user_id
  where p.conversation_id = p_conversation and public.est_participant(p_conversation)
  order by p.parti_le is null desc, (p.role = 'proprietaire') desc, (p.role = 'admin') desc, pr.nom
  limit 60
$$;

create or replace function public.chercher_membres(p_q text) returns table (id uuid, nom text, photo text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.nom, p.photo from public.profils p
  where auth.uid() is not null
    and char_length(btrim(coalesce(p_q, ''))) between 2 and 60
    and not exists (select 1 from public.profils me where me.id = auth.uid() and me.desactive_le is not null)
    and p.id <> auth.uid() and p.desactive_le is null and (not p.messagerie_cachee or public.msg_est_admin()) and nullif(btrim(p.nom), '') is not null
    and p.nom ilike '%' || replace(replace(replace(btrim(p_q), '\', '\\'), '%', '\%'), '_', '\_') || '%'
    and not public.bloque_entre(auth.uid(), p.id)
  order by p.nom
  limit 20
$$;

create or replace function public.mes_blocages() returns table (id uuid, nom text)
language sql stable security definer set search_path = '' as $$
  select b.bloque_id, coalesce(nullif(btrim(p.nom), ''), 'Étudiant') from public.blocages b
  left join public.profils p on p.id = b.bloque_id
  where b.bloqueur_id = auth.uid() order by b.cree_le desc limit 200
$$;

create or replace function public.signaler_message(p_message uuid, p_raison text, p_details text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); m record;
begin
  select x.conversation_id, x.cree_le, x.auteur_id, x.type into m from public.messages x where x.id = p_message;
  if not found or not public.peut_voir_message(m.conversation_id, m.cree_le) then raise exception 'YA:non_membre' using errcode = '42501'; end if;
  if m.type = 'systeme' or m.auteur_id = moi then raise exception 'YA:soi_meme'; end if;
  if p_raison not in ('spam', 'harcelement', 'inapproprie', 'autre') then raise exception 'YA:raison'; end if;
  if (select count(*) from public.message_signalements s where s.auteur_id = moi and s.cree_le > clock_timestamp() - interval '1 day') >= 20 then
    raise exception 'YA:debit';
  end if;
  insert into public.message_signalements (message_id, auteur_id, raison, details)
  values (p_message, moi, p_raison, nullif(left(btrim(coalesce(p_details, '')), 500), ''))
  on conflict (message_id, auteur_id) do nothing;
end;
$$;

create or replace function public.admin_signalements_messages() returns table (
  id bigint, raison text, details text, statut text, cree_le timestamptz, signale_par text,
  auteur_id uuid, auteur text, auteur_desactive boolean, message_supprime boolean)
language sql stable security definer set search_path = '' as $$
  select s.id, s.raison, s.details, s.statut, s.cree_le, coalesce(nullif(btrim(ps.nom), ''), 'Étudiant'),
         m.auteur_id, coalesce(nullif(btrim(pa.nom), ''), 'Étudiant'), pa.desactive_le is not null, m.supprime_le is not null
  from public.message_signalements s
  join public.messages m on m.id = s.message_id
  left join public.profils ps on ps.id = s.auteur_id
  left join public.profils pa on pa.id = m.auteur_id
  where public.est_admin()
  order by s.statut = 'ouvert' desc, s.cree_le desc
  limit 100
$$;

create or replace function public.admin_contexte_signalement(p_signalement bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare s record; m record; r jsonb;
begin
  if not coalesce(public.est_admin(), false) then raise exception 'YA:droits' using errcode = '42501'; end if;
  select * into s from public.message_signalements x where x.id = p_signalement;
  if not found then raise exception 'YA:introuvable'; end if;
  select * into m from public.messages x where x.id = s.message_id;
  select jsonb_build_object(
    'signalement', jsonb_build_object('id', s.id, 'raison', s.raison, 'details', s.details, 'statut', s.statut, 'cree_le', s.cree_le),
    'message_id', m.id,
    'pieces', (select coalesce(jsonb_agg(x.chemin), '[]'::jsonb) from public.message_pieces x where x.message_id = m.id),
    'contexte', (select coalesce(jsonb_agg(jsonb_build_object(
                   'id', y.id, 'auteur', case when y.auteur_id is null then null else public.msg_nom(y.auteur_id) end, 'type', y.type,
                   'contenu', case when y.supprime_le is null then y.contenu else '' end, 'supprime', y.supprime_le is not null,
                   'cree_le', y.cree_le, 'signale', y.id = m.id) order by y.cree_le), '[]'::jsonb)
                 from (select * from (select z.* from public.messages z where z.conversation_id = m.conversation_id and z.cree_le < m.cree_le order by z.cree_le desc limit 5) a
                       union all select z.* from public.messages z where z.id = m.id
                       union all select * from (select z.* from public.messages z where z.conversation_id = m.conversation_id and z.cree_le > m.cree_le order by z.cree_le limit 5) b) y)
  ) into r;
  insert into public.journal_moderation (admin_id, action, signalement_id, cible_id, details)
  values (auth.uid(), 'consultation', s.id, m.auteur_id, jsonb_build_object('messages', jsonb_array_length(r -> 'contexte'), 'pieces', jsonb_array_length(r -> 'pieces')));
  return r;
end;
$$;

create or replace function public.admin_traiter_signalement(p_signalement bigint, p_statut text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not coalesce(public.est_admin(), false) then raise exception 'YA:droits' using errcode = '42501'; end if;
  if p_statut not in ('ouvert', 'traite', 'rejete') then raise exception 'YA:statut'; end if;
  update public.message_signalements set statut = p_statut, traite_le = clock_timestamp(), traite_par = auth.uid() where id = p_signalement;
  if not found then raise exception 'YA:introuvable'; end if;
  insert into public.journal_moderation (admin_id, action, signalement_id) values (auth.uid(), 'statut:' || p_statut, p_signalement);
end;
$$;

create or replace function public.admin_desactiver_compte(p_user uuid, p_desactiver boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not coalesce(public.est_admin(), false) then raise exception 'YA:droits' using errcode = '42501'; end if;
  if p_user = auth.uid() then raise exception 'YA:soi_meme'; end if;
  update public.profils set desactive_le = case when p_desactiver then clock_timestamp() end where id = p_user;
  if not found then raise exception 'YA:introuvable'; end if;
  insert into public.journal_moderation (admin_id, action, cible_id) values (auth.uid(), case when p_desactiver then 'desactivation' else 'reactivation' end, p_user);
end;
$$;

create or replace function public.peut_deposer_piece(n text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare moi uuid := auth.uid(); c uuid;
begin
  if moi is null or coalesce(n, '') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(webp|jpg|png)$' then
    return false;
  end if;
  c := public.uuid_sur(split_part(n, '/', 1));
  if exists (select 1 from public.profils p where p.id = moi and p.desactive_le is not null) then return false; end if;
  if not exists (select 1 from public.conversation_membres p where p.conversation_id = c and p.user_id = moi and p.parti_le is null) then return false; end if;
  if (select count(*) from storage.objects o where o.bucket_id = 'chat-pieces' and o.owner_id = moi::text and o.created_at > clock_timestamp() - interval '1 hour') >= 40 then
    return false;
  end if;
  return true;
end;
$$;

create or replace function public.peut_voir_piece(n text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.message_pieces p join public.messages m on m.id = p.message_id
                 where p.chemin = n and m.supprime_le is null and public.peut_voir_message(m.conversation_id, m.cree_le))
$$;

create or replace function public.peut_supprimer_piece(n text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from storage.objects o where o.bucket_id = 'chat-pieces' and o.name = n and o.owner_id = auth.uid()::text)
     and not exists (select 1 from public.message_pieces p join public.messages m on m.id = p.message_id where p.chemin = n and m.supprime_le is null)
$$;

create or replace function public.admin_piece_signalee(n text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.est_admin(), false)
     and exists (select 1 from public.message_pieces p join public.message_signalements s on s.message_id = p.message_id where p.chemin = n)
$$;

create or replace function public.profils_garde_messagerie() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.desactive_le is distinct from old.desactive_le and not coalesce(public.est_admin(), false) then new.desactive_le := old.desactive_le; end if;
  return new;
end;
$$;
drop trigger if exists garde_messagerie on public.profils;
create trigger garde_messagerie before update on public.profils for each row execute function public.profils_garde_messagerie();

create or replace function public.messages_garde() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.id <> old.id or new.conversation_id <> old.conversation_id or new.cree_le <> old.cree_le or new.type <> old.type
     or (new.auteur_id is distinct from old.auteur_id and new.auteur_id is not null) then
    raise exception 'YA:immuable' using errcode = '42501';
  end if;
  return new;
end;
$$;
drop trigger if exists garde on public.messages;
create trigger garde before update on public.messages for each row execute function public.messages_garde();

alter table public.conversations        enable row level security;
alter table public.conversation_membres enable row level security;
alter table public.messages             enable row level security;
alter table public.message_pieces       enable row level security;
alter table public.message_signalements enable row level security;
alter table public.blocages             enable row level security;
alter table public.journal_moderation   enable row level security;

revoke all on public.conversations, public.conversation_membres, public.messages, public.message_pieces,
  public.message_signalements, public.blocages, public.journal_moderation from anon, authenticated;
grant select on public.conversations, public.conversation_membres, public.messages, public.message_pieces,
  public.message_signalements, public.journal_moderation to authenticated;
grant select, insert, delete on public.blocages to authenticated;

drop policy if exists "conversations : les miennes" on public.conversations;
drop policy if exists "membres : mes conversations" on public.conversation_membres;
drop policy if exists "messages : mes conversations" on public.messages;
drop policy if exists "pièces : messages visibles" on public.message_pieces;
drop policy if exists "signalements de messages : les miens" on public.message_signalements;
drop policy if exists "blocages : lire les miens" on public.blocages;
drop policy if exists "blocages : bloquer" on public.blocages;
drop policy if exists "blocages : débloquer" on public.blocages;
drop policy if exists "journal de modération : admin" on public.journal_moderation;
create policy "conversations : les miennes" on public.conversations for select to authenticated using (public.est_participant(id));
create policy "membres : mes conversations" on public.conversation_membres for select to authenticated using (public.est_participant(conversation_id));
create policy "messages : mes conversations" on public.messages for select to authenticated using (public.peut_voir_message(conversation_id, cree_le));
create policy "pièces : messages visibles" on public.message_pieces for select to authenticated
  using (exists (select 1 from public.messages m where m.id = message_id and m.supprime_le is null));
create policy "signalements de messages : les miens" on public.message_signalements for select to authenticated using (auteur_id = (select auth.uid()));
create policy "blocages : lire les miens" on public.blocages for select to authenticated using (bloqueur_id = (select auth.uid()));
create policy "blocages : bloquer" on public.blocages for insert to authenticated
  with check (bloqueur_id = (select auth.uid()) and bloque_id <> (select auth.uid()));
create policy "blocages : débloquer" on public.blocages for delete to authenticated using (bloqueur_id = (select auth.uid()));
create policy "journal de modération : admin" on public.journal_moderation for select to authenticated using ((select public.est_admin()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('chat-pieces', 'chat-pieces', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "chat : déposer" on storage.objects;
drop policy if exists "chat : lire" on storage.objects;
drop policy if exists "chat : supprimer" on storage.objects;
create policy "chat : déposer" on storage.objects for insert to authenticated
  with check (bucket_id = 'chat-pieces' and public.peut_deposer_piece(name));
create policy "chat : lire" on storage.objects for select to authenticated
  using (bucket_id = 'chat-pieces' and (public.peut_voir_piece(name) or public.peut_supprimer_piece(name) or public.admin_piece_signalee(name)));
create policy "chat : supprimer" on storage.objects for delete to authenticated
  using (bucket_id = 'chat-pieces' and public.peut_supprimer_piece(name));

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig, p.proname from pg_proc p
           where p.pronamespace = 'public'::regnamespace and p.proname in (
             'uuid_sur', 'est_participant', 'peut_voir_message', 'bloque_entre', 'msg_moi', 'msg_est_admin', 'msg_nom', 'msg_systeme', 'msg_role',
             'conversation_directe', 'creer_groupe', 'ajouter_membres', 'retirer_membre', 'quitter_groupe', 'renommer_groupe', 'changer_role',
             'envoyer_message', 'modifier_message', 'supprimer_message', 'marquer_lu', 'messages_non_lus', 'mes_conversations',
             'membres_conversation', 'chercher_membres', 'mes_blocages', 'signaler_message', 'admin_signalements_messages',
             'admin_contexte_signalement', 'admin_traiter_signalement', 'admin_desactiver_compte',
             'peut_deposer_piece', 'peut_voir_piece', 'peut_supprimer_piece', 'admin_piece_signalee',
             'profils_garde_messagerie', 'messages_garde')
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    if f.proname not in ('msg_moi', 'msg_est_admin', 'msg_nom', 'msg_systeme', 'msg_role', 'profils_garde_messagerie', 'messages_garde') then
      execute format('grant execute on function %s to authenticated', f.sig);
    end if;
  end loop;
end $$;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages') then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;

select 'ok' as messagerie;
