drop trigger if exists messages_prevenir on public.messages;
drop trigger if exists appels_prevenir on public.appels;
drop trigger if exists invitations_prevenir on public.invitations;
drop trigger if exists annonces_prevenir on public.annonces;
drop function if exists public.messages_prevenir(), public.appels_prevenir(), public.invitations_prevenir(), public.annonces_prevenir(), public.prevenir_appareils(uuid[], text, jsonb);
