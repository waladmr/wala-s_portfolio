\set ON_ERROR_STOP 1
-- Tests de 07-corrections-avant-phase2.sql (après 03-tests-quiz-videos.sql : comptes 1111… étudiante, 2222… admin)
insert into auth.users (id, email, raw_user_meta_data) values ('33333333-3333-3333-3333-333333333333', 'autre@test.local', '{"nom":"Sami"}');

-- 1. Données d'étude : chacun les siennes, personne d'autre
set role anon;
do $$ begin
  begin perform count(*) from public.donnees_etudiant; raise exception 'ÉCHEC : visiteur lit les données d''étude';
  exception when insufficient_privilege then raise notice 'OK  visiteur : données d''étude inaccessibles'; end;
  begin perform public.supprimer_mon_compte(); raise exception 'ÉCHEC : visiteur appelle la suppression';
  exception when insufficient_privilege then raise notice 'OK  visiteur : ne peut pas appeler la suppression de compte'; end;
  if (public.reveil() ->> 'questions_sans_reponse') is null then raise exception 'ÉCHEC : réveil'; end if;
  raise notice 'OK  visiteur : le réveil ne renvoie que des nombres (%)', public.reveil();
end $$;
reset role;

set role authenticated; set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
do $$ declare n int; begin
  insert into public.donnees_etudiant (user_id, cle, valeur, modifie_le) values
    ('11111111-1111-1111-1111-111111111111', 'ya-xp', '120', 1), ('11111111-1111-1111-1111-111111111111', 'ya-todo', '[{"txt":"RDM"}]', 1);
  update public.donnees_etudiant set valeur = '150', modifie_le = 2 where cle = 'ya-xp';
  if (select valeur from public.donnees_etudiant where cle = 'ya-xp') <> '150' then raise exception 'ÉCHEC : données non enregistrées'; end if;
  raise notice 'OK  étudiante : enregistre et modifie ses données d''étude';
  begin insert into public.donnees_etudiant (user_id, cle, valeur, modifie_le) values ('33333333-3333-3333-3333-333333333333', 'ya-xp', '9999', 1); raise exception 'ÉCHEC : écrit chez un autre';
  exception when insufficient_privilege then raise notice 'OK  étudiante : ne peut pas écrire les données d''un autre compte'; end;
  begin insert into public.donnees_etudiant (user_id, cle, valeur, modifie_le) values ('11111111-1111-1111-1111-111111111111', 'pas-ya', 'x', 1); raise exception 'ÉCHEC : clé libre';
  exception when check_violation then raise notice 'OK  étudiante : seules les clés « ya-… » sont acceptées'; end;
  begin insert into public.donnees_etudiant (user_id, cle, valeur, modifie_le) values ('11111111-1111-1111-1111-111111111111', 'ya-gros', repeat('x', 1600000), 1); raise exception 'ÉCHEC : valeur trop grande';
  exception when check_violation then raise notice 'OK  étudiante : une valeur de plus de 1,5 Mo est refusée'; end;
  begin
    insert into public.donnees_etudiant (user_id, cle, valeur, modifie_le) values
      ('11111111-1111-1111-1111-111111111111', 'ya-a1', repeat('x', 1400000), 1), ('11111111-1111-1111-1111-111111111111', 'ya-a2', repeat('x', 1400000), 1),
      ('11111111-1111-1111-1111-111111111111', 'ya-a3', repeat('x', 1400000), 1);
    set constraints all immediate;
    raise exception 'ÉCHEC : quota dépassé accepté';
  exception when program_limit_exceeded then raise notice 'OK  étudiante : au-delà de 4 Mo par compte, refusé'; end;
end $$;
reset role; reset request.jwt.claim.sub;

-- un autre compte ne voit rien, l'admin non plus (données privées)
set role authenticated; set request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
do $$ begin
  if (select count(*) from public.donnees_etudiant) <> 0 then raise exception 'ÉCHEC : un autre compte lit les données'; end if;
  raise notice 'OK  autre étudiant : ne voit pas les données d''étude des autres';
end $$;
reset role; reset request.jwt.claim.sub;
set role authenticated; set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
do $$ begin
  if (select count(*) from public.donnees_etudiant) <> 0 then raise exception 'ÉCHEC : admin lit les données privées'; end if;
  raise notice 'OK  admin : ne lit pas les données d''étude privées des étudiants';
end $$;
reset role; reset request.jwt.claim.sub;

