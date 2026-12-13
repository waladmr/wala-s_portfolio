\set ON_ERROR_STOP 1
-- Tests de 04-quiz-videos-et-suivi.sql (à lancer après 02-tests-phase1-suite.sql, qui crée les deux comptes de test)

set role anon;
do $$ begin
  begin perform count(*) from public.video_questions; raise exception 'ÉCHEC : visiteur lit les quiz vidéo';
  exception when insufficient_privilege then raise notice 'OK  visiteur sans compte : quiz vidéo inaccessibles'; end;
  begin perform count(*) from public.etat_etudiant; raise exception 'ÉCHEC : visiteur lit le suivi';
  exception when insufficient_privilege then raise notice 'OK  visiteur sans compte : suivi inaccessible'; end;
end $$;
reset role;

set role authenticated; set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
do $$ declare n int; begin
  if (select count(*) from public.video_questions) < 44 then raise exception 'ÉCHEC : étudiante ne voit pas les quiz vidéo'; end if;
  raise notice 'OK  étudiante : lit les % questions des vidéos', (select count(*) from public.video_questions);
  update public.video_questions set bonne = 0; get diagnostics n = row_count;
  if n <> 0 then raise exception 'ÉCHEC : étudiante modifie un quiz'; end if;
  begin insert into public.video_questions (video_id, question, choix, bonne) values ('rdm-ch3-cisaillement', 'x', array['a','b'], 0); raise exception 'ÉCHEC : étudiante ajoute une question';
  exception when insufficient_privilege then raise notice 'OK  étudiante : ne peut ni modifier ni ajouter de question'; end;
  insert into public.etat_etudiant (user_id, donnees) values ('11111111-1111-1111-1111-111111111111', '{"ya-reels-vus":["r1"]}');
  update public.etat_etudiant set donnees = '{"ya-reels-vus":["r1","r2"]}', modifie_le = now();
  if (select jsonb_array_length(donnees->'ya-reels-vus') from public.etat_etudiant) <> 2 then raise exception 'ÉCHEC : suivi non enregistré'; end if;
  raise notice 'OK  étudiante : enregistre et modifie son propre suivi';
  begin insert into public.etat_etudiant (user_id, donnees) values ('22222222-2222-2222-2222-222222222222', '{}'); raise exception 'ÉCHEC : étudiante écrit le suivi d''un autre';
  exception when insufficient_privilege then raise notice 'OK  étudiante : ne peut pas écrire le suivi d''un autre compte'; end;
end $$;
reset role; reset request.jwt.claim.sub;

-- l'admin a son propre suivi, que l'étudiante ne doit pas voir
insert into public.etat_etudiant (user_id, donnees) values ('22222222-2222-2222-2222-222222222222', '{"ya-reels-vus":["admin"]}');
set role authenticated; set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
do $$ begin
  if (select count(*) from public.etat_etudiant) <> 1 then raise exception 'ÉCHEC : étudiante voit le suivi d''un autre'; end if;
  raise notice 'OK  étudiante : ne voit que son propre suivi';
end $$;
reset role; reset request.jwt.claim.sub;

set role authenticated; set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
do $$ declare n int; begin
  if (select count(*) from public.etat_etudiant) <> 2 then raise exception 'ÉCHEC : admin ne lit pas le suivi des étudiants'; end if;
  update public.etat_etudiant set donnees = '{}' where user_id = '11111111-1111-1111-1111-111111111111'; get diagnostics n = row_count;
  if n <> 0 then raise exception 'ÉCHEC : admin modifie le suivi d''un étudiant'; end if;
  raise notice 'OK  admin : lit le suivi des étudiants sans pouvoir le modifier';
  update public.video_questions set explication = 'Mise à jour' where video_id = 'rdm-ch3-cisaillement' and ordre = 0; get diagnostics n = row_count;
  if n <> 1 then raise exception 'ÉCHEC : admin ne peut pas modifier un quiz'; end if;
  raise notice 'OK  admin : modifie les quiz des vidéos';
end $$;
reset role; reset request.jwt.claim.sub;

-- suppression d'une vidéo : ses questions partent avec elle
delete from public.videos where id = 'rdm-ch2-treillis';
do $$ begin
  if exists (select 1 from public.video_questions where video_id = 'rdm-ch2-treillis') then raise exception 'ÉCHEC : questions orphelines'; end if;
  raise notice 'OK  vidéo supprimée : ses questions sont supprimées aussi';
end $$;
