\set ON_ERROR_STOP 1
-- Tests de 16-modeles-cad.sql
set role authenticated; set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222'; set request.jwt.claims = '{"aal":"aal2"}';
insert into public.modeles_cad (id, titre, fichier, miniature) values ('reducteur', 'Réducteur', 'cad/reducteur.glb', 'cad/reducteur.webp');
insert into public.modeles_cad (id, titre, fichier, publie) values ('brouillon', 'Brouillon', 'cad/brouillon.glb', false);
do $$ begin
  begin insert into public.modeles_cad (id, titre, fichier) values ('x', 'X', 'https://ailleurs/x.glb'); raise exception 'ÉCHEC : adresse extérieure';
  exception when check_violation then raise notice 'OK  admin : seuls les fichiers du stockage cad/ sont acceptés'; end;
end $$;
reset role; reset request.jwt.claim.sub; reset request.jwt.claims;
set role anon;
do $$ declare n int; begin
  if (select count(*) from public.modeles_cad) <> 1 then raise exception 'ÉCHEC : visiteur voit % modèles', (select count(*) from public.modeles_cad); end if;
  raise notice 'OK  visiteur : voit les modèles publiés (pas les brouillons)';
  begin insert into public.modeles_cad (id, titre, fichier) values ('pirate', 'P', 'cad/pirate.glb'); raise exception 'ÉCHEC : visiteur ajoute';
  exception when insufficient_privilege then raise notice 'OK  visiteur : ne peut rien ajouter'; end;
end $$;
reset role;
set role authenticated; set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
do $$ declare n int; begin
  update public.modeles_cad set titre = 'Piraté'; get diagnostics n = row_count;
  if n <> 0 then raise exception 'ÉCHEC : étudiant modifie'; end if;
  raise notice 'OK  étudiant : ne peut pas modifier les modèles';
end $$;
reset role; reset request.jwt.claim.sub;
