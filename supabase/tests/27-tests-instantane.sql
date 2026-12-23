\set ON_ERROR_STOP 1
begin;
create schema if not exists realtime;
create table realtime.essai (donnees jsonb, evenement text, sujet text);
create function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language plpgsql as $$
begin
  if private then raise exception 'privé'; end if;
  insert into realtime.essai values (payload, event, topic);
end $$;
alter table public.profils disable trigger user;
update public.profils set desactive_le = null where id in ('a1a1a1a1-0000-4000-8000-000000000001', 'b2b2b2b2-0000-4000-8000-000000000002');
insert into public.notif_appareils (user_id) values ('a1a1a1a1-0000-4000-8000-000000000001'), ('b2b2b2b2-0000-4000-8000-000000000002') on conflict do nothing;
do $$
declare a uuid := 'a1a1a1a1-0000-4000-8000-000000000001'; b uuid := 'b2b2b2b2-0000-4000-8000-000000000002'; g uuid := gen_random_uuid(); ka text; r record;
begin
  select 'appareil-' || cle into ka from public.notif_appareils where user_id = a;
  insert into public.conversations (id, type, titre, cree_par) values (g, 'groupe', 'Instantané', b);
  insert into public.conversation_membres (conversation_id, user_id, role) values (g, a, 'membre'), (g, b, 'proprietaire');
  insert into public.messages (conversation_id, auteur_id, contenu) values (g, b, 'Très secret');
  if (select count(*) from realtime.essai) <> 1 or not exists (select 1 from realtime.essai where sujet = ka and evenement = 'message') then raise exception 'ÉCHEC : signal message'; end if;
  raise notice 'OK  instantané : le destinataire est prévenu, pas l''auteur';
  if exists (select 1 from realtime.essai e where e::text like '%secret%') then raise exception 'ÉCHEC : texte transmis'; end if;
  raise notice 'OK  instantané : le texte du message n''est pas transmis';
  delete from realtime.essai;
  insert into public.appels (conversation_id, appelant_id, appele_id, video) values (g, b, a, true);
  select * into r from realtime.essai;
  if r.sujet is distinct from ka or r.evenement <> 'appel' or r.donnees ->> 'video' <> 'true' or r.donnees ->> 'conversation' <> g::text then raise exception 'ÉCHEC : appel %', r; end if;
  raise notice 'OK  instantané : appel signalé à la bonne personne';
  delete from realtime.essai;
  update public.profils set desactive_le = now() where id = a;
  insert into public.messages (conversation_id, auteur_id, contenu) values (g, b, 'Encore');
  if exists (select 1 from realtime.essai) then raise exception 'ÉCHEC : compte suspendu prévenu'; end if;
  raise notice 'OK  instantané : compte suspendu, aucun signal';
  update public.profils set desactive_le = null where id = a;
  insert into public.annonces (titre) values ('Essai');
  if (select count(*) from realtime.essai where evenement = 'annonce') < 2 then raise exception 'ÉCHEC : annonce'; end if;
  raise notice 'OK  instantané : annonce signalée à tous';
  drop table realtime.essai;
  insert into public.messages (conversation_id, auteur_id, contenu) values (g, b, 'Panne');
  raise notice 'OK  instantané : une panne du signal ne bloque pas le message';
end $$;
do $$ begin
  if has_function_privilege('authenticated', 'public.prevenir_appareils(uuid[], text, jsonb)', 'execute') then raise exception 'ÉCHEC : fonction appelable'; end if;
  raise notice 'OK  instantané : signal impossible à déclencher depuis l''app';
end $$;
rollback;
