\set ON_ERROR_STOP 1
reset role; reset request.jwt.claim.sub; reset request.jwt.claims;
insert into auth.users (id, email, raw_user_meta_data) values
  ('d9d9d9d9-4949-4000-8000-000000000001', 'ens1@test.local', '{"nom":"Prof Un"}'),
  ('d9d9d9d9-4949-4000-8000-000000000002', 'ens2@test.local', '{"nom":"Prof Deux"}'),
  ('d9d9d9d9-4949-4000-8000-000000000003', 'ens3@test.local', '{"nom":"Élève Trois"}'),
  ('d9d9d9d9-4949-4000-8000-000000000009', 'ensadm@test.local', '{"nom":"Chef"}');
insert into public.roles_utilisateurs (user_id, role) values ('d9d9d9d9-4949-4000-8000-000000000009', 'admin');
create or replace function public.t49(p jsonb default '{}') returns jsonb language sql as $$
  select '{"titre":"Torsion d''un arbre","categorie":"rdm","playlist":"","niveau":"Débutant","youtube":"AbCdEfGh_-1","duree":"12:30","description":"Calcul des contraintes de torsion dans un arbre plein.","droits":true,
    "quiz":[{"q":"Que vaut tau ?","choix":["Mt·r/I0","N/S"],"bonne":0,"explication":"Formule de torsion"}]}'::jsonb || p $$;

set role authenticated; set request.jwt.claim.sub = 'd9d9d9d9-4949-4000-8000-000000000001';
do $$ declare moi uuid := auth.uid(); begin
  begin perform public.proposition_enregistrer(null, public.t49()); raise exception 'ÉCHEC : étudiant accepté'; exception when insufficient_privilege then null; end;
  begin insert into public.enseignants (user_id, statut, specialite, motivation) values (moi, 'actif', 'RDM', repeat('a', 30)); raise exception 'ÉCHEC : rôle pris'; exception when insufficient_privilege then null; end;
  begin insert into storage.objects (bucket_id, name) values ('propositions', moi || '/a.pdf'); raise exception 'ÉCHEC : dépôt étudiant'; exception when insufficient_privilege then null; end;
  raise notice 'OK  un étudiant ne propose rien, ne dépose rien et ne se nomme pas enseignant';
  begin perform public.demander_enseignant('RDM', 'court'); raise exception 'ÉCHEC : motivation courte'; exception when check_violation then null; end;
  perform public.demander_enseignant('RDM', 'J’enseigne la résistance des matériaux depuis trois ans.');
  begin perform public.demander_enseignant('RDM', 'J’enseigne la résistance des matériaux depuis trois ans.'); raise exception 'ÉCHEC : demande double'; exception when sqlstate 'YA101' then null; end;
  begin perform public.admin_enseignant_decider(moi, 'actif'); raise exception 'ÉCHEC : auto-acceptation'; exception when insufficient_privilege then null; end;
  if public.est_enseignant() then raise exception 'ÉCHEC : actif avant accord'; end if;
  if exists (select 1 from public.annonces where genre = 'bilan') then raise exception 'ÉCHEC : avis fondateur visible'; end if;
  raise notice 'OK  la demande attend l''accord du fondateur';
end $$;
set request.jwt.claim.sub = 'd9d9d9d9-4949-4000-8000-000000000002';
select public.demander_enseignant('Fluides', 'Je suis doctorante en mécanique des fluides à Tunis.');
set request.jwt.claim.sub = 'd9d9d9d9-4949-4000-8000-000000000009';
do $$ begin
  if (select count(*) from public.enseignants where statut = 'demande') <> 2 then raise exception 'ÉCHEC : demandes invisibles'; end if;
  if not exists (select 1 from public.annonces where genre = 'bilan' and titre like 'Nouvelle demande%') then raise exception 'ÉCHEC : fondateur non prévenu'; end if;
  if exists (select 1 from public.annonces where genre = 'perso') then raise exception 'ÉCHEC : notification d''un autre visible'; end if;
  perform public.admin_enseignant_decider('d9d9d9d9-4949-4000-8000-000000000001', 'actif');
  perform public.admin_enseignant_decider('d9d9d9d9-4949-4000-8000-000000000002', 'actif', 'Bienvenue');
  raise notice 'OK  le fondateur est prévenu et accepte les demandes';
end $$;

