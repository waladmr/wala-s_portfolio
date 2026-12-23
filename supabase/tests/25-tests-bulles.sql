\set ON_ERROR_STOP 1
begin;
alter table public.profils disable trigger user;
update public.profils set desactive_le = null where id in ('a1a1a1a1-0000-4000-8000-000000000001', 'b2b2b2b2-0000-4000-8000-000000000002');
alter table public.profils enable trigger user;
insert into public.notif_appareils (user_id) values ('a1a1a1a1-0000-4000-8000-000000000001') on conflict do nothing;
do $$
declare
  a uuid := 'a1a1a1a1-0000-4000-8000-000000000001'; b uuid := 'b2b2b2b2-0000-4000-8000-000000000002';
  k uuid; d uuid := gen_random_uuid(); g uuid := gen_random_uuid(); r json; x json;
begin
  select n.cle into k from public.notif_appareils n where n.user_id = a limit 1;
  update public.conversation_membres set lu_le = clock_timestamp() + interval '1 second' where user_id = a;
  if (public.bulles_appareil(k) ->> 'n')::int <> 0 or json_array_length(public.bulles_appareil(k) -> 'discussions') <> 0 then raise exception 'ÉCHEC : bulles attendues vides'; end if;
  raise notice 'OK  bulles : aucune discussion quand tout est lu';
  insert into public.conversations (id, type, titre, cree_par) values (g, 'groupe', 'Groupe essai', b);
  insert into public.conversation_membres (conversation_id, user_id, role, rejoint_le) values (g, a, 'membre', now() - interval '1 hour'), (g, b, 'admin', now() - interval '1 hour');
  select cm.conversation_id into d from public.conversation_membres cm join public.conversations c on c.id = cm.conversation_id and c.type = 'direct'
    join public.conversation_membres o on o.conversation_id = cm.conversation_id and o.user_id = b where cm.user_id = a limit 1;
  insert into public.messages (id, conversation_id, auteur_id, type, contenu, cree_le) values
    (gen_random_uuid(), d, b, 'texte', 'Secret un', now() + interval '1 minute'),
    (gen_random_uuid(), d, b, 'texte', 'Secret deux', now() + interval '2 minutes'),
    (gen_random_uuid(), g, b, 'texte', 'Secret trois', now() + interval '3 minutes'),
    (gen_random_uuid(), g, a, 'texte', 'Le mien', now() + interval '4 minutes');
  r := public.bulles_appareil(k); x := r -> 'discussions';
  if (r ->> 'n')::int <> 3 or json_array_length(x) <> 2 then raise exception 'ÉCHEC : bulles %', r; end if;
  raise notice 'OK  bulles : une entrée par discussion';
  if x -> 0 ->> 'conversation' <> g::text or x -> 0 ->> 'nom' <> 'Groupe essai' or (x -> 0 ->> 'n')::int <> 1
     or x -> 1 ->> 'conversation' <> d::text or (x -> 1 ->> 'n')::int <> 2 then raise exception 'ÉCHEC : contenu %', x; end if;
  raise notice 'OK  bulles : la plus récente d''abord, bon nombre de non lus';
  if r::text like '%Secret%' or r::text like '%@%' then raise exception 'ÉCHEC : texte ou e-mail révélé'; end if;
  raise notice 'OK  bulles : ni texte ni e-mail';
  update public.conversation_membres set parti_le = now() where conversation_id = g and user_id = a;
  if json_array_length(public.bulles_appareil(k) -> 'discussions') <> 1 then raise exception 'ÉCHEC : groupe quitté encore visible'; end if;
  raise notice 'OK  bulles : groupe quitté, plus de bulle';
  if public.bulles_appareil(gen_random_uuid()) is not null then raise exception 'ÉCHEC : clé inconnue acceptée'; end if;
  raise notice 'OK  bulles : clé inconnue, aucune réponse';
end $$;
rollback;
