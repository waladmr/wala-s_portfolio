\set ON_ERROR_STOP 1
-- Tests de 14 (après 13) : le fondateur se masque, un étudiant ne le peut toujours pas
set role authenticated; set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222'; set request.jwt.claims = '{"aal":"aal2"}';
update public.classement set visible = false where user_id = '22222222-2222-2222-2222-222222222222';
do $$ begin
  if (select visible from public.classement where user_id = '22222222-2222-2222-2222-222222222222') then raise exception 'ÉCHEC : fondateur pas masqué'; end if;
  raise notice 'OK  fondateur : peut se retirer du classement';
end $$;
reset role; reset request.jwt.claim.sub; reset request.jwt.claims;
set role authenticated; set request.jwt.claim.sub = '44444444-4444-4444-4444-444444444444';
do $$ begin
  if exists (select 1 from public.classement where user_id = '22222222-2222-2222-2222-222222222222') then raise exception 'ÉCHEC : fondateur masqué visible'; end if;
  if exists (select 1 from public.classement_periode('semaine') where user_id = '22222222-2222-2222-2222-222222222222') then raise exception 'ÉCHEC : visible dans la semaine'; end if;
  raise notice 'OK  étudiant : ne voit plus le fondateur masqué (général et semaine)';
  update public.classement set visible = false where user_id = '44444444-4444-4444-4444-444444444444';
  if not (select visible from public.classement where user_id = '44444444-4444-4444-4444-444444444444') then raise exception 'ÉCHEC : étudiant masqué'; end if;
  raise notice 'OK  étudiant : toujours obligatoire';
end $$;
reset role; reset request.jwt.claim.sub;
set role authenticated; set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222'; set request.jwt.claims = '{"aal":"aal2"}';
update public.classement set visible = true where user_id = '22222222-2222-2222-2222-222222222222';
do $$ begin
  if not (select visible from public.classement where user_id = '22222222-2222-2222-2222-222222222222') or (select niveau from public.classement where user_id = '22222222-2222-2222-2222-222222222222') <> 100 then raise exception 'ÉCHEC : retour'; end if;
  raise notice 'OK  fondateur : peut revenir dans le classement (niveau 100 conservé)';
end $$;
reset role; reset request.jwt.claim.sub; reset request.jwt.claims;
