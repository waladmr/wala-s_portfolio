alter table public.messages add column if not exists reponse_a uuid references public.messages (id) on delete set null;
alter table public.messages add column if not exists epingle_le timestamptz;
alter table public.messages add column if not exists epingle_par uuid references auth.users (id) on delete set null;
create index if not exists messages_reponse on public.messages (reponse_a) where reponse_a is not null;
create index if not exists messages_epingles on public.messages (conversation_id, epingle_le desc) where epingle_le is not null;
create index if not exists messages_epingle_par on public.messages (epingle_par) where epingle_par is not null;

create or replace function public.msg_plat(p text) returns text
language sql immutable parallel safe set search_path = '' as $$
  select translate(replace(replace(lower(coalesce(p, '')), 'œ', 'oe'), 'æ', 'ae'), 'àâäáãåçéèêëíìîïñóòôöõúùûüýÿ’أإآٱىةًٌٍَُِّْٕٓٔـ', 'aaaaaaceeeeiiiinooooouuuuyy''اااايه')
$$;

create or replace function public.repondre_message(p_id uuid, p_conversation uuid, p_contenu text, p_pieces jsonb, p_reponse uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); d timestamptz := clock_timestamp(); r jsonb;
begin
  r := public.envoyer_message(p_id, p_conversation, p_contenu, p_pieces);
  update public.messages m set reponse_a = p_reponse
  where m.id = (r ->> 'id')::uuid and m.auteur_id = moi and m.cree_le >= d and m.reponse_a is null
    and exists (select 1 from public.messages o where o.id = p_reponse and o.id <> m.id and o.conversation_id = p_conversation
                and o.type not in ('systeme', 'appel') and public.peut_voir_message(o.conversation_id, o.cree_le));
  return r;
end;
$$;

create or replace function public.epingler_message(p_message uuid, p_epingler boolean default true) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); m record; d timestamptz := clock_timestamp();
begin
  select x.conversation_id, x.cree_le, x.type, x.supprime_le, c.type as genre into m
  from public.messages x join public.conversations c on c.id = x.conversation_id where x.id = p_message;
  if not found or m.supprime_le is not null or m.type in ('systeme', 'appel') or not public.peut_voir_message(m.conversation_id, m.cree_le) then
    raise exception 'YA:introuvable';
  end if;
  if m.genre = 'groupe' and coalesce(public.msg_role(m.conversation_id, moi), 'membre') = 'membre' then raise exception 'YA:droits' using errcode = '42501'; end if;
  if m.genre = 'direct' and exists (select 1 from public.conversation_membres x where x.conversation_id = m.conversation_id and x.user_id <> moi and public.bloque_entre(moi, x.user_id)) then
    raise exception 'YA:bloque';
  end if;
  perform 1 from public.conversations c where c.id = m.conversation_id for update;
  if not coalesce(p_epingler, false) then
    update public.messages set epingle_le = null, epingle_par = null where id = p_message and epingle_le is not null;
    return null;
  end if;
  if exists (select 1 from public.messages x where x.id = p_message and x.epingle_le is not null) then
    return (select x.epingle_le from public.messages x where x.id = p_message);
  end if;
  if (select count(*) from public.messages x where x.conversation_id = m.conversation_id and x.epingle_le is not null and x.supprime_le is null) >= 3 then
    raise exception 'YA:epingles_trop';
  end if;
  update public.messages set epingle_le = d, epingle_par = moi where id = p_message;
  return d;
end;
$$;

create or replace function public.rechercher_messages(p_conversation uuid, p_texte text, p_avant timestamptz default null)
returns table (id uuid, auteur_id uuid, type text, contenu text, fichier text, cree_le timestamptz)
language sql stable security invoker set search_path = '' as $$
  select m.id, m.auteur_id, m.type, m.contenu, f.nom, m.cree_le
  from public.messages m
  left join lateral (select x.nom from public.message_pieces x where x.message_id = m.id and x.nom is not null limit 1) f on true
  where m.conversation_id = p_conversation and m.supprime_le is null and m.type not in ('systeme', 'appel')
    and (p_avant is null or m.cree_le < p_avant) and char_length(btrim(coalesce(p_texte, ''))) >= 2
    and (select bool_and(position(w in public.msg_plat(m.contenu || ' ' || coalesce(f.nom, ''))) > 0)
         from regexp_split_to_table(btrim(public.msg_plat(left(p_texte, 80))), '\s+') w where w <> '')
  order by m.cree_le desc limit 30
$$;

revoke all on function public.msg_plat(text), public.repondre_message(uuid, uuid, text, jsonb, uuid), public.epingler_message(uuid, boolean),
  public.rechercher_messages(uuid, text, timestamptz) from public, anon, authenticated;
grant execute on function public.msg_plat(text), public.repondre_message(uuid, uuid, text, jsonb, uuid), public.epingler_message(uuid, boolean),
  public.rechercher_messages(uuid, text, timestamptz) to authenticated;

select 'ok' as repondre;
