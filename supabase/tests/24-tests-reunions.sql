\set ON_ERROR_STOP 1
create function public.t_echoue(q text, attendu text) returns boolean language plpgsql as $$
begin
  execute q;
  return false;
exception when others then
  return sqlstate = attendu or position(attendu in sqlerrm) > 0;
end;
$$;
grant execute on function public.t_echoue(text, text) to anon, authenticated;

insert into auth.users (id, email, raw_user_meta_data) values ('21212121-0000-4000-8000-000000000021', 'prof@test.local', '{"nom":"Prof"}'), ('22222222-0000-4000-8000-000000000022', 'ea@test.local', '{"nom":"Eleve A"}'), ('23232323-0000-4000-8000-000000000023', 'eb@test.local', '{"nom":"Eleve B"}'), ('24242424-0000-4000-8000-000000000024', 'ec@test.local', '{"nom":"Hors groupe"}');
insert into public.conversations (id, type, titre, cree_par) values ('25252525-0000-4000-8000-000000000025', 'groupe', 'Cours RDM', '21212121-0000-4000-8000-000000000021');
insert into public.conversation_membres (conversation_id, user_id, role) values ('25252525-0000-4000-8000-000000000025', '21212121-0000-4000-8000-000000000021', 'proprietaire'), ('25252525-0000-4000-8000-000000000025', '22222222-0000-4000-8000-000000000022', 'membre'), ('25252525-0000-4000-8000-000000000025', '23232323-0000-4000-8000-000000000023', 'membre');

set role authenticated; set request.jwt.claim.sub = '21212121-0000-4000-8000-000000000021';
do $$
declare r jsonb := public.reunion_entrer('25252525-0000-4000-8000-000000000025', gen_random_uuid());
begin
  if r ->> 'etat' <> 'present' or r ->> 'role' <> 'hote' then raise exception 'ÉCHEC : création %', r; end if;
  perform set_config('essai.reu', r ->> 'id', false);
  if not exists (select 1 from public.messages where type = 'appel' and contenu::jsonb ->> 'e' = 'debut') then raise exception 'ÉCHEC : annonce'; end if;
  raise notice 'OK  réunion lancée : organisateur désigné, groupe prévenu';
end $$;
set request.jwt.claim.sub = '24242424-0000-4000-8000-000000000024';
do $$ begin
  if exists (select 1 from public.reunions) or exists (select 1 from public.reunion_membres) or not public.t_echoue('select public.reunion_entrer(''25252525-0000-4000-8000-000000000025'', gen_random_uuid())', 'YA:non_membre') then raise exception 'ÉCHEC : intrus'; end if;
  raise notice 'OK  hors du groupe : réunion invisible et fermée';
end $$;
set request.jwt.claim.sub = '22222222-0000-4000-8000-000000000022';
do $$
declare r jsonb := public.reunion_entrer('25252525-0000-4000-8000-000000000025', '2a2a2a2a-0000-4000-8000-00000000002a'); i uuid := current_setting('essai.reu')::uuid; u text;
begin
  if r ->> 'id' <> i::text or r ->> 'role' <> 'membre' then raise exception 'ÉCHEC : entrée %', r; end if;
  perform public.reunion_moi(i, '{"micro": true, "camera": true, "main": true}');
  if not (select micro and camera and main_le is not null from public.reunion_membres where user_id = auth.uid()) then raise exception 'ÉCHEC : réglages'; end if;
  raise notice 'OK  un membre entre, allume son micro et lève la main';
  foreach u in array array['muet_tous', 'finir'] loop
    if not public.t_echoue(format('select public.reunion_agir(%L, %L)', i, u), '42501') then raise exception 'ÉCHEC : % par un membre', u; end if;
  end loop;
  if not public.t_echoue(format('select public.reunion_agir(%L, ''exclure'', %L)', i, '21212121-0000-4000-8000-000000000021'), '42501') or not public.t_echoue(format('select public.reunion_regler(%L, ''{"verrou": true}'')', i), '42501')
     or not public.t_echoue('update public.reunion_membres set role = ''hote''', '42501') or not public.t_echoue(format('select public.reunion_clore(%L)', i), '42501') then raise exception 'ÉCHEC : pouvoirs d''organisateur'; end if;
  raise notice 'OK  un membre ne peut ni couper les autres, ni exclure, ni se nommer organisateur';
