\set ON_ERROR_STOP 1
reset role; reset request.jwt.claim.sub; reset request.jwt.claims;
insert into auth.users (id, email, raw_user_meta_data) values
  ('c8c8c8c8-4848-4000-8000-000000000001', 'profil1@test.local', '{"nom":"Profil Un"}'),
  ('c8c8c8c8-4848-4000-8000-000000000002', 'profil2@test.local', '{"nom":"Profil Deux"}');

set role authenticated; set request.jwt.claim.sub = 'c8c8c8c8-4848-4000-8000-000000000001';
do $$ declare moi uuid := 'c8c8c8c8-4848-4000-8000-000000000001'; r json; k text; begin
  r := public.profil_membre(moi);
  if r ->> 'nom' <> 'Profil Un' or (r -> 'fiche')::text <> 'null' then raise exception 'ÉCHEC : profil vide %', r; end if;
  raise notice 'OK  profil sans fiche : nom affiché, aucun détail';
  insert into public.profils_fiches (couverture, bio, statut, statut_detail, etablissement, formation, ville, linkedin, competences, langues, parcours)
  values (moi || '/couv-1.webp', 'Bonjour', 'stage', 'PFE en conception', 'ENSIT', 'Génie mécanique', 'Tunis', 'https://www.linkedin.com/in/profil-un',
    array['CATIA', 'RDM'], array['Français'], '[{"type":"etudes","lieu":"IPEIT","titre":"Prépa","debut":"2022","fin":"2024"},{"type":"experience","lieu":"Atelier","titre":"","debut":"","fin":""}]');
  r := public.profil_membre(moi);
  if r #>> '{fiche,statut}' <> 'stage' or r #>> '{fiche,parcours,0,lieu}' <> 'IPEIT' or r #>> '{fiche,competences,1}' <> 'RDM' then raise exception 'ÉCHEC : fiche %', r; end if;
  raise notice 'OK  l''étudiant enregistre et relit sa fiche';
  foreach k in array array[
    'statut = ''autre''', 'bio = repeat(''a'', 201)', 'couverture = ''c8c8c8c8-4848-4000-8000-000000000002/x.webp''', 'couverture = user_id || ''/../x.webp''',
    'linkedin = ''javascript:alert(1)''', 'linkedin = ''https://faux-linkedin.com/in/x''', 'linkedin = ''https://www.linkedin.com/in/x"onclick''',
    'competences = array_fill(''a''::text, array[16])', 'competences = array['' '']', 'langues = array[repeat(''a'', 41)]',
    'parcours = ''{}''', 'parcours = ''[1]''', 'parcours = ''[{"type":"etudes","lieu":""}]''', 'parcours = ''[{"type":"etudes","lieu":"A","debut":"hier"}]''',
    'parcours = ''[{"type":"etudes","lieu":"A","x":"y"}]''', 'parcours = ''[{"type":"x","lieu":"A"}]'''] loop
    begin execute 'update public.profils_fiches set ' || k; raise exception 'ÉCHEC : accepté %', k; exception when check_violation then null; end;
  end loop;
  raise notice 'OK  valeurs trop longues, liens étrangers et parcours mal formés refusés';
end $$;