set request.jwt.claim.sub = 'd9d9d9d9-4949-4000-8000-000000000001';
do $$ declare moi uuid := auth.uid(); k text; n uuid; begin
  if (select count(*) from public.annonces where genre = 'perso') <> 1 or not public.est_enseignant() then raise exception 'ÉCHEC : notification personnelle'; end if;
  raise notice 'OK  chacun ne voit que sa propre notification';
  begin insert into storage.objects (bucket_id, name) values ('propositions', 'd9d9d9d9-4949-4000-8000-000000000002/a.pdf'); raise exception 'ÉCHEC : dossier d''un autre'; exception when insufficient_privilege then null; end;
  begin insert into storage.objects (bucket_id, name) values ('propositions', moi || '/a.html'); raise exception 'ÉCHEC : autre type'; exception when insufficient_privilege then null; end;
  begin insert into storage.objects (bucket_id, name) values ('fiches', 'a.pdf'); raise exception 'ÉCHEC : dépôt direct dans les fiches'; exception when insufficient_privilege then null; end;
  insert into storage.objects (bucket_id, name) values ('propositions', moi || '/fiche-1.pdf');
  raise notice 'OK  l''enseignant dépose un PDF seulement dans son dossier privé';
  foreach k in array array['{"titre":"a"}', '{"niveau":"Expert"}', '{"youtube":"javascript:"}', '{"description":"court"}', '{"duree":"douze"}', '{"quiz":{}}', '{"quiz":[1]}',
    '{"quiz":[{"q":"Question ?","choix":["a"],"bonne":0}]}', '{"quiz":[{"q":"Question ?","choix":["a","b"],"bonne":2}]}', '{"quiz":[{"q":"Question ?","choix":["a",3],"bonne":0}]}', '{"quiz":[{"q":"Question ?","choix":["a","b"]}]}'] loop
    begin perform public.proposition_enregistrer(null, public.t49(k::jsonb)); raise exception 'ÉCHEC : accepté %', k; exception when check_violation then null; end;
  end loop;
  begin perform public.proposition_enregistrer(null, public.t49('{"droits":false}')); raise exception 'ÉCHEC : sans droits'; exception when sqlstate 'YA102' then null; end;
  begin perform public.proposition_enregistrer(null, public.t49('{"categorie":"inconnu"}')); raise exception 'ÉCHEC : thème'; exception when sqlstate 'YA104' then null; end;
  begin perform public.proposition_enregistrer(null, public.t49(jsonb_build_object('fichier', moi || '/absent.pdf', 'fichier_titre', 'Fiche'))); raise exception 'ÉCHEC : fichier absent'; exception when sqlstate 'YA105' then null; end;
  raise notice 'OK  propositions incomplètes ou mal formées refusées';
  n := public.proposition_enregistrer(null, public.t49(jsonb_build_object('fichier', moi || '/fiche-1.pdf', 'fichier_titre', 'Fiche torsion', 'pages', 4)));
  if (select pages from public.propositions_lecons where id = n) <> 4 then raise exception 'ÉCHEC : pages'; end if;
  begin perform public.proposition_enregistrer(null, public.t49()); raise exception 'ÉCHEC : vidéo en double'; exception when sqlstate 'YA103' then null; end;
  begin update public.propositions_lecons set statut = 'publiee' where id = n; raise exception 'ÉCHEC : écriture directe'; exception when insufficient_privilege then null; end;
  begin perform public.admin_proposition_publier(n, null); raise exception 'ÉCHEC : auto-publication'; exception when insufficient_privilege then null; end;
  begin insert into public.videos (id, categorie_id) values ('pirate', 'rdm'); raise exception 'ÉCHEC : vidéo directe'; exception when insufficient_privilege then null; end;
  begin perform public.annoncer_perso(moi, 'x', 'x', null); raise exception 'ÉCHEC : annonce'; exception when insufficient_privilege then null; end;
  raise notice 'OK  l''enseignant ne peut rien mettre en ligne lui-même';
end $$;
set request.jwt.claim.sub = 'd9d9d9d9-4949-4000-8000-000000000002';
do $$ declare n uuid; begin
  if exists (select 1 from public.propositions_lecons) or exists (select 1 from storage.objects where bucket_id = 'propositions') then raise exception 'ÉCHEC : proposition d''un autre visible'; end if;
  raise notice 'OK  un autre enseignant ne voit ni la proposition ni le fichier';
  for i in 1..10 loop n := public.proposition_enregistrer(null, public.t49(jsonb_build_object('youtube', 'limite' || lpad(i::text, 5, '0')))); end loop;
  begin perform public.proposition_enregistrer(null, public.t49('{"youtube":"limite00011"}')); raise exception 'ÉCHEC : limite'; exception when sqlstate 'YA106' then null; end;
  perform public.proposition_retirer(n);
  if (select count(*) from public.propositions_lecons) <> 9 then raise exception 'ÉCHEC : retrait'; end if;
  raise notice 'OK  10 propositions en attente au plus, retrait possible';
