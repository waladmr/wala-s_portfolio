create table if not exists public.effacements (
  conversation_id  uuid not null references public.conversations (id) on delete cascade,
  user_id          uuid not null references auth.users (id) on delete cascade,
  le               timestamptz not null default clock_timestamp(),
  cachee           boolean not null default true,
  primary key (conversation_id, user_id)
);
create index if not exists effacements_membre on public.effacements (user_id);
create table if not exists public.messages_masques (
  user_id     uuid not null references auth.users (id) on delete cascade,
  message_id  uuid not null references public.messages (id) on delete cascade,
  primary key (user_id, message_id)
);
create index if not exists messages_masques_message on public.messages_masques (message_id);

alter table public.effacements enable row level security;
alter table public.messages_masques enable row level security;
revoke all on public.effacements, public.messages_masques from anon, authenticated;
grant select on public.effacements, public.messages_masques to authenticated;
drop policy if exists "effacements : les miens" on public.effacements;
create policy "effacements : les miens" on public.effacements for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "messages masqués : les miens" on public.messages_masques;
create policy "messages masqués : les miens" on public.messages_masques for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.peut_voir_message(c uuid, d timestamptz) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.conversation_membres p
                 where p.conversation_id = c and p.user_id = auth.uid() and p.parti_le is null and d >= p.rejoint_le)
     and not exists (select 1 from public.effacements e where e.conversation_id = c and e.user_id = auth.uid() and d <= e.le)
$$;

alter policy "messages : mes conversations" on public.messages
  using (public.peut_voir_message(conversation_id, cree_le)
         and not exists (select 1 from public.messages_masques k where k.message_id = messages.id and k.user_id = (select auth.uid())));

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
  left join public.effacements e on e.conversation_id = p.conversation_id and e.user_id = p.user_id
  left join lateral (select x.user_id from public.conversation_membres x
                     where c.type = 'direct' and x.conversation_id = c.id and x.user_id <> p.user_id limit 1) o on true
  left join public.profils op on op.id = o.user_id
  left join lateral (select m.id, m.type, m.contenu, m.supprime_le, m.auteur_id, m.cree_le from public.messages m
                     where m.conversation_id = c.id and m.cree_le >= p.rejoint_le and (e.le is null or m.cree_le > e.le)
                       and not exists (select 1 from public.messages_masques k where k.message_id = m.id and k.user_id = p.user_id)
                     order by m.cree_le desc limit 1) lm on true
  left join public.profils an on an.id = lm.auteur_id
  where p.user_id = auth.uid() and p.parti_le is null
    and (c.type = 'groupe' or e.user_id is null or not e.cachee or lm.id is not null)
  order by coalesce(lm.cree_le, c.cree_le) desc
  limit 300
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
  update public.effacements e set cachee = false where e.conversation_id = cid and e.user_id = moi and e.cachee;
  return cid;
end;
$$;

create or replace function public.masquer_message(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); m record;
begin
  select x.conversation_id, x.cree_le, x.type into m from public.messages x where x.id = p_id;
  if not found or m.type = 'systeme' or not public.peut_voir_message(m.conversation_id, m.cree_le) then raise exception 'YA:droits' using errcode = '42501'; end if;
  insert into public.messages_masques (user_id, message_id) values (moi, p_id) on conflict do nothing;
end;
$$;

create or replace function public.supprimer_conversation(p_conversation uuid, p_pour_tous boolean default false) returns text[]
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); d timestamptz; p record; chemins text[] := '{}';
begin
  select c.type, x.role into p from public.conversation_membres x join public.conversations c on c.id = x.conversation_id
  where x.conversation_id = p_conversation and x.user_id = moi and x.parti_le is null for update of x;
  if not found then raise exception 'YA:non_membre' using errcode = '42501'; end if;
  if coalesce(p_pour_tous, false) then
    if p.type = 'groupe' and p.role <> 'proprietaire' then raise exception 'YA:droits' using errcode = '42501'; end if;
    if p.type = 'direct' and exists (select 1 from public.conversation_membres x where x.conversation_id = p_conversation and x.user_id <> moi and public.bloque_entre(moi, x.user_id)) then
      raise exception 'YA:bloque';
    end if;
  end if;
  d := clock_timestamp();
  if coalesce(p_pour_tous, false) then
    with vides as (
      update public.messages m set supprime_le = d, contenu = ''
      where m.conversation_id = p_conversation and m.cree_le <= d and m.supprime_le is null and m.type <> 'systeme'
        and not exists (select 1 from public.message_signalements s where s.message_id = m.id)
      returning m.id, m.auteur_id)
    select coalesce(array_agg(x.chemin), '{}') into chemins from vides v join public.message_pieces x on x.message_id = v.id where v.auteur_id = moi;
  end if;
  update public.conversation_membres x set lu_le = d
  where x.conversation_id = p_conversation and x.parti_le is null and (x.user_id = moi or coalesce(p_pour_tous, false));
  insert into public.effacements (conversation_id, user_id, le, cachee)
  select x.conversation_id, x.user_id, d, true from public.conversation_membres x
  where x.conversation_id = p_conversation and x.parti_le is null and (x.user_id = moi or coalesce(p_pour_tous, false))
  on conflict (conversation_id, user_id) do update set le = excluded.le, cachee = true;
  return chemins;
end;
$$;
revoke all on function public.masquer_message(uuid), public.supprimer_conversation(uuid, boolean) from public, anon;
grant execute on function public.masquer_message(uuid), public.supprimer_conversation(uuid, boolean) to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'effacements') then
    alter publication supabase_realtime add table public.effacements;
  end if;
end $$;

select 'ok' as suppressions;
