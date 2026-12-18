\set ON_ERROR_STOP 1
-- Tests de 11-semaine-annonces-stats-profils.sql (après 07-tests-classement-pour-tous.sql)
-- historique : Karim (5555) gagne 500 XP cette semaine, Asma (1111) avait déjà son XP avant
insert into public.xp_historique (user_id, jour, xp) values
  ('11111111-1111-1111-1111-111111111111', public.aujourdhui_tunis() - 30, 1500),
  ('55555555-5555-5555-5555-555555555555', public.aujourdhui_tunis() - 30, 100)
on conflict (user_id, jour) do update set xp = excluded.xp;
update public.classement set xp = 1000 where user_id = '55555555-5555-5555-5555-555555555555';

set role authenticated; set request.jwt.claim.sub = '44444444-4444-4444-4444-444444444444';
do $$ declare g int; begin
  select gain into g from public.classement_periode('semaine') where user_id = '55555555-5555-5555-5555-555555555555';
  if g <> 900 then raise exception 'ÉCHEC : gain de la semaine = %', g; end if;
  if (select user_id from public.classement_periode('semaine') limit 1) <> '55555555-5555-5555-5555-555555555555' then raise exception 'ÉCHEC : ordre de la semaine'; end if;
  raise notice 'OK  classement de la semaine : XP gagnée depuis lundi (Karim +900, en tête)';
  begin perform count(*) from public.xp_historique; raise exception 'ÉCHEC : historique lisible';
  exception when insufficient_privilege then raise notice 'OK  historique brut illisible par les étudiants'; end;
  -- annonces
  if (select count(*) from public.annonces) <> 0 then null; end if;
  begin insert into public.annonces (titre) values ('Piratée'); raise exception 'ÉCHEC : étudiant publie une annonce';
  exception when insufficient_privilege then raise notice 'OK  étudiant : ne peut pas publier d''annonce'; end;
  begin perform public.stats_admin(); raise exception 'ÉCHEC : statistiques pour un étudiant';
  exception when insufficient_privilege then raise notice 'OK  étudiant : pas d''accès aux statistiques'; end;
  insert into public.reponses_quiz (quiz_id, question, juste) values ('rdm-ch1', 2, false);
  begin perform count(*) from public.reponses_quiz where user_id <> '44444444-4444-4444-4444-444444444444';
    if (select count(*) from public.reponses_quiz) > 0 then raise exception 'ÉCHEC : étudiant lit les réponses'; end if;
  end;
  raise notice 'OK  étudiant : enregistre ses réponses de quiz sans pouvoir les relire';
end $$;
reset role; reset request.jwt.claim.sub;

set role authenticated; set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222'; set request.jwt.claims = '{"aal":"aal2"}';
do $$ declare s json; begin
  insert into public.annonces (titre, texte, lien) values ('Nouveau cours de thermique', 'Lundi à 18 h', '#playlists');
  begin insert into public.annonces (titre, lien) values ('x', 'javascript:alert(1)'); raise exception 'ÉCHEC : lien dangereux';
  exception when check_violation then raise notice 'OK  annonce : seuls les liens internes ou https sont acceptés'; end;
  s := public.stats_admin();
  if (s ->> 'comptes')::int < 4 or json_array_length(s -> 'actifs_jour') <> 30 or (s -> 'quiz' -> 0 ->> 'fausses')::int <> 1 then raise exception 'ÉCHEC : statistiques %', s; end if;
  raise notice 'OK  admin : publie une annonce et lit les statistiques (% comptes)', s ->> 'comptes';
end $$;
reset role; reset request.jwt.claim.sub; reset request.jwt.claims;

-- profil public : invisible tant que l'étudiant ne l'active pas
set role anon;
do $$ begin
  if public.profil_public('11111111-1111-1111-1111-111111111111') is not null then raise exception 'ÉCHEC : profil public sans accord'; end if;
  raise notice 'OK  visiteur : profil non partagé = rien';
end $$;
reset role;
set role authenticated; set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
update public.profils set public = true where id = '11111111-1111-1111-1111-111111111111';
insert into public.donnees_etudiant (user_id, cle, valeur, modifie_le) values ('11111111-1111-1111-1111-111111111111', 'ya-certs', '["initiation-rdm"]', 1)
  on conflict (user_id, cle) do update set valeur = excluded.valeur;
insert into public.donnees_etudiant (user_id, cle, valeur, modifie_le) values ('11111111-1111-1111-1111-111111111111', 'ya-days', json_build_array((public.aujourdhui_tunis() - 1)::text, (public.aujourdhui_tunis() - 2)::text)::text, 1)
  on conflict (user_id, cle) do update set valeur = excluded.valeur;
select public.ma_cle_notifications() is not null as cle_ok \gset
reset role; reset request.jwt.claim.sub;
set role anon;
do $$ declare p json; begin
  p := public.profil_public('11111111-1111-1111-1111-111111111111');
  if p is null or p ->> 'nom' <> 'Asma Ben Ali' or json_array_length(p -> 'certificats') <> 1 then raise exception 'ÉCHEC : profil public %', p; end if;
  raise notice 'OK  visiteur : profil partagé visible (nom, niveau, badges, % certificat)', json_array_length(p -> 'certificats');
end $$;
reset role;
-- notifications du téléphone
do $$ declare k uuid; n json; begin
  select cle into k from public.notif_appareils where user_id = '11111111-1111-1111-1111-111111111111';
  set local role anon;
  n := public.notifications_appareil(k);
  if n is null or (n ->> 'serie')::int <> 2 or (n ->> 'etudie_aujourdhui')::boolean or json_array_length(n -> 'annonces') <> 1 then raise exception 'ÉCHEC : notifications %', n; end if;
  if public.notifications_appareil(gen_random_uuid()) is not null then raise exception 'ÉCHEC : clé inventée'; end if;
  raise notice 'OK  téléphone : rang %/% , série de % jours en danger, 1 annonce ; une clé inventée ne donne rien', n ->> 'rang', n ->> 'total', n ->> 'serie';
end $$;