end $$;

set request.jwt.claim.sub = 'd9d9d9d9-4949-4000-8000-000000000009';
do $$ declare n uuid; begin
  select id into n from public.propositions_lecons where youtube = 'AbCdEfGh_-1';
  begin perform public.admin_proposition_renvoyer(n, 'a_corriger', ' '); raise exception 'ÉCHEC : sans remarque'; exception when sqlstate 'YA108' then null; end;
  perform public.admin_proposition_renvoyer(n, 'a_corriger', 'Ajoutez une question.');
end $$;
set request.jwt.claim.sub = 'd9d9d9d9-4949-4000-8000-000000000001';
do $$ declare n uuid; begin
  select id into n from public.propositions_lecons where remarque = 'Ajoutez une question.' and statut = 'a_corriger';
  if n is null then raise exception 'ÉCHEC : remarque invisible'; end if;
  perform public.proposition_enregistrer(n, public.t49(jsonb_build_object('fichier', auth.uid() || '/fiche-1.pdf', 'fichier_titre', 'Fiche torsion', 'quiz',
    '[{"q":"Que vaut tau ?","choix":["Mt·r/I0","N/S"],"bonne":0,"explication":""},{"q":"Unité de tau ?","choix":["N","m","MPa"],"bonne":2}]'::jsonb)));
  raise notice 'OK  leçon renvoyée avec une remarque, corrigée puis renvoyée au fondateur';
end $$;
set request.jwt.claim.sub = 'd9d9d9d9-4949-4000-8000-000000000009';
do $$ declare n uuid; v text; begin
  select id into n from public.propositions_lecons where youtube = 'AbCdEfGh_-1' and statut = 'attente';
  begin perform public.admin_proposition_publier(n, null, null); raise exception 'ÉCHEC : fichier oublié'; exception when sqlstate 'YA105' then null; end;
  v := public.admin_proposition_publier(n, null, 'supabase://fiches/ens-1.pdf');
  if v <> 'yt-AbCdEfGh_-1' or (select enseignant_id from public.videos where id = v) <> 'd9d9d9d9-4949-4000-8000-000000000001'
     or (select count(*) from public.video_questions where video_id = v) <> 2 or (select choix[3] from public.video_questions where video_id = v and ordre = 1) <> 'MPa'
     or (select d.fichier from public.documents d join public.videos x on x.document_id = d.id where x.id = v) <> 'supabase://fiches/ens-1.pdf' then raise exception 'ÉCHEC : publication incomplète'; end if;
  begin perform public.admin_proposition_publier(n, null, 'supabase://fiches/ens-1.pdf'); raise exception 'ÉCHEC : double publication'; exception when sqlstate 'YA107' then null; end;
  raise notice 'OK  publication : vidéo, quiz, fiche et nom de l''enseignant';
end $$;
set request.jwt.claim.sub = 'd9d9d9d9-4949-4000-8000-000000000003';
do $$ begin
  if not exists (select 1 from public.enseignants_publics() where nom = 'Prof Un' and lecons = 1) then raise exception 'ÉCHEC : enseignant non cité'; end if;
  if exists (select 1 from public.enseignants) or exists (select 1 from public.propositions_lecons) or exists (select 1 from public.annonces where genre = 'perso') then raise exception 'ÉCHEC : données privées visibles'; end if;
  if not exists (select 1 from public.videos where id = 'yt-AbCdEfGh_-1') then raise exception 'ÉCHEC : leçon invisible'; end if;
  raise notice 'OK  les étudiants voient la leçon et le nom, rien d''autre';
end $$;
set request.jwt.claim.sub = 'd9d9d9d9-4949-4000-8000-000000000009';
select public.admin_enseignant_decider('d9d9d9d9-4949-4000-8000-000000000001', 'retire', 'Fin');
set request.jwt.claim.sub = 'd9d9d9d9-4949-4000-8000-000000000001';
do $$ begin
  begin perform public.proposition_enregistrer(null, public.t49('{"youtube":"apresretrai"}')); raise exception 'ÉCHEC : accès après retrait'; exception when insufficient_privilege then null; end;
  begin perform public.demander_enseignant('RDM', 'J’enseigne la résistance des matériaux depuis trois ans.'); raise exception 'ÉCHEC : retour sans accord'; exception when sqlstate 'YA101' then null; end;
  raise notice 'OK  un enseignant retiré ne propose plus rien';
