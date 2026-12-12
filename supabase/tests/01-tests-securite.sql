-- Tests des règles de sécurité (RLS), sur la base locale de simulation.
-- Chaque test affiche « OK … » ; une règle mal réglée arrête le script avec « ÉCHEC … ».
\set ON_ERROR_STOP 1
set client_min_messages = notice;

-- Deux comptes : une étudiante et le fondateur (admin)
insert into auth.users (id, email, raw_user_meta_data) values
  ('11111111-1111-1111-1111-111111111111', 'etudiante@test.local', '{"nom":"Asma"}'),
  ('22222222-2222-2222-2222-222222222222', 'fondateur@test.local', '{"nom":"Wala"}');
-- Le rôle admin est donné une seule fois, par le propriétaire du projet (comme dans le guide)
insert into public.roles_utilisateurs (user_id, role) values ('22222222-2222-2222-2222-222222222222', 'admin');

do $$ begin
  if (select count(*) from public.profils) <> 2 then raise exception 'ÉCHEC : profils non créés à l''inscription'; end if;
  if (select nom from public.profils where id = '11111111-1111-1111-1111-111111111111') <> 'Asma' then raise exception 'ÉCHEC : nom du profil'; end if;
  raise notice 'OK  inscription : profil et rôle étudiant créés automatiquement';
end $$;

-- ---------- Visiteur non connecté ----------
set role anon;
do $$ begin
  if (select count(*) from public.videos) <> 11 then raise exception 'ÉCHEC : le visiteur ne voit pas les vidéos'; end if;
  if (select count(*) from public.profils) <> 0 then raise exception 'ÉCHEC : le visiteur voit des profils'; end if;
  raise notice 'OK  visiteur : voit les contenus publiés, aucun profil';
  begin insert into public.categories (id, titre) values ('pirate', 'x'); raise exception 'ÉCHEC : le visiteur peut écrire';
  exception when insufficient_privilege then raise notice 'OK  visiteur : ne peut rien modifier'; end;
end $$;
reset role;

-- ---------- Étudiante connectée ----------
set role authenticated;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
do $$ declare n int; begin
  -- se donner le rôle admin : refusé
  begin insert into public.roles_utilisateurs (user_id, role) values ('11111111-1111-1111-1111-111111111111', 'admin'); raise exception 'ÉCHEC : l''étudiante peut se rendre admin';
  exception when insufficient_privilege then raise notice 'OK  étudiante : ne peut pas se donner le rôle admin'; end;
  if public.est_admin() then raise exception 'ÉCHEC : étudiante vue comme admin'; end if;
  -- modifier un contenu : aucune ligne touchée (RLS)
  update public.videos set duree = '0:00' where id = 'rdm-ch1-hypotheses'; get diagnostics n = row_count;
  if n <> 0 then raise exception 'ÉCHEC : l''étudiante modifie une vidéo'; end if;
  begin insert into public.reels (id, titre) values ('pirate', 'x'); raise exception 'ÉCHEC : l''étudiante ajoute un reel';
  exception when insufficient_privilege then null; end;
  raise notice 'OK  étudiante : ne peut pas modifier les contenus';
  -- sa propre progression : autorisée
  insert into public.progression_videos (user_id, video_id) values ('11111111-1111-1111-1111-111111111111', 'rdm-ch1-hypotheses');
  insert into public.tentatives_quiz (user_id, note_id, score, total) values ('11111111-1111-1111-1111-111111111111', 'traction-compression', 3, 4);
  insert into public.notes_personnelles (user_id, video_id, texte) values ('11111111-1111-1111-1111-111111111111', 'rdm-ch1-hypotheses', 'σ = N/S');
  update public.profils set langue_video = 'ar' where id = '11111111-1111-1111-1111-111111111111'; get diagnostics n = row_count;
  if n <> 1 then raise exception 'ÉCHEC : l''étudiante ne peut pas régler sa langue'; end if;
  raise notice 'OK  étudiante : enregistre sa progression, ses quiz, ses notes et ses langues';
  -- écrire au nom d'un autre : refusé
  begin insert into public.progression_videos (user_id, video_id) values ('22222222-2222-2222-2222-222222222222', 'rdm-ch1-cohesion'); raise exception 'ÉCHEC : écriture au nom d''un autre';
  exception when insufficient_privilege then raise notice 'OK  étudiante : ne peut pas écrire au nom d''un autre compte'; end;
  if (select count(*) from public.profils) <> 1 then raise exception 'ÉCHEC : l''étudiante voit d''autres profils'; end if;
  raise notice 'OK  étudiante : ne voit que son propre profil';
end $$;
reset role; reset request.jwt.claim.sub;

-- ---------- Fondateur (admin) ----------
set role authenticated;
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
do $$ declare n int; begin
  if not public.est_admin() then raise exception 'ÉCHEC : admin non reconnu'; end if;
  if (select count(*) from public.progression_videos) <> 1 then raise exception 'ÉCHEC : l''admin ne voit pas la progression'; end if;
  if (select count(*) from public.profils) <> 2 then raise exception 'ÉCHEC : l''admin ne voit pas tous les profils'; end if;
  insert into public.reels (id, titre, youtube) values ('test-admin', 'Reel de test', 'abcdefghijk');
  update public.playlists set publie = false where id = 'initiation-rdm'; get diagnostics n = row_count;
  if n <> 1 then raise exception 'ÉCHEC : l''admin ne peut pas modifier une playlist'; end if;
  if (select count(*) from public.notes_personnelles) <> 0 then raise exception 'ÉCHEC : l''admin lit les notes personnelles'; end if;
  raise notice 'OK  admin : gère tous les contenus, lit les progressions, pas les notes personnelles';
end $$;
reset role; reset request.jwt.claim.sub;

-- Une playlist non publiée disparaît pour le public
set role anon;
do $$ begin
  if exists (select 1 from public.playlists where id = 'initiation-rdm') then raise exception 'ÉCHEC : playlist non publiée visible'; end if;
  raise notice 'OK  visiteur : ne voit pas une playlist dépubliée';
end $$;
reset role;

-- Suppression d'un compte : ses données partent avec lui
delete from auth.users where id = '11111111-1111-1111-1111-111111111111';
do $$ begin
  if exists (select 1 from public.progression_videos) or exists (select 1 from public.profils where id = '11111111-1111-1111-1111-111111111111') then raise exception 'ÉCHEC : données orphelines'; end if;
  raise notice 'OK  suppression d''un compte : profil, rôle et progression supprimés';
end $$;
