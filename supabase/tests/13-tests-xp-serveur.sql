\set ON_ERROR_STOP 1
insert into auth.users (id, email, raw_user_meta_data) values ('66666666-6666-6666-6666-666666666666', 'ines@test.local', '{"nom":"Ines"}');
set role authenticated; set request.jwt.claim.sub = '66666666-6666-6666-6666-666666666666';
do $$
declare x jsonb; avant integer; n text; v text;
begin
  x := public.mon_xp();
  if (x ->> 'xp')::integer <> 0 or (x ->> 'niveau')::integer <> 1 then raise exception 'ÉCHEC : nouveau compte %', x; end if;
  raise notice 'OK  nouveau compte : 0 XP, niveau 1';

  begin
    update public.classement set xp = 999999, niveau = 100 where user_id = auth.uid();
    raise exception 'ÉCHEC : XP modifiable directement';
  exception when insufficient_privilege then raise notice 'OK  étudiant : ne peut pas écrire son XP ni son niveau';
  end;
  begin
    update public.classement set badges = array['premiers-pas'] where user_id = auth.uid();
    raise exception 'ÉCHEC : badges modifiables directement';
  exception when insufficient_privilege then raise notice 'OK  étudiant : ne peut pas écrire ses badges';
  end;
  begin
    delete from public.classement where user_id = auth.uid();
    insert into public.classement (user_id, xp) values (auth.uid(), 500000);
    raise exception 'ÉCHEC : ligne de classement créée par l''étudiant';
  exception when insufficient_privilege then raise notice 'OK  étudiant : ne peut pas créer sa ligne de classement';
  end;

  insert into public.donnees_etudiant (user_id, cle, valeur, modifie_le) values (auth.uid(), 'ya-pomos-total', '100000', 1);
  if (select xp from public.classement where user_id = auth.uid()) <> 15 + 16 * 25 then raise exception 'ÉCHEC : pomodoro non plafonné (%)', (select xp from public.classement where user_id = auth.uid()); end if;
  raise notice 'OK  Pomodoro déclarés : plafonnés à 16 par jour d''étude';

  insert into public.donnees_etudiant (user_id, cle, valeur, modifie_le) values (auth.uid(), 'ya-exam-xp', '50000', 1), (auth.uid(), 'ya-srs-rev', '99999', 1);
  x := public.mon_xp() -> 'detail';
  if (x ->> 'examen')::integer <> 180 or (x ->> 'revisions')::integer <> 150 * 5 then raise exception 'ÉCHEC : examen/révisions %', x; end if;
  raise notice 'OK  mode examen et révisions : plafonnés par jour d''étude';

  select id into n from public.notes limit 1;
  insert into public.donnees_etudiant (user_id, cle, valeur, modifie_le) values (auth.uid(), 'ya-notes-lues', jsonb_build_array(n, 'fausse-1', 'fausse-2', n)::text, 1);
  if (public.mon_xp() -> 'detail' ->> 'notes')::integer <> 20 then raise exception 'ÉCHEC : notes inventées comptées'; end if;
  raise notice 'OK  notes lues : seules les vraies notes comptent, une seule fois';

  insert into public.donnees_etudiant (user_id, cle, valeur, modifie_le) values (auth.uid(), 'ya-badges', '["premiers-pas","triche","lecteur"]', 1);
  if (select badges from public.classement where user_id = auth.uid()) @> array['triche'] or cardinality((select badges from public.classement where user_id = auth.uid())) <> 2 then raise exception 'ÉCHEC : badge inventé accepté'; end if;
  raise notice 'OK  badges : les badges inconnus sont ignorés';

  insert into public.donnees_etudiant (user_id, cle, valeur, modifie_le) values (auth.uid(), 'ya-days', '["2001-01-01","2999-12-31","pas-une-date","2026-13-45"]', 1);
  if (public.mon_xp() -> 'detail' ->> 'jours')::integer <> 15 then raise exception 'ÉCHEC : jours inventés comptés'; end if;
  raise notice 'OK  jours d''étude : dates avant l''inscription, futures ou invalides ignorées';

  avant := (select xp from public.classement where user_id = auth.uid());
  select id into v from public.videos limit 1;
  insert into public.progression_videos (user_id, video_id) values (auth.uid(), v);
  if (select xp from public.classement where user_id = auth.uid()) <> avant + 50 then raise exception 'ÉCHEC : vidéo terminée non comptée'; end if;
  raise notice 'OK  vidéo terminée : +50 XP, classement mis à jour automatiquement';

  avant := (select xp from public.classement where user_id = auth.uid());
  insert into public.tentatives_quiz (user_id, note_id, score, total) select auth.uid(), q.note_id, 999, 999 from public.quiz_questions q limit 1;
  if (select xp from public.classement where user_id = auth.uid()) - avant <> (select count(*) * 15 + 30 from public.quiz_questions where note_id = (select note_id from public.tentatives_quiz where user_id = auth.uid() limit 1)) then
    raise exception 'ÉCHEC : score de quiz gonflé accepté';
  end if;
  raise notice 'OK  quiz : le score est plafonné au nombre réel de questions';

  update public.classement set visible = false where user_id = auth.uid();
  if not (select visible from public.classement where user_id = auth.uid()) then raise exception 'ÉCHEC : étudiant masqué'; end if;
  raise notice 'OK  étudiant : la colonne « visible » reste la seule modifiable (et forcée pour un étudiant)';
end $$;
reset role; reset request.jwt.claim.sub;

set role authenticated; set request.jwt.claim.sub = '44444444-4444-4444-4444-444444444444';
do $$ begin
  begin
    perform public.xp_detail('66666666-6666-6666-6666-666666666666');
    raise exception 'ÉCHEC : détail d''XP d''un autre étudiant lisible';
  exception when insufficient_privilege then raise notice 'OK  détail de l''XP : réservé au serveur';
  end;
  begin
    perform public.recalculer_xp('66666666-6666-6666-6666-666666666666');
    raise exception 'ÉCHEC : recalcul appelable';
  exception when insufficient_privilege then raise notice 'OK  recalcul : réservé au serveur';
  end;
end $$;
reset role; reset request.jwt.claim.sub;

set role authenticated; set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222'; set request.jwt.claims = '{"aal":"aal2"}';
do $$ declare x jsonb; begin
  x := public.mon_xp();
  if (x ->> 'niveau')::integer <> 100 then raise exception 'ÉCHEC : fondateur %', x; end if;
  raise notice 'OK  fondateur : toujours niveau 100';
end $$;
reset role; reset request.jwt.claim.sub; reset request.jwt.claims;

do $$ begin
  if exists (select 1 from public.classement where xp_acquis > 0 and fondateur) then raise exception 'ÉCHEC : acquis fondateur'; end if;
  if exists (select 1 from public.classement c where c.xp < c.xp_acquis) then raise exception 'ÉCHEC : XP inférieure à l''acquis'; end if;
  raise notice 'OK  XP déjà gagnée avant le passage au serveur : conservée';
end $$;