end $$;
reset role; reset request.jwt.claim.sub;
do $$ begin
  if has_table_privilege('anon', 'public.enseignants', 'select') or has_table_privilege('anon', 'public.propositions_lecons', 'select')
     or has_function_privilege('anon', 'public.enseignants_publics()', 'execute') or has_function_privilege('anon', 'public.proposition_enregistrer(uuid, jsonb)', 'execute')
     or has_function_privilege('authenticated', 'public.annoncer_fondateur(text, text)', 'execute') then raise exception 'ÉCHEC : accès sans compte'; end if;
  raise notice 'OK  rien d''accessible sans compte';
end $$;
delete from auth.users where id = 'd9d9d9d9-4949-4000-8000-000000000001';
do $$ begin
  if (select enseignant_id from public.videos where id = 'yt-AbCdEfGh_-1') is not null or exists (select 1 from public.propositions_lecons where youtube = 'AbCdEfGh_-1') then raise exception 'ÉCHEC : trace du compte'; end if;
  raise notice 'OK  compte supprimé : la leçon reste, le nom et les propositions partent';
end $$;
delete from public.videos where id = 'yt-AbCdEfGh_-1';
delete from public.documents where id like 'ens-%';
delete from public.annonces where genre in ('perso', 'bilan') and (genre = 'perso' or titre like 'Nouvelle %' or titre like 'Leçon corrigée%');
delete from auth.users where id::text like 'd9d9d9d9-4949-%';
delete from storage.objects where bucket_id = 'propositions';
drop function public.t49(jsonb);
reset role; reset request.jwt.claim.sub;
insert into auth.users (id, email, raw_user_meta_data) values ('d9d9d9d9-4949-4000-8000-000000000009', 'ensadm@test.local', '{"nom":"Chef"}');
insert into public.roles_utilisateurs (user_id, role) values ('d9d9d9d9-4949-4000-8000-000000000009', 'admin');
insert into auth.users (id, email, email_confirmed_at) values ('d9d9d9d9-4949-4000-8000-000000000014', 'membre@test.local', now());
set role anon;
do $$ declare k text[]; begin
  foreach k slice 1 in array array[['pas-une-adresse','Prof Test','RDM'], ['a@b.tn','P','RDM'], ['a@b.tn','Prof Test',''], ['"><img@b.tn','Prof Test','RDM']] loop
    begin perform public.demander_professeur(k[1], k[2], k[3], repeat('motif ', 5)); raise exception 'ÉCHEC : accepté %', k; exception when check_violation then null; end;
  end loop;
  perform public.demander_professeur(' Nouveau@Test.local ', 'Prof Nouveau', 'RDM', 'J’enseigne la RDM depuis dix ans.');
  perform public.demander_professeur('nouveau@test.local', 'Autre Nom', 'RDM', 'J’enseigne la RDM depuis dix ans.');
  perform public.demander_professeur('refus@test.local', 'Prof Refus', 'RDM', 'J’enseigne la RDM depuis dix ans.');
  perform public.demander_professeur('membre@test.local', 'Prof Membre', 'RDM', 'J’enseigne la RDM depuis dix ans.');
  begin perform 1 from public.demandes_professeurs; raise exception 'ÉCHEC : demandes lisibles'; exception when insufficient_privilege then null; end;
  begin perform public.admin_professeur_decider(gen_random_uuid(), true); raise exception 'ÉCHEC : décision sans compte'; exception when insufficient_privilege then null; end;
  begin perform public.professeur_activer(gen_random_uuid(), 'nouveau@test.local'); raise exception 'ÉCHEC : activation directe'; exception when insufficient_privilege then null; end;
  raise notice 'OK  demande de professeur sans compte, sans rien pouvoir lire ni décider';
end $$;
reset role;
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values ('d9d9d9d9-4949-4000-8000-000000000010', 'tricheur@test.local', now(), '{"nom":"Tricheur","professeur":true}');
insert into auth.users (id, email, email_confirmed_at) values ('d9d9d9d9-4949-4000-8000-000000000011', 'refus@test.local', now());
do $$ begin
  if exists (select 1 from public.enseignants where user_id::text like 'd9d9d9d9-4949-4000-8000-00000000001%') then raise exception 'ÉCHEC : professeur sans accord'; end if;
  raise notice 'OK  sans accord, une inscription reste un compte étudiant';