-- 2. Questions : limite d'envoi et signalements
set role authenticated; set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
insert into public.questions (video_id, texte) values ('rdm-ch1-hypotheses', 'Question d''Asma');
reset role; reset request.jwt.claim.sub;
set role authenticated; set request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
do $$ declare q bigint; begin
  for i in 1..5 loop insert into public.questions (video_id, texte) values ('rdm-ch1-hypotheses', 'Question ' || i); end loop;
  begin insert into public.questions (video_id, texte) values ('rdm-ch1-hypotheses', 'Une de trop'); raise exception 'ÉCHEC : pas de limite';
  exception when program_limit_exceeded then raise notice 'OK  étudiant : 6e question en 10 minutes refusée'; end;
  select id into q from public.questions where user_id <> '33333333-3333-3333-3333-333333333333' limit 1;
  insert into public.signalements (question_id, raison) values (q, 'message déplacé');
  begin insert into public.signalements (question_id, raison) values (q, 'encore'); raise exception 'ÉCHEC : double signalement';
  exception when unique_violation then raise notice 'OK  étudiant : signale une question (une seule fois)'; end;
  begin insert into public.signalements (question_id, user_id) values (q, '11111111-1111-1111-1111-111111111111'); raise exception 'ÉCHEC : signale au nom d''un autre';
  exception when insufficient_privilege then raise notice 'OK  étudiant : ne peut pas signaler au nom d''un autre'; end;
end $$;
reset role; reset request.jwt.claim.sub;
set role authenticated; set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
do $$ begin
  if (select count(*) from public.signalements) <> 0 then raise exception 'ÉCHEC : voit les signalements des autres'; end if;
  raise notice 'OK  étudiante : ne voit pas qui a signalé quoi';
end $$;
reset role; reset request.jwt.claim.sub;
set role authenticated; set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
do $$ begin
  if (select count(*) from public.signalements) <> 1 then raise exception 'ÉCHEC : admin ne voit pas les signalements'; end if;
  raise notice 'OK  admin : voit les signalements';
  for i in 1..8 loop insert into public.questions (video_id, texte) values ('rdm-ch1-hypotheses', 'Réponse ' || i); end loop;
  raise notice 'OK  admin : pas de limite d''envoi';
end $$;
reset role; reset request.jwt.claim.sub;

-- 3. Admin et vérification en deux étapes
set role authenticated; set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
do $$ begin
  if not public.est_admin() then raise exception 'ÉCHEC : admin sans 2FA bloqué'; end if;
  raise notice 'OK  admin sans application d''authentification : accès comme avant';
end $$;
reset role; reset request.jwt.claim.sub;
insert into auth.mfa_factors (user_id, status) values ('22222222-2222-2222-2222-222222222222', 'verified');
set role authenticated; set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222'; set request.jwt.claims = '{"aal":"aal1"}';
do $$ declare n int; begin
  if public.est_admin() then raise exception 'ÉCHEC : 2FA activée mais mot de passe seul suffit'; end if;
  update public.videos set publie = false where id = 'rdm-ch1-hypotheses'; get diagnostics n = row_count;
  if n <> 0 then raise exception 'ÉCHEC : modification sans code'; end if;
  raise notice 'OK  admin avec 2FA, mot de passe seul : aucun droit d''admin';
end $$;
set request.jwt.claims = '{"aal":"aal2"}';
do $$ begin
  if not public.est_admin() then raise exception 'ÉCHEC : admin avec code refusé'; end if;
  raise notice 'OK  admin avec 2FA et code : droits d''admin';
  begin perform public.supprimer_mon_compte(); raise exception 'ÉCHEC : admin supprimé';
  exception when insufficient_privilege then raise notice 'OK  admin : ne peut pas supprimer son compte depuis le site'; end;
end $$;
reset role; reset request.jwt.claim.sub; reset request.jwt.claims;
set role authenticated; set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111'; set request.jwt.claims = '{"aal":"aal2"}';
do $$ begin
  if public.est_admin() then raise exception 'ÉCHEC : étudiante admin'; end if;
  raise notice 'OK  étudiante avec code : toujours pas admin';
end $$;
reset role; reset request.jwt.claim.sub; reset request.jwt.claims;

-- 4. Suppression de son propre compte : lui et toutes ses données, rien d'autre
set role authenticated; set request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
select public.supprimer_mon_compte();
reset role; reset request.jwt.claim.sub;
do $$ begin
  if exists (select 1 from auth.users where id = '33333333-3333-3333-3333-333333333333') then raise exception 'ÉCHEC : compte non supprimé'; end if;
  if exists (select 1 from public.questions where user_id = '33333333-3333-3333-3333-333333333333') or exists (select 1 from public.signalements where user_id = '33333333-3333-3333-3333-333333333333') then raise exception 'ÉCHEC : données restantes'; end if;
  if not exists (select 1 from auth.users where id = '11111111-1111-1111-1111-111111111111') or (select count(*) from public.donnees_etudiant) <> 2 then raise exception 'ÉCHEC : autre compte touché'; end if;
  raise notice 'OK  suppression : le compte et toutes ses données partent, les autres comptes sont intacts';
end $$;
