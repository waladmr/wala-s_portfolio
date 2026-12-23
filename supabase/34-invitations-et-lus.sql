alter table public.profils add column if not exists lecture_cachee boolean not null default false;

create table if not exists public.invitations (
  id          uuid primary key default gen_random_uuid(),
  de_id       uuid not null references auth.users (id) on delete cascade,
  a_id        uuid not null references auth.users (id) on delete cascade,
  message     text check (char_length(message) <= 200),
  etat        text not null default 'attente' check (etat in ('attente', 'acceptee', 'refusee', 'annulee')),
  cree_le     timestamptz not null default clock_timestamp(),
  repondu_le  timestamptz,
  check (de_id <> a_id)
);
create unique index if not exists invitations_paire on public.invitations (least(de_id, a_id), greatest(de_id, a_id)) where etat in ('attente', 'acceptee');
create index if not exists invitations_recues on public.invitations (a_id, cree_le desc);
create index if not exists invitations_envoyees on public.invitations (de_id, cree_le desc);

create table if not exists public.accuses (
  conversation_id  uuid not null references public.conversations (id) on delete cascade,
  user_id          uuid not null references auth.users (id) on delete cascade,
  recu_le          timestamptz,
  lu_le            timestamptz,
  primary key (conversation_id, user_id)
);

create or replace function public.sont_contacts(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.invitations i where i.etat = 'acceptee' and least(i.de_id, i.a_id) = least(a, b) and greatest(i.de_id, i.a_id) = greatest(a, b))
      or exists (select 1 from public.conversations c where c.cle_directe = least(a, b)::text || ':' || greatest(a, b)::text)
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
    if not public.msg_est_admin() and not public.sont_contacts(moi, p_autre) then raise exception 'YA:invitation'; end if;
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
  where m <> moi and exists (select 1 from public.profils p where p.id = m and p.desactive_le is null) and not public.bloque_entre(moi, m)
    and (public.msg_est_admin() or public.sont_contacts(moi, m));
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
    and (public.msg_est_admin() or public.sont_contacts(moi, m))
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

create or replace function public.inviter(p_autre uuid, p_message text default null) returns text
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); x record; txt text := nullif(btrim(coalesce(p_message, '')), '');
begin
  if p_autre is null or p_autre = moi then raise exception 'YA:soi_meme'; end if;
  if not exists (select 1 from public.profils p where p.id = p_autre and p.desactive_le is null) then raise exception 'YA:introuvable'; end if;
  if public.bloque_entre(moi, p_autre) then raise exception 'YA:bloque'; end if;
  if char_length(txt) > 200 then raise exception 'YA:invitation_longue'; end if;
  if public.sont_contacts(moi, p_autre) then return 'contact'; end if;
  perform pg_advisory_xact_lock(hashtext('ya-invitation'), hashtext(least(moi, p_autre)::text || greatest(moi, p_autre)::text));
  select * into x from public.invitations i where i.etat = 'attente' and least(i.de_id, i.a_id) = least(moi, p_autre) and greatest(i.de_id, i.a_id) = greatest(moi, p_autre);
  if found then
    if x.de_id = moi then return 'attente'; end if;
    perform public.repondre_invitation(x.id, true);
    return 'contact';
  end if;
  if exists (select 1 from public.invitations i where i.de_id = moi and i.a_id = p_autre and i.etat = 'refusee' and i.repondu_le > clock_timestamp() - interval '30 days') then return 'attente'; end if;
  if (select count(*) from public.invitations i where i.de_id = moi and i.cree_le > clock_timestamp() - interval '1 day') >= 20
     or (select count(*) from public.invitations i where i.de_id = moi and i.a_id = p_autre and i.cree_le > clock_timestamp() - interval '1 day') >= 3 then
    raise exception 'YA:debit_invitations';
  end if;
  insert into public.invitations (de_id, a_id, message) values (moi, p_autre, txt);
  return 'attente';
end;
$$;

create or replace function public.repondre_invitation(p_invitation uuid, p_accepter boolean) returns uuid
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); x record;
begin
  update public.invitations set etat = case when coalesce(p_accepter, false) then 'acceptee' else 'refusee' end, repondu_le = clock_timestamp()
  where id = p_invitation and a_id = moi and etat = 'attente' returning * into x;
  if not found then raise exception 'YA:introuvable'; end if;
  if x.etat = 'refusee' then return null; end if;
  return public.conversation_directe(x.de_id);
end;
$$;