end $$;
set role authenticated; set request.jwt.claim.sub = 'd9d9d9d9-4949-4000-8000-000000000010';
do $$ begin
  if exists (select 1 from public.demandes_professeurs) then raise exception 'ÉCHEC : demandes visibles'; end if;
  begin perform public.admin_professeur_decider(gen_random_uuid(), true); raise exception 'ÉCHEC : décision étudiant'; exception when insufficient_privilege then null; end;
  begin perform public.admin_professeur_mail(gen_random_uuid()); raise exception 'ÉCHEC : envoi étudiant'; exception when insufficient_privilege then null; end;
end $$;
set request.jwt.claim.sub = 'd9d9d9d9-4949-4000-8000-000000000009';
do $$ declare n uuid; r uuid; m uuid; begin
  if (select count(*) from public.demandes_professeurs) <> 3 or (select nom from public.demandes_professeurs where email = 'nouveau@test.local') <> 'Prof Nouveau' then raise exception 'ÉCHEC : demandes'; end if;
  select id into n from public.demandes_professeurs where email = 'nouveau@test.local';
  select id into r from public.demandes_professeurs where email = 'refus@test.local';
  select id into m from public.demandes_professeurs where email = 'membre@test.local';
  if public.admin_professeur_decider(n, true) then raise exception 'ÉCHEC : compte inexistant activé'; end if;
  perform public.admin_professeur_mail(n);
  begin perform public.admin_professeur_decider(n, true); raise exception 'ÉCHEC : double accord'; exception when sqlstate 'YA107' then null; end;
  begin perform public.admin_professeur_decider(n, null); raise exception 'ÉCHEC : décision vide'; exception when sqlstate 'YA107' then null; end;
  perform public.admin_professeur_decider(r, false);
  if not public.admin_professeur_decider(m, true) then raise exception 'ÉCHEC : membre existant non reconnu'; end if;
  if not exists (select 1 from public.enseignants where user_id = 'd9d9d9d9-4949-4000-8000-000000000014' and statut = 'actif') then raise exception 'ÉCHEC : membre existant'; end if;
  if (select mail_le from public.demandes_professeurs where id = n) is null then raise exception 'ÉCHEC : date d''envoi'; end if;
  raise notice 'OK  le fondateur accepte ou refuse ; un membre accepté devient professeur';
end $$;
reset role; reset request.jwt.claim.sub;
insert into auth.users (id, email, raw_user_meta_data) values ('d9d9d9d9-4949-4000-8000-000000000012', 'nouveau@test.local', '{"nom":"Prof Nouveau"}');
do $$ begin
  if exists (select 1 from public.enseignants where user_id = 'd9d9d9d9-4949-4000-8000-000000000012') then raise exception 'ÉCHEC : professeur sans adresse confirmée'; end if;
  update auth.users set email_confirmed_at = now() where id = 'd9d9d9d9-4949-4000-8000-000000000012';
  if (select statut from public.enseignants where user_id = 'd9d9d9d9-4949-4000-8000-000000000012') is distinct from 'actif' or (select statut from public.demandes_professeurs where email = 'nouveau@test.local') <> 'inscrite' then raise exception 'ÉCHEC : professeur non activé'; end if;
  raise notice 'OK  le compte professeur s''ouvre seulement après l''accord et la confirmation de l''adresse';
  perform public.demander_professeur('refus@test.local', 'Prof Refus', 'RDM', 'J’enseigne la RDM depuis dix ans.');
  if (select statut from public.demandes_professeurs where email = 'refus@test.local') <> 'refusee' then raise exception 'ÉCHEC : relance immédiate'; end if;
  for i in 1..27 loop perform public.demander_professeur('p' || i || '@test.local', 'Prof Test', 'RDM', 'J’enseigne la RDM depuis dix ans.'); end loop;
  begin perform public.demander_professeur('p99@test.local', 'Prof Test', 'RDM', 'J’enseigne la RDM depuis dix ans.'); raise exception 'ÉCHEC : limite'; exception when sqlstate 'YA106' then null; end;
  raise notice 'OK  30 demandes par jour au plus';
end $$;
delete from auth.users where id = 'd9d9d9d9-4949-4000-8000-000000000012';
do $$ begin
  if exists (select 1 from public.demandes_professeurs where email = 'nouveau@test.local') then raise exception 'ÉCHEC : demande gardée'; end if;
  raise notice 'OK  compte supprimé : la demande part aussi';
end $$;
delete from public.demandes_professeurs;
delete from public.annonces where genre = 'perso' or titre = 'Nouvelle demande de compte professeur';
delete from auth.users where id::text like 'd9d9d9d9-4949-%';
