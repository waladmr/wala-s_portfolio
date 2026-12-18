\set ON_ERROR_STOP 1
-- Tests de 09-classement.sql (après 05-tests-photo.sql : 1111… Asma, 2222… admin, 4444… Leila)
set role authenticated; set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
do $$ declare n int; begin
  insert into public.classement (user_id, nom, photo, xp, niveau, badges) values ('11111111-1111-1111-1111-111111111111', 'Faux nom', '4444/x.webp', 1280, 12, array['premiers-pas', 'lecteur']);
  if (select nom from public.classement where user_id = '11111111-1111-1111-1111-111111111111') <> 'Asma' then raise exception 'ÉCHEC : nom falsifiable'; end if;
  raise notice 'OK  étudiante : publie son XP ; nom et photo viennent du profil';
  update public.classement set xp = 1500, nom = 'Autre' where user_id = '11111111-1111-1111-1111-111111111111';
  if (select xp from public.classement where user_id = '11111111-1111-1111-1111-111111111111') <> 1500 or (select nom from public.classement where user_id = '11111111-1111-1111-1111-111111111111') <> 'Asma' then raise exception 'ÉCHEC : mise à jour'; end if;
  raise notice 'OK  étudiante : met à jour son XP (pas son nom)';
  begin insert into public.classement (user_id, xp) values ('44444444-4444-4444-4444-444444444444', 999999); raise exception 'ÉCHEC : écrit pour un autre';
  exception when insufficient_privilege or unique_violation then raise notice 'OK  étudiante : ne peut pas publier pour un autre compte'; end;
  begin update public.classement set xp = 2000000 where user_id = '11111111-1111-1111-1111-111111111111'; raise exception 'ÉCHEC : XP absurde';
  exception when check_violation then raise notice 'OK  étudiante : XP plafonnée'; end;
  begin update public.classement set badges = array['<script>'] where user_id = '11111111-1111-1111-1111-111111111111'; raise exception 'ÉCHEC : badge libre';
  exception when invalid_parameter_value then raise notice 'OK  étudiante : identifiants de badges contrôlés'; end;
end $$;
reset role; reset request.jwt.claim.sub;

set role authenticated; set request.jwt.claim.sub = '44444444-4444-4444-4444-444444444444';
do $$ declare n int; begin
  insert into public.classement (xp, niveau, badges) values (300, 4, array['premiers-pas']);
  if (select count(*) from public.classement) <> 2 then raise exception 'ÉCHEC : ne voit pas le classement'; end if;
  raise notice 'OK  autre étudiante : voit le classement des étudiants visibles';
  update public.classement set xp = 0 where user_id = '11111111-1111-1111-1111-111111111111'; get diagnostics n = row_count;
  if n <> 0 then raise exception 'ÉCHEC : modifie le score d''un autre'; end if;
  delete from public.classement where user_id = '11111111-1111-1111-1111-111111111111'; get diagnostics n = row_count;
  if n <> 0 then raise exception 'ÉCHEC : retire un autre'; end if;
  raise notice 'OK  autre étudiante : ne peut ni modifier ni retirer un autre';
  update public.classement set visible = false where user_id = '44444444-4444-4444-4444-444444444444';
end $$;
reset role; reset request.jwt.claim.sub;

set role authenticated; set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
do $$ begin
  if exists (select 1 from public.classement where user_id = '44444444-4444-4444-4444-444444444444') then raise exception 'ÉCHEC : compte masqué visible'; end if;
  raise notice 'OK  un étudiant qui se retire n''apparaît plus pour les autres';
end $$;
reset role; reset request.jwt.claim.sub;

set role authenticated; set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222'; set request.jwt.claims = '{"aal":"aal2"}';
do $$ begin
  insert into public.classement (xp, niveau) values (50000, 40);
  if (select visible from public.classement where user_id = '22222222-2222-2222-2222-222222222222') then raise exception 'ÉCHEC : admin visible'; end if;
  raise notice 'OK  admin : jamais visible dans le classement';
end $$;
reset role; reset request.jwt.claim.sub; reset request.jwt.claims;

set role authenticated; set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
update public.profils set nom = 'Asma Ben Ali' where id = '11111111-1111-1111-1111-111111111111';
do $$ begin
  if (select nom from public.classement where user_id = '11111111-1111-1111-1111-111111111111') <> 'Asma Ben Ali' then raise exception 'ÉCHEC : nom non suivi'; end if;
  if exists (select 1 from public.classement where user_id = '22222222-2222-2222-2222-222222222222') then raise exception 'ÉCHEC : étudiante voit l''admin'; end if;
  raise notice 'OK  le classement suit le nom du profil ; l''admin n''y est pas';
end $$;
reset role; reset request.jwt.claim.sub;

set role anon;
do $$ begin
  begin perform count(*) from public.classement; raise exception 'ÉCHEC : visiteur lit le classement';
  exception when insufficient_privilege then raise notice 'OK  visiteur sans compte : classement inaccessible'; end;
end $$;
reset role;