end $$;
set request.jwt.claim.sub = '21212121-0000-4000-8000-000000000021';
do $$
declare i uuid := current_setting('essai.reu')::uuid;
begin
  perform public.reunion_agir(i, 'muet', '22222222-0000-4000-8000-000000000022');
  if (select micro from public.reunion_membres where user_id = '22222222-0000-4000-8000-000000000022') then raise exception 'ÉCHEC : muet'; end if;
  perform public.reunion_regler(i, '{"micro_libre": false, "camera_libre": false, "partage_libre": false, "salle_attente": true}');
  if (select camera from public.reunion_membres where user_id = '22222222-0000-4000-8000-000000000022') then raise exception 'ÉCHEC : caméras'; end if;
  raise notice 'OK  l''organisateur coupe un micro et interdit les caméras';
end $$;
set request.jwt.claim.sub = '22222222-0000-4000-8000-000000000022';
do $$ declare i uuid := current_setting('essai.reu')::uuid; begin
  if not public.t_echoue(format('select public.reunion_moi(%L, ''{"micro": true}'')', i), 'YA:reunion_micro') or not public.t_echoue(format('select public.reunion_moi(%L, ''{"camera": true}'')', i), 'YA:reunion_camera')
     or not public.t_echoue(format('select public.reunion_moi(%L, ''{"partage": true}'')', i), 'YA:reunion_partage') then raise exception 'ÉCHEC : interdiction contournée'; end if;
  raise notice 'OK  micro, caméra et partage interdits : impossible de les rallumer';
end $$;
set request.jwt.claim.sub = '23232323-0000-4000-8000-000000000023';
do $$ declare r jsonb := public.reunion_entrer('25252525-0000-4000-8000-000000000025', gen_random_uuid()); begin
  if r ->> 'etat' <> 'attente' or not public.t_echoue(format('select public.reunion_signal(%L, %L, ''{"t":"x"}'')', current_setting('essai.reu'), '21212121-0000-4000-8000-000000000021'), 'YA:reunion_finie') then raise exception 'ÉCHEC : salle d''attente'; end if;
  raise notice 'OK  salle d''attente : rien ne passe avant l''accord de l''organisateur';
end $$;
set request.jwt.claim.sub = '21212121-0000-4000-8000-000000000021';
do $$ declare i uuid := current_setting('essai.reu')::uuid; begin
  perform public.reunion_agir(i, 'admettre', '23232323-0000-4000-8000-000000000023'); perform public.reunion_agir(i, 'parole', '22222222-0000-4000-8000-000000000022'); perform public.reunion_agir(i, 'cohote', '23232323-0000-4000-8000-000000000023');
end $$;
set request.jwt.claim.sub = '22222222-0000-4000-8000-000000000022';
do $$ declare i uuid := current_setting('essai.reu')::uuid; begin
  perform public.reunion_moi(i, '{"micro": true}');
  raise notice 'OK  parole donnée à une seule personne';
  perform public.reunion_signal(i, '23232323-0000-4000-8000-000000000023', '{"t":"offre"}');
end $$;
set request.jwt.claim.sub = '21212121-0000-4000-8000-000000000021';
do $$ begin
  if exists (select 1 from public.reunion_signaux) then raise exception 'ÉCHEC : signal lu par un autre'; end if;
  raise notice 'OK  échanges techniques lisibles seulement par leur destinataire';
