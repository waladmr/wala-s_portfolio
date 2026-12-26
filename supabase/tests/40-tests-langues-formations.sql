\set ON_ERROR_STOP 1
reset role; reset request.jwt.claim.sub; reset request.jwt.claims;
do $$ declare c text; n integer; begin
  select id into c from public.categories limit 1;
  select count(*) into n from public.playlists where langue <> 'fr' or version_de is not null;
  if n <> 0 then raise exception 'ÉCHEC : formations existantes modifiées'; end if;
  raise notice 'OK  les formations existantes restent en français, sans lien';
  insert into public.playlists (id, titre, categorie_id) values ('essai-fr', 'Cours', c);
  insert into public.playlists (id, titre, categorie_id, langue, version_de) values ('essai-en', 'Course', c, 'en', 'essai-fr');
  begin update public.playlists set langue = 'de' where id = 'essai-en'; raise exception 'ÉCHEC : langue inconnue acceptée'; exception when check_violation then null; end;
  begin update public.playlists set version_de = 'essai-en' where id = 'essai-en'; raise exception 'ÉCHEC : version d''elle-même'; exception when check_violation then null; end;
  begin update public.playlists set version_de = 'inconnue' where id = 'essai-en'; raise exception 'ÉCHEC : version d''une formation inconnue'; exception when foreign_key_violation then null; end;
  raise notice 'OK  langue inconnue et lien impossible refusés';
  delete from public.playlists where id = 'essai-fr';
  if not exists (select 1 from public.playlists where id = 'essai-en' and version_de is null) then raise exception 'ÉCHEC : version perdue avec l''original'; end if;
  raise notice 'OK  supprimer l''original garde l''autre version';
  delete from public.playlists where id = 'essai-en';
end $$;
