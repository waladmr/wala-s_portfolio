drop trigger if exists xp_insertion on public.avis_formations;
drop trigger if exists xp_modification on public.avis_formations;
drop trigger if exists xp_suppression on public.avis_formations;
drop trigger if exists xp_insertion on public.profils_fiches;
drop trigger if exists xp_modification on public.profils_fiches;
drop trigger if exists xp_suppression on public.profils_fiches;

alter table public.classement disable trigger user;
update public.classement set niveau = 100 where niveau > 100;
alter table public.classement enable trigger user;

alter table public.classement drop constraint if exists classement_niveau_check;
alter table public.classement add constraint classement_niveau_check check (niveau between 1 and 100);

create or replace function public.xp_du_niveau(l integer) returns integer
language sql immutable set search_path = '' as $$ select 50 * (greatest(l, 1) - 1) + 6 * (greatest(l, 1) - 1) * (greatest(l, 1) - 2) $$;

create or replace function public.lire_niveau(v text) returns integer
language plpgsql immutable set search_path = '' as $$
begin return least(greatest(coalesce((v::jsonb #>> '{}')::numeric::integer, 1), 1), 100);
exception when others then return 1; end;
$$;

create or replace function public.niveau_de_xp(x integer) returns smallint
language sql immutable set search_path = '' as $$
  select coalesce(max(l), 1)::smallint from generate_series(1, 100) l where public.xp_du_niveau(l) <= greatest(x, 0)
$$;

create or replace function public.badges_connus() returns text[]
language sql immutable set search_path = '' as $$
  select array['premiers-pas', 'lecteur', 'premier-quiz', 'sans-faute', 'expert-quiz', 'collection', 'tour-themes', 'diplome',
    'communaute', 'proposition', 'major', 'concentre', 'organise', 'appli', 'premier-reel', 'fan-reels', 'tous-reels', 'quiz-videos',
    'champion-semaine', 'polyglotte', 'calculateur', 'defi7', 'memoire', 'labo']
$$;

create or replace function public.classement_profil() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' and auth.uid() is not null and pg_trigger_depth() <= 1 then new.user_id = auth.uid(); end if;
  select p.nom, p.photo into new.nom, new.photo from public.profils p where p.id = new.user_id;
  new.fondateur = exists (select 1 from public.roles_utilisateurs r where r.user_id = new.user_id and r.role = 'admin');
  if not new.fondateur then new.visible = true; end if;
  if exists (select 1 from unnest(new.badges) b where b !~ '^[a-z0-9-]{1,40}$') then
    raise exception 'badge invalide' using errcode = '22023';
  end if;
  if new.fondateur then
    new.niveau = 100;
    new.xp = greatest(new.xp, public.xp_du_niveau(100));
    new.badges = (select array_agg(distinct b) from unnest(new.badges || array['premiers-pas', 'lecteur', 'premier-quiz', 'sans-faute', 'expert-quiz',
      'collection', 'tour-themes', 'diplome', 'communaute', 'proposition', 'major', 'concentre', 'organise', 'appli', 'premier-reel',
      'fan-reels', 'tous-reels', 'quiz-videos', 'champion-semaine', 'polyglotte']) b);
  end if;
  new.modifie_le = now();
  return new;
end;
$$;

create or replace function public.xp_detail(u uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  debut date; fin date := public.aujourdhui_tunis();
  suivi jsonb; jours integer; etudies integer; r jsonb := '{}'::jsonb; v integer;
begin
  select (u2.created_at at time zone 'Africa/Tunis')::date into debut from auth.users u2 where u2.id = u;
  if debut is null then return jsonb_build_object('total', 0); end if;
  select e.donnees into suivi from public.etat_etudiant e where e.user_id = u;
  suivi := coalesce(suivi, '{}'::jsonb);

  select count(*) into jours from (
    select public.date_sure(d) from unnest(public.liste_json(public.donnee_json(u, 'ya-days'))) d
      where public.date_sure(d) between debut and fin
    union
    select a.jour from public.activite a where a.user_id = u
  ) j;
  etudies := jours;
  jours := greatest(jours, 1);

  select count(*) * 50 into v from public.progression_videos p join public.videos x on x.id = p.video_id where p.user_id = u;
  r := r || jsonb_build_object('videos', v);
  select count(*) * 20 into v from public.notes n where n.id = any(public.liste_json(public.donnee_json(u, 'ya-notes-lues')));
  r := r || jsonb_build_object('notes', v);
  select count(*) * 15 into v from public.documents d where d.id = any(public.liste_json(public.donnee_json(u, 'ya-pdfs')));
  r := r || jsonb_build_object('fiches', v);

  select coalesce(sum(b * 15 + case when b = n then 30 else 0 end), 0) into v from (
    select q.n, least(max(t.score), q.n) b
    from public.tentatives_quiz t
    join (select note_id, count(*)::integer n from public.quiz_questions group by note_id) q on q.note_id = t.note_id
    where t.user_id = u group by q.note_id, q.n
  ) s;
  r := r || jsonb_build_object('quiz', v);

  select coalesce(sum(b * 15 + case when b = n then 30 else 0 end), 0) into v from (
    select q.n, least(public.entier_json(suivi -> 'ya-quiz-videos' -> q.video_id), q.n) b
    from (select video_id, count(*)::integer n from public.video_questions group by video_id) q
    where jsonb_typeof(suivi -> 'ya-quiz-videos' -> q.video_id) = 'number'
  ) s;
  r := r || jsonb_build_object('quiz_videos', v);

  select count(*) * 10 into v from public.reels x where x.id = any(public.liste_json(suivi -> 'ya-reels-vus'));
  r := r || jsonb_build_object('reels', v);
  r := r || jsonb_build_object('examen', least(public.entier_json(public.donnee_json(u, 'ya-exam-xp')), 180 * jours, 6000));
  select count(*) * 150 into v from public.certificats c where c.user_id = u and not c.revoque;
  r := r || jsonb_build_object('certificats', v);
  r := r || jsonb_build_object('pomodoro', least(public.entier_json(public.donnee_json(u, 'ya-pomos-total')), 16 * jours) * 25);

  select count(*) into v from jsonb_array_elements(case when jsonb_typeof(public.donnee_json(u, 'ya-todo')) = 'array' then public.donnee_json(u, 'ya-todo') else '[]'::jsonb end) t
    where jsonb_typeof(t) = 'object' and t ->> 'done' = 'true';
  r := r || jsonb_build_object('taches', least(v, 200, 30 * jours) * 10);
  r := r || jsonb_build_object('jours', etudies * 15);

  select least(count(*), 20) * 20 into v from public.questions q where q.user_id = u;
  r := r || jsonb_build_object('commentaires', v + least(public.entier_json(public.donnee_json(u, 'ya-props')), 5) * 40);

  select least(count(*), 500, 100 * jours) * 20 into v from public.exercices_reussis x where x.user_id = u;
  r := r || jsonb_build_object('exercices', v);

  select count(*) * 40 into v from jsonb_each_text(case when jsonb_typeof(public.donnee_json(u, 'ya-defis')) = 'object' then public.donnee_json(u, 'ya-defis') else '{}'::jsonb end) e
    where e.value = 'ok' and public.date_sure(e.key) between debut and fin;
  r := r || jsonb_build_object('defis', v);
  r := r || jsonb_build_object('revisions', least(public.entier_json(public.donnee_json(u, 'ya-srs-rev')), 2000, 150 * jours) * 5);
  r := r || jsonb_build_object('laboratoire', cardinality(array(select unnest(public.liste_json(public.donnee_json(u, 'ya-labs'))) intersect select unnest(array['poutre', 'ecoulement', 'engrenages']))) * 30);
  r := r || jsonb_build_object('badges', cardinality(array(select unnest(public.liste_json(public.donnee_json(u, 'ya-badges'))) intersect select unnest(public.badges_connus()))) * 50);

  select least(count(*), 20) * 100 into v from public.parrainages p where p.parrain = u and p.valide_le is not null;
  r := r || jsonb_build_object('parrainage', v + case when exists (select 1 from public.parrainages p where p.filleul = u and p.valide_le is not null) then 50 else 0 end);

  select sum(x.value::integer) into v from jsonb_each_text(r) x;
  return r || jsonb_build_object('total', least(coalesce(v, 0), 1000000));
end;
$$;

update public.classement set modifie_le = now() where fondateur;
do $$ declare u uuid; begin for u in select user_id from public.classement loop perform public.recalculer_xp(u); end loop; end $$;
