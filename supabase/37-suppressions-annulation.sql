drop function if exists public.supprimer_conversation(uuid, boolean), public.masquer_message(uuid);
alter policy "messages : mes conversations" on public.messages using (public.peut_voir_message(conversation_id, cree_le));
create or replace function public.peut_voir_message(c uuid, d timestamptz) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.conversation_membres p
                 where p.conversation_id = c and p.user_id = auth.uid() and p.parti_le is null and d >= p.rejoint_le)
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

drop table if exists public.messages_masques, public.effacements;
