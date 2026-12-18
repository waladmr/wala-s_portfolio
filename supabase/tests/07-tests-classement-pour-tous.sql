\set ON_ERROR_STOP 1
-- Tests de 10-classement-pour-tous.sql (après 06-tests-classement.sql)
-- un compte qui n'a jamais ouvert le classement mais dont le téléphone a synchronisé niveau et badges
insert into auth.users (id, email, raw_user_meta_data) values ('55555555-5555-5555-5555-555555555555', 'karim@test.local', '{"nom":"Karim"}');
do $$ begin
  if not exists (select 1 from public.classement where user_id = '55555555-5555-5555-5555-555555555555') then raise exception 'ÉCHEC : nouveau compte absent'; end if;
  raise notice 'OK  nouveau compte : dans le classement dès l''inscription';
end $$;
set role authenticated; set request.jwt.claim.sub = '55555555-5555-5555-5555-555555555555';
insert into public.donnees_etudiant (user_id, cle, valeur, modifie_le) values
  ('55555555-5555-5555-5555-555555555555', 'ya-level', '9', 1),
  ('55555555-5555-5555-5555-555555555555', 'ya-badges', '["premiers-pas","lecteur","<x>"]', 1);
reset role; reset request.jwt.claim.sub;
do $$ begin
  if (select niveau from public.classement where user_id = '55555555-5555-5555-5555-555555555555') <> 9
     or (select xp from public.classement where user_id = '55555555-5555-5555-5555-555555555555') <> public.xp_du_niveau(9)
     or (select badges from public.classement where user_id = '55555555-5555-5555-5555-555555555555') <> array['premiers-pas','lecteur'] then
    raise exception 'ÉCHEC : données d''étude non reportées (%)', (select row(niveau, xp, badges) from public.classement where user_id = '55555555-5555-5555-5555-555555555555');
  end if;
  raise notice 'OK  niveau et badges synchronisés depuis n''importe quel appareil → classement à jour (badge invalide ignoré)';
end $$;

set role authenticated; set request.jwt.claim.sub = '44444444-4444-4444-4444-444444444444';
do $$ declare n int; begin
  if (select count(*) from public.classement) < 4 then raise exception 'ÉCHEC : classement incomplet'; end if;
  if not exists (select 1 from public.classement where fondateur) then raise exception 'ÉCHEC : fondateur absent'; end if;
  raise notice 'OK  tout le monde voit tout le classement, fondateur compris (% comptes)', (select count(*) from public.classement);
  update public.classement set visible = false where user_id = '44444444-4444-4444-4444-444444444444';
  if not (select visible from public.classement where user_id = '44444444-4444-4444-4444-444444444444') then raise exception 'ÉCHEC : retrait possible'; end if;
  delete from public.classement where user_id = '44444444-4444-4444-4444-444444444444'; get diagnostics n = row_count;
  if n <> 0 then raise exception 'ÉCHEC : un étudiant se supprime du classement'; end if;
  raise notice 'OK  étudiant : impossible de se retirer du classement';
  update public.classement set xp = 999 where user_id = '55555555-5555-5555-5555-555555555555'; get diagnostics n = row_count;
  if n <> 0 then raise exception 'ÉCHEC : modifie un autre'; end if;
  raise notice 'OK  étudiant : ne modifie toujours pas le score d''un autre';
end $$;
reset role; reset request.jwt.claim.sub;
set role anon;
do $$ begin
  begin perform count(*) from public.classement; raise exception 'ÉCHEC : visiteur';
  exception when insufficient_privilege then raise notice 'OK  visiteur sans compte : toujours rien'; end;
end $$;
reset role;
