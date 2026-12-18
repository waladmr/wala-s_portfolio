\set ON_ERROR_STOP 1
-- Tests de 08-photo-de-profil.sql (après 04-tests-corrections.sql : 1111… étudiante Asma, 2222… admin)
insert into auth.users (id, email, raw_user_meta_data) values ('44444444-4444-4444-4444-444444444444', 'leila@test.local', '{"nom":"Leila"}');

set role authenticated; set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
do $$ declare n int; begin
  insert into storage.objects (bucket_id, name) values ('avatars', '11111111-1111-1111-1111-111111111111/photo.webp');
  raise notice 'OK  étudiante : dépose sa photo dans son dossier';
  begin insert into storage.objects (bucket_id, name) values ('avatars', '44444444-4444-4444-4444-444444444444/photo.webp'); raise exception 'ÉCHEC : photo dans le dossier d''un autre';
  exception when insufficient_privilege then raise notice 'OK  étudiante : ne peut pas déposer dans le dossier d''un autre'; end;
  begin insert into storage.objects (bucket_id, name) values ('medias', '11111111-1111-1111-1111-111111111111/x.webp'); raise exception 'ÉCHEC : écrit dans medias';
  exception when insufficient_privilege then raise notice 'OK  étudiante : n''écrit pas dans les autres stockages'; end;
  update public.profils set photo = '11111111-1111-1111-1111-111111111111/photo.webp' where id = '11111111-1111-1111-1111-111111111111';
  raise notice 'OK  étudiante : enregistre sa photo de profil';
  begin update public.profils set photo = '44444444-4444-4444-4444-444444444444/photo.webp' where id = '11111111-1111-1111-1111-111111111111'; raise exception 'ÉCHEC : photo d''un autre';
  exception when check_violation then raise notice 'OK  étudiante : ne peut pas prendre la photo d''un autre compte'; end;
  begin update public.profils set photo = 'https://exemple.com/x.png' where id = '11111111-1111-1111-1111-111111111111'; raise exception 'ÉCHEC : adresse extérieure';
  exception when check_violation then raise notice 'OK  étudiante : pas d''adresse extérieure comme photo'; end;
  update public.profils set photo = '11111111-1111-1111-1111-111111111111/x.webp' where id = '44444444-4444-4444-4444-444444444444'; get diagnostics n = row_count;
  if n <> 0 then raise exception 'ÉCHEC : modifie le profil d''un autre'; end if;
  raise notice 'OK  étudiante : ne modifie pas le profil d''un autre';
  delete from public.questions where user_id = '11111111-1111-1111-1111-111111111111';
  insert into public.questions (video_id, texte, photo) values ('rdm-ch1-hypotheses', 'Avec photo ?', '44444444-4444-4444-4444-444444444444/faux.webp');
  if (select photo from public.questions where texte = 'Avec photo ?') <> '11111111-1111-1111-1111-111111111111/photo.webp' then raise exception 'ÉCHEC : photo de question falsifiable'; end if;
  raise notice 'OK  question : la photo vient du profil (non falsifiable)';
  update public.profils set photo = '11111111-1111-1111-1111-111111111111/nouvelle.webp' where id = '11111111-1111-1111-1111-111111111111';
  if (select photo from public.questions where texte = 'Avec photo ?') <> '11111111-1111-1111-1111-111111111111/nouvelle.webp' then raise exception 'ÉCHEC : nouvelle photo non reportée'; end if;
  raise notice 'OK  question : suit le changement de photo du profil';
end $$;
reset role; reset request.jwt.claim.sub;

set role authenticated; set request.jwt.claim.sub = '44444444-4444-4444-4444-444444444444';
do $$ declare n int; begin
  update storage.objects set name = '44444444-4444-4444-4444-444444444444/vol.webp' where name like '11111111%'; get diagnostics n = row_count;
  if n <> 0 then raise exception 'ÉCHEC : modifie la photo d''un autre'; end if;
  delete from storage.objects where name like '11111111%'; get diagnostics n = row_count;
  if n <> 0 then raise exception 'ÉCHEC : supprime la photo d''un autre'; end if;
  raise notice 'OK  autre étudiante : ne peut ni modifier ni supprimer la photo d''un autre';
end $$;
reset role; reset request.jwt.claim.sub;
