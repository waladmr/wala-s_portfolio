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

  select count(*), count(pv.video_id) into nv, nv_faites
  from public.videos v
  left join public.progression_videos pv on pv.video_id = v.id and pv.user_id = moi
  where v.playlist_id = formation_id and v.publie
    and exists (select 1 from public.videos_versions vv where vv.video_id = v.id and (coalesce(vv.youtube, '') <> '' or coalesce(vv.fichier, '') <> ''));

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

create or replace function public.profil_public(id uuid) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'nom', p.nom, 'photo', p.photo, 'depuis', p.cree_le,
    'niveau', c.niveau, 'xp', c.xp, 'badges', c.badges, 'fondateur', c.fondateur,
    'rang', (select count(*) + 1 from public.classement c2 where c2.visible and c2.xp > c.xp),
    'comptes', (select count(*) from public.classement where visible),
    'certificats', (select coalesce(json_agg(pl.titre), '[]') from public.donnees_etudiant d,
                      jsonb_array_elements_text(case when jsonb_typeof(d.valeur::jsonb) = 'array' then d.valeur::jsonb else '[]'::jsonb end) cid
                      join public.playlists pl on pl.id = cid
                    where d.user_id = p.id and d.cle = 'ya-certs'))
  from public.profils p left join public.classement c on c.user_id = p.id
  where p.id = profil_public.id and p.public;
$$;

drop trigger if exists date_serveur on public.progression_videos;
drop trigger if exists controle on public.tentatives_quiz;
drop function if exists public.progression_date();
drop function if exists public.tentative_controle();
drop function if exists public.duree_secondes(text);
grant execute on function public.bloque_entre(uuid, uuid) to authenticated;

select 'ok' as annulation;
