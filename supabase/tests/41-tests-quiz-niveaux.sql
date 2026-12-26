\set ON_ERROR_STOP 1
reset role; reset request.jwt.claim.sub; reset request.jwt.claims;
insert into public.playlists (id, titre, categorie_id) select 'essai-52', 'Essai', id from public.categories limit 1;
insert into public.videos (id, playlist_id, categorie_id) select 'yt-IMh7ckGzLL0', 'essai-52', id from public.categories limit 1;
insert into public.videos_versions (video_id, langue, titre) values ('yt-IMh7ckGzLL0', 'fr', 'Ch1');
\ir ../52-quiz-durees-niveaux.sql
\ir ../52-quiz-durees-niveaux.sql
do $$ declare u uuid := '11111111-1111-1111-1111-111111111111'; a jsonb; b jsonb; n integer; begin
  if (select count(*) from public.video_questions where video_id = 'yt-IMh7ckGzLL0') <> 5 then raise exception 'ÉCHEC : quiz'; end if;
  if (select duree || niveau from public.videos where id = 'yt-IMh7ckGzLL0') <> '10:48Débutant' then raise exception 'ÉCHEC : durée'; end if;
  raise notice 'OK  quiz, durée et niveau ajoutés une seule fois';
  if public.xp_du_niveau(2) <> 50 or public.xp_du_niveau(100) <> 63162 or public.xp_du_niveau(101) <> 64412 or public.xp_du_niveau(200) <> 188162 then raise exception 'ÉCHEC : seuils'; end if;
  if public.niveau_de_xp(63161) <> 99 or public.niveau_de_xp(63162) <> 100 or public.niveau_de_xp(188161) <> 199 or public.niveau_de_xp(1000000) <> 200 then raise exception 'ÉCHEC : niveaux'; end if;
  raise notice 'OK  200 niveaux, les 100 premiers inchangés';
  if exists (select 1 from public.classement where fondateur and (niveau <> 200 or not badges @> public.badges_connus())) or not exists (select 1 from public.classement where fondateur) then raise exception 'ÉCHEC : fondateur'; end if;
  if exists (select 1 from public.classement where not fondateur and xp >= (select min(xp) from public.classement where fondateur)) then raise exception 'ÉCHEC : fondateur pas en tête'; end if;
  raise notice 'OK  fondateur au niveau 200, tous les badges, en tête';
  if not exists (select 1 from auth.users where id = u) then select user_id into u from public.classement where not fondateur limit 1; end if;
  a := public.xp_detail(u);
  insert into public.profils_fiches (user_id, bio, etablissement, competences) values (u, 'Étudiant en mécanique', 'ENSIT', array['CAO', 'RDM', 'Fluides'])
    on conflict (user_id) do update set bio = excluded.bio, etablissement = excluded.etablissement, competences = excluded.competences;
  b := public.xp_detail(u);
  if (b ->> 'profil')::integer <> 80 then raise exception 'ÉCHEC : profil %', b; end if;
  insert into public.avis_formations (playlist_id, user_id, note) values ('essai-52', u, 5);
  if (public.xp_detail(u) ->> 'avis')::integer < 30 then raise exception 'ÉCHEC : avis'; end if;
  if (select xp from public.classement where user_id = u) < (public.xp_detail(u) ->> 'total')::integer then raise exception 'ÉCHEC : classement pas à jour'; end if;
  update public.avis_formations set statut = 'refuse' where playlist_id = 'essai-52';
  if (public.xp_detail(u) ->> 'avis')::integer <> (a ->> 'avis')::integer then raise exception 'ÉCHEC : avis refusé compté'; end if;
  raise notice 'OK  XP du profil complet et des avis, avis refusé non compté';
  select count(*) into n from public.progression_videos where user_id = u;
  insert into public.videos (id, categorie_id) select 'essai-v' || g, (select id from public.categories limit 1) from generate_series(1, 10) g;
  insert into public.progression_videos (user_id, video_id) select u, 'essai-v' || g from generate_series(1, 10) g;
  if (public.xp_detail(u) ->> 'paliers_lecons')::integer <> (n + 10) / 10 * 100 then raise exception 'ÉCHEC : palier leçons'; end if;
  insert into public.video_questions (video_id, question, choix, bonne) select 'essai-v' || g, 'Q', array['a', 'b'], 0 from generate_series(1, 5) g;
  insert into public.etat_etudiant (user_id, donnees) values (u, jsonb_build_object('ya-quiz-videos', jsonb_build_object('essai-v1', 1, 'essai-v2', 1, 'essai-v3', 1, 'essai-v4', 1, 'essai-v5', 0)))
    on conflict (user_id) do update set donnees = excluded.donnees;
  if (public.xp_detail(u) ->> 'paliers_quiz')::integer <> 0 then raise exception 'ÉCHEC : palier quiz trop tôt'; end if;
  update public.etat_etudiant set donnees = jsonb_set(donnees, '{ya-quiz-videos,essai-v5}', '1') where user_id = u;
  if (public.xp_detail(u) ->> 'paliers_quiz')::integer <> 100 then raise exception 'ÉCHEC : palier quiz'; end if;
  raise notice 'OK  paliers de leçons et de quiz sans faute';
  delete from public.activite where user_id = u;
  update auth.users set created_at = now() - interval '60 days' where id = u;
  insert into public.activite (user_id, jour) select u, (date_trunc('week', public.aujourdhui_tunis()) - interval '14 days')::date + g from generate_series(0, 3) g;
  delete from public.donnees_etudiant where user_id = u and cle = 'ya-days';
  if (public.xp_detail(u) ->> 'semaines')::integer <> 0 then raise exception 'ÉCHEC : semaine de 4 jours comptée'; end if;
  insert into public.activite (user_id, jour) values (u, (date_trunc('week', public.aujourdhui_tunis()) - interval '10 days')::date);
  if (public.xp_detail(u) ->> 'semaines')::integer <> 60 then raise exception 'ÉCHEC : semaine régulière'; end if;
  raise notice 'OK  semaine régulière à partir de 5 jours';
  delete from public.videos where id like 'essai-v%' or id = 'yt-IMh7ckGzLL0'; delete from public.playlists where id = 'essai-52';
end $$;
begin;
\ir ../53-deux-cents-niveaux-annulation.sql
do $$ begin
  if exists (select 1 from public.classement where niveau > 100) or public.niveau_de_xp(1000000) <> 100 then raise exception 'ÉCHEC : annulation'; end if;
  raise notice 'OK  annulation possible';
end $$;
rollback;
