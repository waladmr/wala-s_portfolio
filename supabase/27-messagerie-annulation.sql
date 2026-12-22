do $$
begin
  if exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages') then
    alter publication supabase_realtime drop table public.messages;
  end if;
end $$;

drop policy if exists "chat : déposer" on storage.objects;
drop policy if exists "chat : lire" on storage.objects;
drop policy if exists "chat : supprimer" on storage.objects;

drop trigger if exists garde_messagerie on public.profils;
drop trigger if exists garde on public.messages;

drop function if exists public.admin_piece_signalee(text), public.peut_supprimer_piece(text), public.peut_voir_piece(text), public.peut_deposer_piece(text),
  public.admin_desactiver_compte(uuid, boolean), public.admin_traiter_signalement(bigint, text), public.admin_contexte_signalement(bigint),
  public.admin_signalements_messages(), public.signaler_message(uuid, text, text), public.mes_blocages(), public.chercher_membres(text),
  public.membres_conversation(uuid), public.mes_conversations(), public.messages_non_lus(), public.marquer_lu(uuid), public.supprimer_message(uuid),
  public.modifier_message(uuid, text), public.envoyer_message(uuid, uuid, text, jsonb), public.changer_role(uuid, uuid, text),
  public.renommer_groupe(uuid, text), public.quitter_groupe(uuid), public.retirer_membre(uuid, uuid), public.ajouter_membres(uuid, uuid[]),
  public.creer_groupe(text, uuid[]), public.conversation_directe(uuid), public.msg_role(uuid, uuid), public.msg_systeme(uuid, jsonb),
  public.msg_nom(uuid), public.msg_est_admin(), public.msg_moi(), public.bloque_entre(uuid, uuid), public.peut_voir_message(uuid, timestamptz),
  public.est_participant(uuid), public.uuid_sur(text), public.profils_garde_messagerie(), public.messages_garde();

drop table if exists public.journal_moderation, public.blocages, public.message_signalements, public.message_pieces,
  public.messages, public.conversation_membres, public.conversations;

alter table public.profils drop column if exists messagerie_cachee;
alter table public.profils drop column if exists desactive_le;

select 'Messagerie retirée. Le bucket chat-pieces reste : videz-le depuis Storage avant de le supprimer.' as annulation;