create or replace function public.annuler_invitation(p_autre uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi();
begin
  update public.invitations set etat = 'annulee', repondu_le = clock_timestamp() where de_id = moi and a_id = p_autre and etat = 'attente';
end;
$$;

create or replace function public.mes_invitations() returns table (id uuid, recue boolean, autre_id uuid, nom text, photo text, message text, cree_le timestamptz)
language sql stable security definer set search_path = '' as $$
  select i.id, i.a_id = auth.uid(), p.id, coalesce(nullif(btrim(p.nom), ''), 'Étudiant'), p.photo, i.message, i.cree_le
  from public.invitations i join public.profils p on p.id = case when i.a_id = auth.uid() then i.de_id else i.a_id end
  where ((i.a_id = auth.uid() and i.etat = 'attente') or (i.de_id = auth.uid() and (i.etat = 'attente' or (i.etat = 'refusee' and i.repondu_le > clock_timestamp() - interval '30 days'))))
    and p.desactive_le is null and not public.bloque_entre(i.de_id, i.a_id)
  order by (i.a_id = auth.uid()) desc, i.cree_le desc limit 100
$$;

create or replace function public.chercher_membres_lien(p_q text, p_contacts boolean default false) returns table (id uuid, nom text, photo text, lien text)
language sql stable security definer set search_path = '' as $$
  select m.id, m.nom, m.photo, m.lien from (
    select c.id, c.nom, c.photo,
      case when public.msg_est_admin() or public.sont_contacts(auth.uid(), c.id) then 'contact'
           when exists (select 1 from public.invitations i where i.a_id = auth.uid() and i.de_id = c.id and i.etat = 'attente') then 'recue'
           when exists (select 1 from public.invitations i where i.de_id = auth.uid() and i.a_id = c.id and (i.etat = 'attente' or (i.etat = 'refusee' and i.repondu_le > clock_timestamp() - interval '30 days'))) then 'attente'
           else 'aucun' end as lien
    from public.chercher_membres(p_q) c) m
  where not coalesce(p_contacts, false) or m.lien = 'contact'
$$;

create or replace function public.marquer_lu(p_conversation uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare moi uuid := auth.uid(); d timestamptz := clock_timestamp(); cache boolean;
begin
  update public.conversation_membres set lu_le = d where conversation_id = p_conversation and user_id = moi and parti_le is null;
  if not found then return; end if;
  select coalesce(p.lecture_cachee, false) into cache from public.profils p where p.id = moi;
  if exists (select 1 from public.accuses a where a.conversation_id = p_conversation and a.user_id = moi and (cache and a.recu_le is not null or a.lu_le is not null)
             and not exists (select 1 from public.messages m where m.conversation_id = p_conversation and m.auteur_id is distinct from moi and m.cree_le > case when cache then a.recu_le else a.lu_le end)) then return; end if;
  insert into public.accuses (conversation_id, user_id, recu_le, lu_le) values (p_conversation, moi, d, case when not cache then d end)
  on conflict (conversation_id, user_id) do update set recu_le = d, lu_le = case when cache then public.accuses.lu_le else d end;
end;
$$;

create or replace function public.marquer_recu() returns void
language sql security definer set search_path = '' as $$
  insert into public.accuses (conversation_id, user_id, recu_le)
  select p.conversation_id, p.user_id, clock_timestamp()
  from public.conversation_membres p join public.conversations c on c.id = p.conversation_id and c.type = 'direct'
  left join public.accuses a on a.conversation_id = p.conversation_id and a.user_id = p.user_id
  where p.user_id = auth.uid() and p.parti_le is null
    and exists (select 1 from public.messages m where m.conversation_id = p.conversation_id and m.auteur_id is distinct from p.user_id and m.cree_le > coalesce(a.recu_le, '-infinity'::timestamptz) and m.cree_le >= p.rejoint_le)
  on conflict (conversation_id, user_id) do update set recu_le = excluded.recu_le
$$;

create or replace function public.peut_voir_accuses(c uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.est_participant(c) and not exists (select 1 from public.profils p where p.id = auth.uid() and p.lecture_cachee)
$$;

alter table public.invitations enable row level security;
alter table public.accuses enable row level security;
revoke all on public.invitations, public.accuses from anon, authenticated;
grant select on public.invitations, public.accuses to authenticated;
revoke select on public.conversation_membres from authenticated;
grant select (conversation_id, user_id, role, rejoint_le, parti_le, ajoute_par) on public.conversation_membres to authenticated;
drop policy if exists "invitations : les miennes" on public.invitations;
drop policy if exists "accusés : mes conversations" on public.accuses;
create policy "invitations : les miennes" on public.invitations for select to authenticated
  using (a_id = (select auth.uid()) or (de_id = (select auth.uid()) and etat <> 'refusee'));
create policy "accusés : mes conversations" on public.accuses for select to authenticated using (public.peut_voir_accuses(conversation_id));

revoke all on function public.sont_contacts(uuid, uuid), public.peut_voir_accuses(uuid) from public, anon, authenticated;
grant execute on function public.peut_voir_accuses(uuid) to authenticated;
revoke all on function public.inviter(uuid, text), public.repondre_invitation(uuid, boolean), public.annuler_invitation(uuid), public.mes_invitations(),
  public.chercher_membres_lien(text, boolean), public.marquer_recu(), public.marquer_lu(uuid) from public, anon;
grant execute on function public.inviter(uuid, text), public.repondre_invitation(uuid, boolean), public.annuler_invitation(uuid), public.mes_invitations(),
  public.chercher_membres_lien(text, boolean), public.marquer_recu(), public.marquer_lu(uuid) to authenticated;

do $$
declare t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['invitations', 'accuses'] loop
      if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end $$;

select 'ok' as invitations_et_lus;
