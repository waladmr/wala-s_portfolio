drop function if exists public.evasion_creer(), public.evasion_rejoindre(text), public.evasion_etat(uuid), public.evasion_demarrer(uuid), public.evasion_repondre(uuid, integer, numeric), public.evasion_aide(uuid, integer), public.evasion_dire(uuid, text), public.evasion_quitter(uuid), public.quiz_direct_sources(), public.quiz_direct_creer(text, text, integer, integer), public.quiz_direct_rejoindre(text), public.quiz_direct_etat(uuid), public.quiz_direct_suivant(uuid, integer), public.quiz_direct_repondre(uuid, integer, integer), public.quiz_direct_quitter(uuid), public.jeu_code(), public.evasion_enigmes(), public.evasion_finir(uuid, text), public.evasion_ouvrir(uuid, uuid), public.quiz_direct_banque(), public.quiz_direct_peut(), public.quiz_direct_avancer(uuid);
delete from public.jeux_scores where jeu in ('crash', 'vent', 'sons');
alter table public.jeux_scores drop constraint if exists jeux_scores_jeu_check;
alter table public.jeux_scores add constraint jeux_scores_jeu_check check (jeu in ('pont', 'moteur'));

create or replace function public.xp_jeux(u uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select ((select coalesce(count(*) * 60, 0) from public.jeux_scores s where s.user_id = u and s.jeu = 'pont')
    + (select coalesce(count(*) * 100, 0) from public.jeux_scores s where s.user_id = u and s.jeu = 'moteur')
    + (select case when exists (select 1 from public.usines f where f.user_id = u) then 50 else 0 end)
    + (select coalesce(sum(least(g, 5) * 30 + least(p, 5) * 10), 0) from (
        select (d.fini_le at time zone 'Africa/Tunis')::date,
               count(*) filter (where d.gagnant = case when d.joueur1 = u then 1 else 2 end) g,
               count(*) filter (where not d.forfait) p
        from public.duels d where d.statut = 'fini' and u in (d.joueur1, d.joueur2) group by 1) j))::integer
$$;

create or replace function public.jeu_score(p_jeu text, p_niveau integer, p_score integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); mini integer;
begin
  mini := case when p_jeu = 'pont' then (array[50, 100, 280, 380, 360, 800])[p_niveau] when p_jeu = 'moteur' and p_niveau = 1 then 120 end;
  if mini is null or p_score is null or p_score < mini or p_score > 1000000 then raise exception 'YA:score_invalide' using errcode = '22023'; end if;
  insert into public.jeux_scores as s (user_id, jeu, niveau, score) values (moi, p_jeu, p_niveau, p_score)
    on conflict (user_id, jeu, niveau) do update set score = excluded.score, fait_le = now() where excluded.score < s.score;
  return public.jeu_palmares(p_jeu, p_niveau);
end;
$$;

drop table if exists public.evasion_joueurs, public.evasions, public.quiz_direct_joueurs, public.quiz_directs;

select 'ok' as annulation;
