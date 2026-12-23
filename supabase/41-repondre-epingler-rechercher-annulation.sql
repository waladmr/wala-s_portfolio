drop function if exists public.rechercher_messages(uuid, text, timestamptz);
drop function if exists public.epingler_message(uuid, boolean);
drop function if exists public.repondre_message(uuid, uuid, text, jsonb, uuid);
drop function if exists public.msg_plat(text);
alter table public.messages drop column if exists reponse_a;
alter table public.messages drop column if exists epingle_le;
alter table public.messages drop column if exists epingle_par;
select 'ok' as annulation;
