create or replace function public.prevenir_appareils(p_membres uuid[], p_evenement text, p_donnees jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare a record;
begin
  if to_regprocedure('realtime.send(jsonb,text,text,boolean)') is null then return; end if;
  for a in select n.cle from public.notif_appareils n join public.profils p on p.id = n.user_id and p.desactive_le is null
           where p_membres is null or n.user_id = any (p_membres) loop
    execute 'select realtime.send($1, $2, $3, false)' using coalesce(p_donnees, '{}'::jsonb), p_evenement, 'appareil-' || a.cle::text;
  end loop;
exception when others then return;
end;
$$;

create or replace function public.messages_prevenir() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.type <> 'systeme' and new.auteur_id is not null then
    perform public.prevenir_appareils(array(select cm.user_id from public.conversation_membres cm
      where cm.conversation_id = new.conversation_id and cm.parti_le is null and cm.user_id <> new.auteur_id), 'message', '{}');
  end if;
  return null;
end;
$$;

create or replace function public.appels_prevenir() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.etat = 'sonne' then
    perform public.prevenir_appareils(array[new.appele_id], 'appel', jsonb_build_object('conversation', new.conversation_id, 'video', new.video,
      'nom', (select coalesce(nullif(btrim(p.nom), ''), 'Étudiant') from public.profils p where p.id = new.appelant_id)));
  end if;
  return null;
end;
$$;

create or replace function public.invitations_prevenir() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.etat = 'attente' then
    perform public.prevenir_appareils(array[new.a_id], 'invitation', jsonb_build_object(
      'nom', (select coalesce(nullif(btrim(p.nom), ''), 'Étudiant') from public.profils p where p.id = new.de_id)));
  end if;
  return null;
end;
$$;

create or replace function public.annonces_prevenir() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.prevenir_appareils(null, 'annonce', '{}');
  return null;
end;
$$;

revoke all on function public.prevenir_appareils(uuid[], text, jsonb), public.messages_prevenir(), public.appels_prevenir(),
  public.invitations_prevenir(), public.annonces_prevenir() from public, anon, authenticated;

drop trigger if exists messages_prevenir on public.messages;
create trigger messages_prevenir after insert on public.messages for each row execute function public.messages_prevenir();
drop trigger if exists appels_prevenir on public.appels;
create trigger appels_prevenir after insert on public.appels for each row execute function public.appels_prevenir();
drop trigger if exists invitations_prevenir on public.invitations;
create trigger invitations_prevenir after insert on public.invitations for each row execute function public.invitations_prevenir();
drop trigger if exists annonces_prevenir on public.annonces;
create trigger annonces_prevenir after insert on public.annonces for each row execute function public.annonces_prevenir();

select 'ok' as instantane;
