\set ON_ERROR_STOP 1
reset role; reset request.jwt.claim.sub; reset request.jwt.claims;
create or replace function pg_temp.devenir(u uuid) returns void language plpgsql as $$ begin
  perform set_config('request.jwt.claim.sub', coalesce(u::text, ''), false); perform set_config('request.jwt.claims', case when u is null then '' else jsonb_build_object('sub', u, 'role', 'authenticated')::text end, false); end $$;
do $$ declare j uuid[]; a uuid; b uuid; c uuid; d uuid; e jsonb; f jsonb; code text; i integer; bonne integer; xa integer; begin
  select array_agg(z.id) into j from (select p.id from public.profils p where p.desactive_le is null and not exists (select 1 from public.roles_utilisateurs r where r.user_id = p.id) order by p.id limit 3) z;
  if coalesce(cardinality(j), 0) < 3 then
    for i in 1..3 - coalesce(cardinality(j), 0) loop insert into auth.users (id, email) values (gen_random_uuid(), 'jeux' || i || '@essai.test'); end loop;
    select array_agg(z.id) into j from (select p.id from public.profils p where p.desactive_le is null and not exists (select 1 from public.roles_utilisateurs r where r.user_id = p.id) order by p.id limit 3) z;
  end if;
  a := j[1]; b := j[2]; c := j[3];
  if c is null then raise exception 'ÉCHEC : pas assez de comptes'; end if;
  delete from public.blocages where bloqueur_id in (a, b, c) or bloque_id in (a, b, c);
  perform pg_temp.devenir(a);
  d := public.duel_creer('fr', false); e := public.duel_etat(d); code := e ->> 'code';
  if e ->> 'phase' <> 'attente' or e ? 'question' then raise exception 'ÉCHEC : attente %', e; end if;
  perform pg_temp.devenir(b);
  if public.duel_rejoindre(lower(code)) <> d then raise exception 'ÉCHEC : rejoindre'; end if;
  perform pg_temp.devenir(c);
  begin perform public.duel_etat(d); raise exception 'ÉCHEC : duel lu par un tiers'; exception when no_data_found then null; end;
  begin perform public.duel_rejoindre(code); raise exception 'ÉCHEC : troisième joueur'; exception when raise_exception then if sqlerrm not like 'YA:%' then raise; end if; end;
  raise notice 'OK  duel par code, réservé à ses deux joueurs';
  perform pg_temp.devenir(a);
  if public.duel_etat(d) ->> 'phase' <> 'compte' then raise exception 'ÉCHEC : compte à rebours'; end if;
  e := public.duel_repondre(d, 0, 0);
  if (select reponses1 from public.duels where id = d) <> '{}'::jsonb then raise exception 'ÉCHEC : réponse avant le départ'; end if;
  for i in 0..4 loop
    update public.duels set depuis = clock_timestamp() - interval '1 second' where id = d;
    select (questions -> i ->> 'b')::integer into bonne from public.duels where id = d;
    perform pg_temp.devenir(a); e := public.duel_etat(d);
    if e ->> 'phase' <> 'question' or (e ->> 'numero')::integer <> i or e -> 'question' ? 'b' or e -> 'question' ? 'e' then raise exception 'ÉCHEC : question % %', i, e; end if;
    e := public.duel_repondre(d, i, bonne);
    e := public.duel_repondre(d, i, bonne);
    perform pg_temp.devenir(b);
    if not (public.duel_etat(d) ->> 'lui_repondu')::boolean then raise exception 'ÉCHEC : réponse adverse non signalée'; end if;
    e := public.duel_repondre(d, i, (bonne + 1) % 2);
    if i < 4 and (e ->> 'phase' <> 'correction' or not e -> 'question' ? 'b') then raise exception 'ÉCHEC : correction %', e; end if;
  end loop;
  if e ->> 'phase' <> 'fini' or e ->> 'resultat' <> 'perdu' or jsonb_array_length(e -> 'bilan') <> 5 then raise exception 'ÉCHEC : fin %', e; end if;
  perform pg_temp.devenir(a); e := public.duel_etat(d);
  if e ->> 'resultat' <> 'gagne' or (e -> 'score' ->> 0)::integer not between 500 and 750 or (e -> 'score' ->> 1)::integer <> 0 then raise exception 'ÉCHEC : score %', e; end if;
  raise notice 'OK  duel complet : bonnes réponses cachées, une seule réponse par question, score et résultat';
  if public.xp_jeux(a) <> 40 or public.xp_jeux(b) <> 10 or (public.xp_detail(a) ->> 'jeux')::integer <> 40 then raise exception 'ÉCHEC : XP duel % %', public.xp_jeux(a), public.xp_jeux(b); end if;
  insert into public.duels (code, joueur1, joueur2, questions, statut, gagnant, fini_le) select 'ZZZZ' || chr(64 + g) || 'Z', a, b, '[]', 'fini', 1, now() from generate_series(1, 9) g;
  if public.xp_jeux(a) <> 200 then raise exception 'ÉCHEC : plafond %', public.xp_jeux(a); end if;
  if (public.mes_duels() ->> 'gagnes')::integer <> 10 or jsonb_array_length(public.mes_duels() -> 'derniers') <> 5 then raise exception 'ÉCHEC : historique'; end if;
  raise notice 'OK  XP des duels, plafond de 5 par jour';
  d := public.duel_chercher('fr'); perform pg_temp.devenir(b);
  if public.duel_chercher('fr') <> d then raise exception 'ÉCHEC : adversaire non trouvé'; end if;
  perform public.duel_etat(d); update public.duels set vu1 = now() - interval '1 minute' where id = d;
  e := public.duel_etat(d);
  if e ->> 'resultat' <> 'gagne' or not (e ->> 'forfait')::boolean then raise exception 'ÉCHEC : forfait %', e; end if;
  d := public.duel_chercher('fr'); perform public.duel_quitter(d);
  if (select statut from public.duels where id = d) <> 'annule' then raise exception 'ÉCHEC : abandon'; end if;
  raise notice 'OK  adversaire trouvé, absence comptée comme forfait, abandon';
  perform pg_temp.devenir(a); xa := public.xp_jeux(a);
  perform public.jeu_score('pont', 1, 900); e := public.jeu_score('pont', 1, 1200);
  if (e -> 'moi' ->> 'score')::integer <> 900 or public.xp_jeux(a) <> xa + 60 then raise exception 'ÉCHEC : meilleur score %', e; end if;
  begin perform public.jeu_score('pont', 1, 5); raise exception 'ÉCHEC : score impossible accepté'; exception when invalid_parameter_value then null; end;
  begin perform public.jeu_score('pont', 9, 900); raise exception 'ÉCHEC : niveau inconnu accepté'; exception when invalid_parameter_value then null; end;
  perform pg_temp.devenir(b); e := public.jeu_score('pont', 1, 800);
  if (e -> 'premiers' -> 0 ->> 'score')::integer <> 800 or (e -> 'moi' ->> 'rang')::integer <> 1 then raise exception 'ÉCHEC : palmarès %', e; end if;
  raise notice 'OK  palmarès des ponts, meilleur score gardé, score impossible refusé';
  perform public.usine_enregistrer('Atelier', 2, '[{"m":"tour","x":1,"z":2,"r":0}]', true);
  begin perform public.usine_enregistrer('X', 0, '[{"m":"<b>","x":1,"z":2,"r":0}]', true); raise exception 'ÉCHEC : plan invalide accepté'; exception when invalid_parameter_value then null; end;
  perform pg_temp.devenir(a); e := public.usine_voir(b);
  if e ->> 'nom' <> 'Atelier' or (e ->> 'moi')::boolean or jsonb_array_length(public.usines_a_visiter()) < 1 then raise exception 'ÉCHEC : visite %', e; end if;
  if (public.usine_voir() ->> 'existe')::boolean then raise exception 'ÉCHEC : mon usine'; end if;
  perform pg_temp.devenir(b); perform public.usine_enregistrer('Atelier', 2, '[]', false);
  perform pg_temp.devenir(a);
  begin perform public.usine_voir(b); raise exception 'ÉCHEC : usine fermée visible'; exception when no_data_found then null; end;
  raise notice 'OK  usine enregistrée, visitée, puis fermée aux visites';
  if exists (select 1 from public.classement where not fondateur and xp >= (select min(xp) from public.classement where fondateur)) then raise exception 'ÉCHEC : fondateur'; end if;
end $$;
do $$ begin
  if has_table_privilege('authenticated', 'public.duels', 'select') or has_table_privilege('anon', 'public.usines', 'select') or has_table_privilege('authenticated', 'public.jeux_scores', 'insert') then raise exception 'ÉCHEC : accès direct aux tables'; end if;
  if has_function_privilege('anon', 'public.duel_etat(uuid)', 'execute') or has_function_privilege('authenticated', 'public.duel_finir(uuid, smallint, boolean)', 'execute') or has_function_privilege('authenticated', 'public.duel_questions(text)', 'execute') then raise exception 'ÉCHEC : fonctions ouvertes'; end if;
  raise notice 'OK  tables des jeux fermées, fonctions internes protégées';
end $$;
select pg_temp.devenir(null);
begin;
\ir ../54-jeux-annulation.sql
do $$ begin
  if to_regclass('public.duels') is not null or public.xp_detail((select user_id from public.classement limit 1)) ? 'jeux' then raise exception 'ÉCHEC : annulation'; end if;
  raise notice 'OK  annulation possible';
end $$;
rollback;
