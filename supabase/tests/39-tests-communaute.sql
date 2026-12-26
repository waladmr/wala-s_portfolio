\set ON_ERROR_STOP 1
reset role; reset request.jwt.claim.sub; reset request.jwt.claims;
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('e0e0e0e0-5050-4000-8000-000000000001', 'q1@test.local', now(), '{"nom":"Prof Q"}'),
  ('e0e0e0e0-5050-4000-8000-000000000002', 'q2@test.local', now(), '{"nom":"Élève Q"}'),
  ('e0e0e0e0-5050-4000-8000-000000000003', 'q3@test.local', now(), '{"nom":"Prof Autre"}'),
  ('e0e0e0e0-5050-4000-8000-000000000009', 'q9@test.local', now(), '{"nom":"Chef Q"}');
insert into public.roles_utilisateurs (user_id, role) values ('e0e0e0e0-5050-4000-8000-000000000009', 'admin');
insert into public.enseignants (user_id, statut, specialite, motivation) values
  ('e0e0e0e0-5050-4000-8000-000000000001', 'actif', 'RDM', repeat('motif ', 5)), ('e0e0e0e0-5050-4000-8000-000000000003', 'actif', 'RDM', repeat('motif ', 5));
insert into public.playlists (id, titre, categorie_id) values ('p50', 'Formation 50', 'rdm');
insert into public.videos (id, playlist_id, categorie_id, enseignant_id) values ('yt-V50_aB', 'p50', 'rdm', 'e0e0e0e0-5050-4000-8000-000000000001'), ('v50-chef', 'p50', 'rdm', null);
insert into public.videos_versions (video_id, langue, titre, youtube) values ('yt-V50_aB', 'fr', 'Leçon du prof', 'abcdefghi50'), ('v50-chef', 'fr', 'Leçon du chef', 'abcdefghi51');

set role authenticated; set request.jwt.claim.sub = 'e0e0e0e0-5050-4000-8000-000000000002';
insert into public.questions (video_id, user_id, texte) values ('yt-V50_aB', auth.uid(), 'Pourquoi tau ?'), ('v50-chef', auth.uid(), 'Et sigma ?');
do $$ declare n integer; begin
  update public.questions set reponse = 'moi' where user_id = auth.uid(); get diagnostics n = row_count;
  if n <> 0 then raise exception 'ÉCHEC : étudiant répond'; end if;
  raise notice 'OK  un étudiant ne répond pas aux questions';
end $$;
set request.jwt.claim.sub = 'e0e0e0e0-5050-4000-8000-000000000003';
do $$ declare n integer; begin
  update public.questions set reponse = 'autre' where video_id in ('yt-V50_aB', 'v50-chef'); get diagnostics n = row_count;
  if n <> 0 or exists (select 1 from public.annonces where titre like 'Question sur%') then raise exception 'ÉCHEC : autre enseignant'; end if;
  raise notice 'OK  un enseignant ne répond pas sous les leçons d''un autre';
end $$;
set request.jwt.claim.sub = 'e0e0e0e0-5050-4000-8000-000000000001';
do $$ declare n integer; q public.questions; begin
  if not exists (select 1 from public.annonces where titre = 'Question sur votre leçon : Leçon du prof' and lien = '#video-yt-V50_aB') then raise exception 'ÉCHEC : enseignant non prévenu'; end if;
  update public.questions set reponse = 'Car Mt', texte = 'changé', repondu_par = 'e0e0e0e0-5050-4000-8000-000000000003' where video_id in ('yt-V50_aB', 'v50-chef'); get diagnostics n = row_count;
  select * into q from public.questions where video_id = 'yt-V50_aB';
  if n <> 1 or q.reponse <> 'Car Mt' or q.texte <> 'Pourquoi tau ?' or q.repondu_par <> auth.uid() then raise exception 'ÉCHEC : réponse %', q; end if;
  update public.questions set repondu_par = null where id = q.id;
  if (select repondu_par from public.questions where id = q.id) is null then raise exception 'ÉCHEC : auteur de la réponse effacé'; end if;
  raise notice 'OK  l''enseignant est prévenu et répond seulement sous ses leçons';