set request.jwt.claim.sub = 'c8c8c8c8-4848-4000-8000-000000000002';
do $$ declare un uuid := 'c8c8c8c8-4848-4000-8000-000000000001'; r json; begin
  if public.profil_membre(un) #>> '{fiche,ville}' <> 'Tunis' then raise exception 'ÉCHEC : fiche invisible pour un autre étudiant'; end if;
  if public.profil_membre(un)::text like '%@test.local%' then raise exception 'ÉCHEC : e-mail visible'; end if;
  raise notice 'OK  un autre étudiant voit la fiche, sans l''e-mail';
  if exists (select 1 from public.profils_fiches) then raise exception 'ÉCHEC : table lisible'; end if;
  update public.profils_fiches set bio = 'piraté' where user_id = un;
  if public.profil_membre(un) #>> '{fiche,bio}' <> 'Bonjour' then raise exception 'ÉCHEC : fiche modifiée par un autre'; end if;
  begin insert into public.profils_fiches (user_id, bio) values ('11111111-1111-1111-1111-111111111111', 'x'); raise exception 'ÉCHEC : fiche au nom d''un autre'; exception when insufficient_privilege then null; end;
  begin perform public.admin_vider_fiche(un); raise exception 'ÉCHEC : effacement par un étudiant'; exception when insufficient_privilege then null; end;
  begin perform public.fiche_json(un); raise exception 'ÉCHEC : fiche_json accessible'; exception when insufficient_privilege then null; end;
  raise notice 'OK  personne ne lit la table, ne modifie ou n''efface la fiche d''un autre';
end $$;

reset role; reset request.jwt.claim.sub;
insert into public.blocages (bloqueur_id, bloque_id) values ('c8c8c8c8-4848-4000-8000-000000000001', 'c8c8c8c8-4848-4000-8000-000000000002');
set role authenticated; set request.jwt.claim.sub = 'c8c8c8c8-4848-4000-8000-000000000002';
do $$ begin
  if public.profil_membre('c8c8c8c8-4848-4000-8000-000000000001') is not null then raise exception 'ÉCHEC : profil visible malgré le blocage'; end if;
  raise notice 'OK  une personne bloquée ne voit plus le profil';
end $$;
reset role; reset request.jwt.claim.sub;
delete from public.blocages where bloqueur_id = 'c8c8c8c8-4848-4000-8000-000000000001';

set role anon;
do $$ begin
  begin perform public.profil_membre('c8c8c8c8-4848-4000-8000-000000000001'); raise exception 'ÉCHEC : profil lu sans compte'; exception when insufficient_privilege then null; end;
  if public.profil_public('c8c8c8c8-4848-4000-8000-000000000001') is not null then raise exception 'ÉCHEC : page publique non demandée'; end if;
  raise notice 'OK  sans compte : rien tant que la page n''est pas publique';
end $$;
reset role;
update public.profils set public = true where id = 'c8c8c8c8-4848-4000-8000-000000000001';
set role anon;
do $$ begin
  if public.profil_public('c8c8c8c8-4848-4000-8000-000000000001') #>> '{fiche,etablissement}' <> 'ENSIT' then raise exception 'ÉCHEC : fiche absente de la page publique'; end if;
  raise notice 'OK  page publique : la fiche apparaît';
end $$;
set role authenticated; set request.jwt.claim.sub = 'c8c8c8c8-4848-4000-8000-000000000001';
update public.profils_fiches set visible = false;
set request.jwt.claim.sub = 'c8c8c8c8-4848-4000-8000-000000000002';
do $$ declare un uuid := 'c8c8c8c8-4848-4000-8000-000000000001'; begin
  if (public.profil_membre(un) -> 'fiche')::text <> 'null' or (public.profil_membre(un) ->> 'visible')::boolean or (public.profil_public(un) -> 'fiche')::text <> 'null' then raise exception 'ÉCHEC : fiche masquée visible'; end if;
  raise notice 'OK  fiche masquée : invisible pour les étudiants et sur la page publique';
end $$;
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222'; set request.jwt.claims = '{"aal":"aal2"}';
do $$ begin
  perform public.admin_vider_fiche('c8c8c8c8-4848-4000-8000-000000000001');
  if exists (select 1 from public.profils_fiches where user_id = 'c8c8c8c8-4848-4000-8000-000000000001') then raise exception 'ÉCHEC : fiche non effacée'; end if;
  raise notice 'OK  le fondateur peut effacer une fiche';
end $$;
reset role; reset request.jwt.claim.sub; reset request.jwt.claims;
delete from auth.users where id in ('c8c8c8c8-4848-4000-8000-000000000001', 'c8c8c8c8-4848-4000-8000-000000000002');