end $$;
set request.jwt.claim.sub = '23232323-0000-4000-8000-000000000023';
do $$ declare i uuid := current_setting('essai.reu')::uuid; begin
  if (select count(*) from public.reunion_signaux) <> 1 then raise exception 'ÉCHEC : signal perdu'; end if;
  if not public.t_echoue(format('select public.reunion_agir(%L, ''exclure'', %L)', i, '21212121-0000-4000-8000-000000000021'), '42501') or not public.t_echoue(format('select public.reunion_agir(%L, ''finir'')', i), '42501') then raise exception 'ÉCHEC : coanimateur contre organisateur'; end if;
  if not public.reunion_battre(i, (select session from public.reunion_membres where user_id = auth.uid())) or public.reunion_battre(i, gen_random_uuid()) then raise exception 'ÉCHEC : battement'; end if;
  perform public.reunion_agir(i, 'exclure', '22222222-0000-4000-8000-000000000022');
  raise notice 'OK  coanimateur : aide à gérer, sans pouvoir sur l''organisateur';
end $$;
set request.jwt.claim.sub = '22222222-0000-4000-8000-000000000022';
do $$ begin
  if not public.t_echoue('select public.reunion_entrer(''25252525-0000-4000-8000-000000000025'', gen_random_uuid())', 'YA:reunion_exclu') then raise exception 'ÉCHEC : retour après exclusion'; end if;
  if exists (select 1 from public.reunion_liste_presence(current_setting('essai.reu')::uuid)) then raise exception 'ÉCHEC : présence lue par un membre'; end if;
  raise notice 'OK  personne exclue : ne peut pas revenir';
end $$;
set request.jwt.claim.sub = '21212121-0000-4000-8000-000000000021';
do $$ declare i uuid := current_setting('essai.reu')::uuid; s uuid; begin
  if (select count(*) from public.reunion_liste_presence(i)) <> 3 then raise exception 'ÉCHEC : liste de présence'; end if;
  raise notice 'OK  liste de présence réservée aux organisateurs';
  select session into s from public.reunion_membres where user_id = auth.uid();
  perform public.reunion_sortir(i, s);
end $$;
set request.jwt.claim.sub = '23232323-0000-4000-8000-000000000023';
do $$ declare i uuid := current_setting('essai.reu')::uuid; begin
  if (select role from public.reunion_membres where user_id = auth.uid()) <> 'hote' then raise exception 'ÉCHEC : relève'; end if;
  raise notice 'OK  l''organisateur part : le coanimateur prend la suite';
  perform public.reunion_agir(i, 'finir');
end $$;
do $$ begin
  if (select etat from public.reunions) <> 'finie' or not exists (select 1 from public.messages where type = 'systeme' and contenu::jsonb ->> 'a' = 'reunion' and contenu::jsonb ->> 'n' = '3') then raise exception 'ÉCHEC : fin'; end if;
  raise notice 'OK  réunion terminée pour tous, résumé dans le groupe';
end $$;
reset role; reset request.jwt.claim.sub;
do $$ declare r uuid; n integer; begin
  insert into public.reunions (conversation_id) values ('25252525-0000-4000-8000-000000000025') returning id into r;
  insert into public.reunion_membres (reunion_id, user_id, session, etat, role, entre_le) values (r, '21212121-0000-4000-8000-000000000021', gen_random_uuid(), 'present', 'hote', now() - interval '5 minutes');
  insert into public.reunion_presence values (r, '21212121-0000-4000-8000-000000000021', now() - interval '3 minutes');
  n := public.reunions_nettoyer();
  if (select etat from public.reunions where id = r) <> 'finie' then raise exception 'ÉCHEC : réunion abandonnée'; end if;
  raise notice 'OK  réunion abandonnée : fermée toute seule';
end $$;
set role anon;
do $$ begin
  if not public.t_echoue('select count(*) from public.reunions', '42501') or not public.t_echoue('select public.reunion_entrer(''25252525-0000-4000-8000-000000000025'', gen_random_uuid())', '42501') then raise exception 'ÉCHEC : visiteur'; end if;
  raise notice 'OK  visiteur : aucun accès aux réunions';
end $$;
reset role;
drop function public.t_echoue(text, text);