end $$;
set request.jwt.claim.sub = 'e0e0e0e0-5050-4000-8000-000000000002';
do $$ begin
  if (select count(*) from public.annonces where titre = 'Réponse à votre question : Leçon du prof') <> 1 then raise exception 'ÉCHEC : étudiant non prévenu'; end if;
  raise notice 'OK  l''étudiant est prévenu de la réponse';
  begin perform public.avis_enregistrer('p50', 5, 'Très bien'); raise exception 'ÉCHEC : avis sans formation'; exception when sqlstate 'YA201' then null; end;
  begin insert into public.avis_formations (playlist_id, user_id, note, statut) values ('p50', auth.uid(), 5, 'publie'); raise exception 'ÉCHEC : avis direct'; exception when insufficient_privilege then null; end;
  insert into public.progression_videos (user_id, video_id) values (auth.uid(), 'yt-V50_aB');
  begin perform public.avis_enregistrer('p50', 5, 'Très bien'); raise exception 'ÉCHEC : formation à moitié'; exception when sqlstate 'YA201' then null; end;
  insert into public.progression_videos (user_id, video_id) values (auth.uid(), 'v50-chef');
  begin perform public.avis_enregistrer('p50', 6, 'Très bien'); raise exception 'ÉCHEC : note 6'; exception when check_violation then null; end;
  begin perform public.avis_enregistrer('p50', 5, repeat('a', 601)); raise exception 'ÉCHEC : long'; exception when check_violation then null; end;
  perform public.avis_enregistrer('p50', 4, ' Très clair '); perform public.avis_enregistrer('p50', 5, 'Très clair');
  if exists (select 1 from public.avis_publics('p50')) or (select count(*) from public.avis_formations) <> 1 then raise exception 'ÉCHEC : avis visible sans accord'; end if;
  begin perform public.admin_avis_decider((select id from public.avis_formations), 'publie'); raise exception 'ÉCHEC : auto-validation'; exception when insufficient_privilege then null; end;
  raise notice 'OK  un avis demande une formation finie et attend l''accord';
end $$;
set request.jwt.claim.sub = 'e0e0e0e0-5050-4000-8000-000000000009';
do $$ begin
  if (select count(*) from public.annonces where titre = 'Nouvel avis à valider') <> 1 then raise exception 'ÉCHEC : fondateur prévenu %', (select count(*) from public.annonces where titre = 'Nouvel avis à valider'); end if;
  perform public.admin_avis_decider((select id from public.avis_formations where playlist_id = 'p50'), 'publie');
end $$;
set request.jwt.claim.sub = 'e0e0e0e0-5050-4000-8000-000000000003';
do $$ begin
  if (select count(*) from public.avis_publics('p50') where note = 5 and nom = 'Élève Q') <> 1 or exists (select 1 from public.avis_formations) then raise exception 'ÉCHEC : avis publié'; end if;
  raise notice 'OK  un avis accepté est visible par les autres';
end $$;
set request.jwt.claim.sub = 'e0e0e0e0-5050-4000-8000-000000000002';
do $$ begin
  perform public.avis_enregistrer('p50', 1, 'Changé');
  if exists (select 1 from public.avis_publics('p50')) then raise exception 'ÉCHEC : modification publiée sans accord'; end if;
  perform public.avis_retirer('p50');
  if exists (select 1 from public.avis_formations) then raise exception 'ÉCHEC : retrait'; end if;
  raise notice 'OK  un avis modifié repasse par le fondateur, et se retire';
end $$;

create temp table t50 as select public.mon_parrainage() as j;
do $$ begin
  if (select j ->> 'code' from t50) !~ '^[A-F0-9]{8}$' or (public.mon_parrainage() ->> 'code') <> (select j ->> 'code' from t50) then raise exception 'ÉCHEC : code'; end if;
  begin insert into public.parrainages (filleul, parrain) values ('e0e0e0e0-5050-4000-8000-000000000003', auth.uid()); raise exception 'ÉCHEC : parrainage direct'; exception when insufficient_privilege then null; end;
  if exists (select 1 from public.parrainage_codes) then raise exception 'ÉCHEC : codes lisibles'; end if;
