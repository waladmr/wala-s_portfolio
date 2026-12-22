do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then perform cron.unschedule('nettoyage-messagerie'); end if;
end $$;
drop policy if exists "chat : nettoyage lecture" on storage.objects;
drop policy if exists "chat : nettoyage" on storage.objects;
create or replace function public.peut_voir_piece(n text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.message_pieces p join public.messages m on m.id = p.message_id
                 where p.chemin = n and m.supprime_le is null and public.peut_voir_message(m.conversation_id, m.cree_le))
$$;
drop function if exists public.nettoyer_fichiers(), public.nettoyage_autorise(text), public.piece_a_effacer(text);
drop table if exists public.messagerie_nettoyage;
select 'Suppression automatique arrêtée. Les fichiers déjà effacés ne reviennent pas.' as annulation;
