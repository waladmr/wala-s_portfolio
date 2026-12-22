create table if not exists public.message_reactions (
  message_id       uuid not null references public.messages (id) on delete cascade,
  conversation_id  uuid not null references public.conversations (id) on delete cascade,
  user_id          uuid not null references auth.users (id) on delete cascade,
  emoji            text check (emoji in ('❤️', '😂', '😮', '😢', '😡', '👍', '👎', '🔥', '👏', '🎉', '💯', '🙏', '✅', '❌', '💡', '🤔', '👀', '😍', '🥳', '😅', '💪', '🚀', '⚙️', '📐')),
  modifie_le       timestamptz not null default clock_timestamp(),
  primary key (message_id, user_id)
);
create index if not exists message_reactions_auteur on public.message_reactions (user_id, modifie_le desc);
create index if not exists message_reactions_conversation on public.message_reactions (conversation_id);

create or replace function public.reagir_message(p_message uuid, p_emoji text) returns void
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); m record; d timestamptz := clock_timestamp();
begin
  select x.conversation_id, x.cree_le, x.type, x.supprime_le, c.type as genre into m
  from public.messages x join public.conversations c on c.id = x.conversation_id where x.id = p_message;
  if not found or not public.peut_voir_message(m.conversation_id, m.cree_le) then raise exception 'YA:non_membre' using errcode = '42501'; end if;
  if m.type = 'systeme' or m.supprime_le is not null then raise exception 'YA:reaction'; end if;
  if p_emoji is not null and p_emoji not in ('❤️', '😂', '😮', '😢', '😡', '👍', '👎', '🔥', '👏', '🎉', '💯', '🙏', '✅', '❌', '💡', '🤔', '👀', '😍', '🥳', '😅', '💪', '🚀', '⚙️', '📐') then
    raise exception 'YA:reaction';
  end if;
  if m.genre = 'direct' and exists (select 1 from public.conversation_membres p
                                    where p.conversation_id = m.conversation_id and p.user_id <> moi and public.bloque_entre(moi, p.user_id)) then
    raise exception 'YA:bloque';
  end if;
  if (select count(*) from public.message_reactions r where r.user_id = moi and r.modifie_le > d - interval '1 minute') >= 40
     or exists (select 1 from public.message_reactions r where r.message_id = p_message and r.user_id = moi and r.modifie_le > d - interval '150 milliseconds') then
    raise exception 'YA:debit';
  end if;
  insert into public.message_reactions (message_id, conversation_id, user_id, emoji, modifie_le)
  values (p_message, m.conversation_id, moi, p_emoji, d)
  on conflict (message_id, user_id) do update set emoji = excluded.emoji, modifie_le = excluded.modifie_le;
end;
$$;
revoke all on function public.reagir_message(uuid, text) from public, anon;
grant execute on function public.reagir_message(uuid, text) to authenticated;

alter table public.message_reactions enable row level security;
revoke all on public.message_reactions from anon, authenticated;
grant select on public.message_reactions to authenticated;
drop policy if exists "réactions : messages visibles" on public.message_reactions;
create policy "réactions : messages visibles" on public.message_reactions for select to authenticated
  using (exists (select 1 from public.messages m where m.id = message_id and m.supprime_le is null));

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'message_reactions') then
    alter publication supabase_realtime add table public.message_reactions;
  end if;
end $$;

select 'ok' as reactions;