end $$;
reset role;
insert into auth.users (id, email, raw_user_meta_data) select 'e0e0e0e0-5050-4000-8000-000000000004', 'q4@test.local', jsonb_build_object('nom', 'Ami Q', 'parrain', j ->> 'code') from t50;
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values ('e0e0e0e0-5050-4000-8000-000000000005', 'q5@test.local', now(), '{"nom":"Faux","parrain":"00000000"}');
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values ('e0e0e0e0-5050-4000-8000-000000000006', 'q6@test.local', now(), '{"nom":"Faux","parrain":{"a":1}}');
do $$ declare avant integer; apres integer; begin
  if exists (select 1 from public.parrainages) then raise exception 'ÉCHEC : parrainage avant confirmation'; end if;
  update auth.users set email_confirmed_at = now() where id = 'e0e0e0e0-5050-4000-8000-000000000004';
  if (select count(*) from public.parrainages where valide_le is null) <> 1 then raise exception 'ÉCHEC : parrainage non créé'; end if;
  select (public.xp_detail('e0e0e0e0-5050-4000-8000-000000000002') ->> 'parrainage')::integer into avant;
  if avant <> 0 then raise exception 'ÉCHEC : XP avant la première leçon'; end if;
  raise notice 'OK  invitation comptée après confirmation de l''adresse, sans XP encore';
  select xp into avant from public.classement where user_id = 'e0e0e0e0-5050-4000-8000-000000000002';
  insert into public.progression_videos (user_id, video_id) values ('e0e0e0e0-5050-4000-8000-000000000004', 'v50-chef'), ('e0e0e0e0-5050-4000-8000-000000000004', 'yt-V50_aB');
  select xp into apres from public.classement where user_id = 'e0e0e0e0-5050-4000-8000-000000000002';
  if apres - avant <> 100 or (public.xp_detail('e0e0e0e0-5050-4000-8000-000000000004') ->> 'parrainage')::integer <> 50 then raise exception 'ÉCHEC : XP % -> %', avant, apres; end if;
  if (select count(*) from public.annonces where titre = 'Votre invitation a réussi : Ami Q') <> 1 then raise exception 'ÉCHEC : parrain non prévenu'; end if;
  raise notice 'OK  première leçon de l''ami : +100 XP pour le parrain, +50 pour l''ami, une seule fois';
  for i in 1..25 loop
    insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) select ('e0e0e0e0-5050-4000-8000-0000000001' || lpad(i::text, 2, '0'))::uuid, 'qq' || i || '@test.local', now(), jsonb_build_object('nom', 'Ami', 'parrain', j ->> 'code') from t50;
    insert into public.progression_videos (user_id, video_id) values (('e0e0e0e0-5050-4000-8000-0000000001' || lpad(i::text, 2, '0'))::uuid, 'v50-chef');
  end loop;
  if (public.xp_detail('e0e0e0e0-5050-4000-8000-000000000002') ->> 'parrainage')::integer <> 2000 then raise exception 'ÉCHEC : plafond'; end if;
  raise notice 'OK  20 invitations récompensées au plus';
  if has_function_privilege('anon', 'public.mon_parrainage()', 'execute') or has_function_privilege('anon', 'public.avis_publics(text)', 'execute') or has_table_privilege('anon', 'public.avis_formations', 'select')
     or has_function_privilege('authenticated', 'public.xp_detail(uuid)', 'execute') then raise exception 'ÉCHEC : accès'; end if;
  if (public.reveil() ->> 'questions_sans_reponse')::integer < 1 then raise exception 'ÉCHEC : reveil'; end if;
  raise notice 'OK  rien d''accessible sans compte';
end $$;
delete from auth.users where id = 'e0e0e0e0-5050-4000-8000-000000000001';
do $$ begin
  if (select reponse from public.questions where video_id = 'yt-V50_aB') <> 'Car Mt' or (select repondu_par from public.questions where video_id = 'yt-V50_aB') is not null then raise exception 'ÉCHEC : réponse après suppression'; end if;
  raise notice 'OK  professeur supprimé : la réponse reste, sans son nom';
end $$;
delete from public.videos where playlist_id = 'p50';
delete from public.playlists where id = 'p50';
delete from public.annonces where genre = 'perso' or titre = 'Nouvel avis à valider';
delete from auth.users where id::text like 'e0e0e0e0-5050-%';
drop table t50;
