-- =====================================================================
--  Yousfi Academy — certificats vérifiables (à exécuter une fois, après 11)
--  - registre des certificats : un numéro unique (YA-XXXX-XXXX-XXXX) par étudiant et par formation
--  - le numéro n'est délivré que si la base constate elle-même que la formation est terminée
--    (toutes les vidéos terminées, quiz des notes réussis à 75 % ou plus)
--  - nom de l'étudiant et titre de la formation figés à la délivrance (le certificat ne change plus)
--  - vérification publique (sans compte) : authentique, révoqué ou introuvable
--  - le fondateur peut révoquer un certificat (fraude…)
--  Ne supprime aucune donnée existante.
-- =====================================================================
create table if not exists public.certificats (
  id              text primary key,
  user_id         uuid not null references auth.users (id) on delete cascade,
  playlist_id     text not null references public.playlists (id) on delete restrict,
  nom             text not null,
  formation       text not null,
  niveau          text not null check (niveau in ('associate', 'professional', 'expert')),
  score           smallint check (score between 0 and 100),
  nb_videos       smallint not null default 0,
  nb_quiz         smallint not null default 0,
  delivre_le      timestamptz not null default now(),
  revoque         boolean not null default false,
  motif           text check (char_length(motif) <= 300),
  unique (user_id, playlist_id)
);
alter table public.certificats enable row level security;
drop policy if exists "certificats : les siens" on public.certificats;
drop policy if exists "certificats : admin"     on public.certificats;
create policy "certificats : les siens" on public.certificats for select to authenticated using (user_id = (select auth.uid()));
create policy "certificats : admin"     on public.certificats for all to authenticated using (public.est_admin()) with check (public.est_admin());
revoke all on public.certificats from anon;
grant select, update on public.certificats to authenticated;     -- création seulement par delivrer_certificat()

-- Délivre (ou retrouve) le certificat de l'étudiant connecté pour une formation.
create or replace function public.delivrer_certificat(formation_id text) returns json
language plpgsql security definer set search_path = '' as $$
declare
  moi uuid := auth.uid();
  existant public.certificats;
  pl public.playlists;
  nv int; nv_faites int; nq int; nq_ok int; sc int; niv text; nom_etudiant text; num text;
begin
  if moi is null then raise exception 'non connecté' using errcode = '42501'; end if;
  select * into existant from public.certificats where user_id = moi and playlist_id = formation_id;
  if found then return row_to_json(existant); end if;
  select * into pl from public.playlists where id = formation_id and publie;
  if not found then raise exception 'formation introuvable' using errcode = 'P0002'; end if;

  -- vidéos de la formation (publiées, avec un lien YouTube ou un fichier)
  select count(*), count(pv.video_id) into nv, nv_faites
  from public.videos v
  left join public.progression_videos pv on pv.video_id = v.id and pv.user_id = moi
  where v.playlist_id = formation_id and v.publie
    and exists (select 1 from public.videos_versions vv where vv.video_id = v.id and (coalesce(vv.youtube, '') <> '' or coalesce(vv.fichier, '') <> ''));

  -- quiz des notes liées à ces vidéos : meilleur score ≥ 75 %
  with notes_q as (
    select n.id, (select count(*) from public.quiz_questions q where q.note_id = n.id) as total
    from public.notes n
    where n.id in (select v.note_id from public.videos v where v.playlist_id = formation_id and v.publie and v.note_id is not null)
  ), meilleurs as (
    select nq.id, nq.total, (select max(t.score) from public.tentatives_quiz t where t.user_id = moi and t.note_id = nq.id) as best
    from notes_q nq where nq.total > 0
  )
  select count(*), count(*) filter (where best >= ceil(total * 0.75)),
         round(100 * avg(least(1.0, coalesce(best, 0)::numeric / total)))
  into nq, nq_ok, sc from meilleurs;

  if not public.est_admin() and (nv = 0 or nv_faites < nv or nq_ok < nq) then
    raise exception 'formation non terminée' using errcode = 'P0001',
      hint = format('%s/%s vidéos terminées, %s/%s quiz réussis', nv_faites, nv, nq_ok, nq);
  end if;

  niv := case when sc >= 95 then 'expert' when sc >= 85 then 'professional' else 'associate' end;
  select coalesce(nullif(trim(nom), ''), 'Étudiant') into nom_etudiant from public.profils where id = moi;
  loop
    num := 'YA-' || upper(substr(md5(gen_random_uuid()::text), 1, 4)) || '-' || upper(substr(md5(gen_random_uuid()::text), 1, 4)) || '-' || upper(substr(md5(gen_random_uuid()::text), 1, 4));
    exit when not exists (select 1 from public.certificats where id = num);
  end loop;
  insert into public.certificats (id, user_id, playlist_id, nom, formation, niveau, score, nb_videos, nb_quiz)
  values (num, moi, formation_id, coalesce(nom_etudiant, 'Étudiant'), pl.titre, niv, sc, nv, nq)
  returning * into existant;
  return row_to_json(existant);
end;
$$;
revoke all on function public.delivrer_certificat(text) from public, anon;
grant execute on function public.delivrer_certificat(text) to authenticated;

-- l'étudiant ne peut rien modifier ; seul l'admin révoque (motif) ou rétablit
create or replace function public.certificat_modif() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not public.est_admin() then raise exception 'non autorisé' using errcode = '42501'; end if;
  new.id = old.id; new.user_id = old.user_id; new.playlist_id = old.playlist_id; new.nom = old.nom; new.formation = old.formation;
  new.niveau = old.niveau; new.score = old.score; new.nb_videos = old.nb_videos; new.nb_quiz = old.nb_quiz; new.delivre_le = old.delivre_le;
  return new;
end;
$$;
drop trigger if exists modif on public.certificats;
create trigger modif before update on public.certificats for each row execute function public.certificat_modif();

-- Vérification publique : https://…/verifier.html?id=YA-XXXX-XXXX-XXXX
create or replace function public.verifier_certificat(numero text) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('id', c.id, 'nom', c.nom, 'formation', c.formation, 'niveau', c.niveau, 'score', c.score,
                           'nb_videos', c.nb_videos, 'nb_quiz', c.nb_quiz, 'delivre_le', c.delivre_le,
                           'revoque', c.revoque, 'motif', case when c.revoque then c.motif end)
  from public.certificats c where c.id = upper(trim(numero));
$$;
revoke all on function public.verifier_certificat(text) from public;
grant execute on function public.verifier_certificat(text) to anon, authenticated;

select 'ok' as certificats_verifiables;
