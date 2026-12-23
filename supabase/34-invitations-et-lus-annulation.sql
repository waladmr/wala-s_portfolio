do $$
declare t text;
begin
  foreach t in array array['invitations', 'accuses'] loop
    if exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime drop table public.%I', t);
    end if;
  end loop;
end $$;
drop function if exists public.marquer_lu(uuid);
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

create or replace function public.marquer_lu(p_conversation uuid) returns void
language sql security definer set search_path = '' as $$
  update public.conversation_membres set lu_le = clock_timestamp()
  where conversation_id = p_conversation and user_id = auth.uid() and parti_le is null
$$;

revoke all on function public.marquer_lu(uuid) from public, anon;
grant execute on function public.marquer_lu(uuid) to authenticated;
grant select on public.conversation_membres to authenticated;
drop function if exists public.inviter(uuid, text), public.repondre_invitation(uuid, boolean), public.annuler_invitation(uuid), public.mes_invitations(),
  public.chercher_membres_lien(text, boolean), public.marquer_recu();
drop table if exists public.invitations, public.accuses;
drop function if exists public.peut_voir_accuses(uuid), public.sont_contacts(uuid, uuid);
alter table public.profils drop column if exists lecture_cachee;
select 'Invitations et accusés retirés.' as annulation;
