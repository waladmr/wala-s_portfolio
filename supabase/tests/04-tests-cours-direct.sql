\set ON_ERROR_STOP 1
-- Tests de 05-cours-en-direct.sql (à lancer après 02-tests-phase1-suite.sql, qui crée les deux comptes de test)

insert into public.cours_direct (id, titre, categorie_id, debut, duree_min, lien)
values ('direct-test', 'Séance RDM', (select id from public.categories limit 1), now() + interval '1 day', 60, 'https://meet.jit.si/YousfiAcademy-test');

set role anon;
do $$ begin
  begin perform count(*) from public.cours_direct; raise exception 'ÉCHEC : visiteur lit les cours en direct';
  exception when insufficient_privilege then raise notice 'OK  visiteur sans compte : cours en direct (et liens) inaccessibles'; end;
end $$;
reset role;

set role authenticated; set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
do $$ declare n int; begin
  if (select count(*) from public.cours_direct) <> 1 then raise exception 'ÉCHEC : étudiante ne voit pas les cours'; end if;
  raise notice 'OK  étudiante : voit les cours en direct et leur lien';
  update public.cours_direct set lien = 'https://pirate.example'; get diagnostics n = row_count;
  if n <> 0 then raise exception 'ÉCHEC : étudiante modifie un cours'; end if;
  delete from public.cours_direct; get diagnostics n = row_count;
  if n <> 0 then raise exception 'ÉCHEC : étudiante supprime un cours'; end if;
  begin insert into public.cours_direct (id, titre, debut, lien) values ('x', 'x', now(), 'https://x.org'); raise exception 'ÉCHEC : étudiante crée un cours';
  exception when insufficient_privilege then raise notice 'OK  étudiante : ne peut ni créer, ni modifier, ni supprimer un cours'; end;
end $$;
reset role; reset request.jwt.claim.sub;

set role authenticated; set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
do $$ declare n int; begin
  insert into public.cours_direct (id, titre, debut, duree_min, lien) values ('direct-test-2', 'Séance 2', now() + interval '2 day', 90, 'https://meet.jit.si/YousfiAcademy-test2');
  update public.cours_direct set duree_min = 45 where id = 'direct-test'; get diagnostics n = row_count;
  if n <> 1 then raise exception 'ÉCHEC : admin ne modifie pas un cours'; end if;
  begin insert into public.cours_direct (id, titre, debut, lien) values ('direct-bad', 'x', now(), 'javascript:alert(1)'); raise exception 'ÉCHEC : lien non https accepté';
  exception when check_violation then raise notice 'OK  admin : crée et modifie les cours ; un lien qui n''est pas https:// est refusé'; end;
  delete from public.cours_direct where id = 'direct-test-2'; get diagnostics n = row_count;
  if n <> 1 then raise exception 'ÉCHEC : admin ne supprime pas un cours'; end if;
  raise notice 'OK  admin : supprime un cours';
end $$;
reset role; reset request.jwt.claim.sub;
delete from public.cours_direct where id = 'direct-test';
