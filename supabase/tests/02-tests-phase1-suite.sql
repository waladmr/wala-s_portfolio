\set ON_ERROR_STOP 1
insert into auth.users (id, email, raw_user_meta_data) values
  ('11111111-1111-1111-1111-111111111111', 'etudiante@test.local', '{"nom":"Asma"}'),
  ('22222222-2222-2222-2222-222222222222', 'fondateur@test.local', '{"nom":"Wala"}');
insert into public.roles_utilisateurs (user_id, role) values ('22222222-2222-2222-2222-222222222222', 'admin');
insert into storage.objects (bucket_id, name) values ('fiches', 'traction.pdf');

set role anon;
do $$ begin
  begin perform count(*) from public.videos; raise exception 'ÉCHEC : visiteur lit les vidéos';
  exception when insufficient_privilege then raise notice 'OK  visiteur sans compte : contenus inaccessibles'; end;
  if exists (select 1 from storage.objects where bucket_id = 'fiches') then raise exception 'ÉCHEC : visiteur voit les fiches'; end if;
  raise notice 'OK  visiteur sans compte : fiches PDF inaccessibles';
end $$;
reset role;

set role authenticated; set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
do $$ declare n int; begin
  if (select count(*) from public.videos) = 0 then raise exception 'ÉCHEC : étudiante ne voit pas les vidéos'; end if;
  if not exists (select 1 from storage.objects where bucket_id = 'fiches') then raise exception 'ÉCHEC : étudiante ne voit pas les fiches'; end if;
  raise notice 'OK  étudiante connectée : contenus et fiches accessibles';
  insert into public.questions (video_id, user_id, auteur, texte, reponse) values ('rdm-ch1-hypotheses', '22222222-2222-2222-2222-222222222222', 'Faux nom', 'Pourquoi σ = N/S ?', 'fausse réponse');
  if (select auteur from public.questions) <> 'Asma' or (select user_id from public.questions) <> '11111111-1111-1111-1111-111111111111' or (select reponse from public.questions) is not null then raise exception 'ÉCHEC : auteur ou réponse falsifiables'; end if;
  raise notice 'OK  question : auteur et compte imposés, réponse impossible à inventer';
  update public.questions set reponse = 'moi' ; get diagnostics n = row_count;
  if n <> 0 then raise exception 'ÉCHEC : étudiante répond'; end if;
  begin insert into storage.objects (bucket_id, name) values ('fiches', 'pirate.pdf'); raise exception 'ÉCHEC : étudiante dépose un fichier';
  exception when insufficient_privilege then raise notice 'OK  étudiante : ne peut ni répondre ni déposer de fichier'; end;
end $$;
reset role; reset request.jwt.claim.sub;

set role authenticated; set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
do $$ declare n int; begin
  update public.questions set reponse = 'Car la contrainte est une force par unité de surface.', texte = 'modifié'; get diagnostics n = row_count;
  if n <> 1 or (select texte from public.questions) <> 'Pourquoi σ = N/S ?' or (select repondu_le from public.questions) is null then raise exception 'ÉCHEC : réponse admin'; end if;
  insert into storage.objects (bucket_id, name) values ('fiches', 'nouvelle.pdf');
  delete from public.questions; get diagnostics n = row_count; if n <> 1 then raise exception 'ÉCHEC : suppression admin'; end if;
  raise notice 'OK  admin : répond (sans pouvoir changer la question), dépose des fiches, supprime';
end $$;
reset role; reset request.jwt.claim.sub;
