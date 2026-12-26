create table if not exists public.enseignants (
  user_id     uuid primary key references public.profils (id) on delete cascade,
  statut      text not null default 'demande' check (statut in ('demande', 'actif', 'refuse', 'retire')),
  specialite  text not null check (char_length(btrim(specialite)) between 2 and 100),
  motivation  text not null check (char_length(btrim(motivation)) between 20 and 1000),
  remarque    text check (char_length(remarque) <= 500),
  demande_le  timestamptz not null default now(),
  decide_le   timestamptz
);
alter table public.enseignants enable row level security;
drop policy if exists "enseignants : lire" on public.enseignants;
create policy "enseignants : lire" on public.enseignants for select to authenticated using (user_id = (select auth.uid()) or (select public.est_admin()));
revoke all on public.enseignants from anon, authenticated;
grant select on public.enseignants to authenticated;

create or replace function public.quiz_propose_valide(p jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select case when p is null or jsonb_typeof(p) <> 'array' then false
    when jsonb_array_length(p) > 20 then false
    else not exists (
      select 1 from jsonb_array_elements(p) e
      where case when jsonb_typeof(e) <> 'object' then true
        when jsonb_typeof(e -> 'q') is distinct from 'string' or char_length(btrim(e ->> 'q')) not between 3 and 500 then true
        when jsonb_typeof(e -> 'choix') is distinct from 'array' then true
        when jsonb_array_length(e -> 'choix') not between 2 and 6 then true
        when exists (select 1 from jsonb_array_elements(e -> 'choix') c where jsonb_typeof(c) <> 'string' or char_length(btrim(c #>> '{}')) not between 1 and 300) then true
        when coalesce(e ->> 'bonne', '') !~ '^[0-5]$' then true
        when (e ->> 'bonne')::integer >= jsonb_array_length(e -> 'choix') then true
        else char_length(coalesce(e ->> 'explication', '')) > 1000 end)
  end;
$$;

create table if not exists public.propositions_lecons (
  id             uuid primary key default gen_random_uuid(),
  auteur_id      uuid not null references public.profils (id) on delete cascade,
  statut         text not null default 'attente' check (statut in ('attente', 'a_corriger', 'publiee', 'refusee')),
  titre          text not null check (char_length(btrim(titre)) between 3 and 120),
  categorie_id   text references public.categories (id) on delete set null,
  playlist_id    text references public.playlists (id) on delete set null,
  niveau         text not null check (niveau in ('Débutant', 'Intermédiaire', 'Avancé')),
  youtube        text not null check (youtube ~ '^[A-Za-z0-9_-]{11}$'),
  duree          text check (duree ~ '^([0-9]{1,2}:)?[0-9]{1,2}:[0-9]{2}$'),
  description    text not null check (char_length(btrim(description)) between 20 and 2000),
  quiz           jsonb not null default '[]' check (public.quiz_propose_valide(quiz)),
  fichier        text,
  fichier_titre  text check (char_length(btrim(fichier_titre)) between 3 and 120),
  pages          smallint check (pages between 1 and 500),
  remarque       text check (char_length(remarque) <= 1000),
  video_id       text references public.videos (id) on delete set null,
  envoyee_le     timestamptz not null default now(),
  decidee_le     timestamptz,
  constraint proposition_fichier check (fichier is null or (fichier ~ '^[0-9a-f-]{36}/[a-z0-9-]{1,60}\.pdf$' and split_part(fichier, '/', 1) = auteur_id::text and fichier_titre is not null))
);
create index if not exists propositions_auteur on public.propositions_lecons (auteur_id, envoyee_le desc);
create index if not exists propositions_statut on public.propositions_lecons (statut, envoyee_le);
alter table public.propositions_lecons enable row level security;
drop policy if exists "propositions : lire" on public.propositions_lecons;
create policy "propositions : lire" on public.propositions_lecons for select to authenticated using (auteur_id = (select auth.uid()) or (select public.est_admin()));
revoke all on public.propositions_lecons from anon, authenticated;
grant select on public.propositions_lecons to authenticated;

alter table public.videos add column if not exists enseignant_id uuid references public.profils (id) on delete set null;
create index if not exists videos_enseignant on public.videos (enseignant_id) where enseignant_id is not null;

alter table public.annonces add column if not exists destinataire uuid references public.profils (id) on delete cascade;
create index if not exists annonces_destinataire on public.annonces (destinataire) where destinataire is not null;
alter table public.annonces drop constraint if exists annonces_genre_check;
alter table public.annonces add constraint annonces_genre_check check (genre in ('annonce', 'nouveaute', 'bilan', 'perso'));
alter table public.annonces drop constraint if exists annonces_perso_check;
alter table public.annonces add constraint annonces_perso_check check ((genre = 'perso') = (destinataire is not null));
drop policy if exists "annonces : lecture" on public.annonces;
create policy "annonces : lecture" on public.annonces for select to authenticated
  using (genre not in ('bilan', 'perso') or (genre = 'perso' and destinataire = (select auth.uid())) or (genre = 'bilan' and (select public.est_admin())));

create or replace function public.annonces_prevenir() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.prevenir_appareils(case when new.genre = 'perso' then array[new.destinataire] when new.genre = 'bilan' then array(select r.user_id from public.roles_utilisateurs r where r.role = 'admin') end, 'annonce', '{}');
  return null;
end;
$$;

create or replace function public.notifications_appareil(cle uuid) returns json
language sql stable security definer set search_path = '' as $$
  with moi as (select n.user_id from public.notif_appareils n where n.cle = notifications_appareil.cle),
       c as (select c.* from public.classement c join moi on moi.user_id = c.user_id),
       jours as (select x::date as j from public.donnees_etudiant d join moi on moi.user_id = d.user_id,
                   jsonb_array_elements_text(case when jsonb_typeof(d.valeur::jsonb) = 'array' then d.valeur::jsonb else '[]'::jsonb end) x
                 where d.cle = 'ya-days' and x ~ '^\d{4}-\d{2}-\d{2}$')
  select case when not exists (select 1 from moi) then null else json_build_object(
    'rang', (select count(*) + 1 from public.classement c2, c where c2.visible and c2.xp > c.xp),
    'total', (select count(*) from public.classement where visible),
    'au_dessus', (select c2.nom from public.classement c2, c where c2.visible and c2.xp > c.xp order by c2.xp asc limit 1),
    'derriere', (select c2.nom from public.classement c2, c where c2.visible and c2.xp <= c.xp and c2.user_id <> c.user_id order by c2.xp desc limit 1),
    'aujourdhui', public.aujourdhui_tunis(),
    'etudie_aujourdhui', exists (select 1 from jours where j = public.aujourdhui_tunis()),
    'serie', (with recursive s(d, n) as (
                select case when exists (select 1 from jours where j = public.aujourdhui_tunis()) then public.aujourdhui_tunis() else public.aujourdhui_tunis() - 1 end, 0
                union all select s.d - 1, s.n + 1 from s where s.n < 400 and exists (select 1 from jours where j = s.d))
              select max(n) from s),
    'annonces', (select coalesce(json_agg(json_build_object('id', a.id, 'titre', a.titre, 'texte', a.texte, 'lien', a.lien) order by a.id desc), '[]')
                 from (select * from public.annonces b
                       where b.genre not in ('bilan', 'perso') or (b.genre = 'perso' and exists (select 1 from moi where moi.user_id = b.destinataire))
                          or (b.genre = 'bilan' and exists (select 1 from public.roles_utilisateurs ro join moi on moi.user_id = ro.user_id where ro.role = 'admin'))
                       order by b.id desc limit 5) a),
    'videos', '[]'::json
  ) end;
$$;

create or replace function public.est_enseignant() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.enseignants e join public.profils p on p.id = e.user_id
                 where e.user_id = auth.uid() and e.statut = 'actif' and p.desactive_le is null);
$$;

create or replace function public.depot_proposition_autorise(p_nom text) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.est_enseignant()
     and p_nom ~ '^[0-9a-f-]{36}/[a-z0-9-]{1,60}\.pdf$' and split_part(p_nom, '/', 1) = auth.uid()::text
     and (select count(*) from storage.objects o where o.bucket_id = 'propositions' and o.name like auth.uid()::text || '/%') < 10
     and (select count(*) from storage.objects o where o.bucket_id = 'propositions') < 200;
$$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('propositions', 'propositions', false, 10485760, array['application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "propositions : déposer" on storage.objects;
drop policy if exists "propositions : lire" on storage.objects;
drop policy if exists "propositions : supprimer" on storage.objects;
create policy "propositions : déposer" on storage.objects for insert to authenticated
  with check (bucket_id = 'propositions' and public.depot_proposition_autorise(name));
create policy "propositions : lire" on storage.objects for select to authenticated
  using (bucket_id = 'propositions' and (split_part(name, '/', 1) = (select auth.uid())::text or (select public.est_admin())));
create policy "propositions : supprimer" on storage.objects for delete to authenticated
  using (bucket_id = 'propositions' and (split_part(name, '/', 1) = (select auth.uid())::text or (select public.est_admin())));

create or replace function public.annoncer_perso(p_user uuid, p_titre text, p_texte text, p_lien text) returns void
language sql security definer set search_path = '' as $$
  insert into public.annonces (titre, texte, lien, genre, destinataire) values (left(p_titre, 120), nullif(left(p_texte, 1000), ''), p_lien, 'perso', p_user);
$$;

create or replace function public.annoncer_fondateur(p_titre text, p_texte text) returns void
language sql security definer set search_path = '' as $$
  insert into public.annonces (titre, texte, lien, genre)
  values (left(p_titre, 120), left(p_texte, 1000), 'https://waladmr.github.io/wala-s_portfolio/admin.html#enseignants', 'bilan');
$$;

create or replace function public.demander_enseignant(p_specialite text, p_motivation text) returns void
language plpgsql security definer set search_path = '' as $$
declare moi uuid := auth.uid(); e public.enseignants; mon_nom text;
begin
  select p.nom into mon_nom from public.profils p where p.id = moi and p.desactive_le is null;
  if not found then raise exception 'non autorisé' using errcode = '42501'; end if;
  select * into e from public.enseignants where user_id = moi for update;
  if found and (e.statut <> 'refuse' or e.decide_le > now() - interval '7 days') then
    raise exception 'demande déjà enregistrée' using errcode = 'YA101';
  end if;
  insert into public.enseignants (user_id, specialite, motivation) values (moi, btrim(p_specialite), btrim(p_motivation))
  on conflict (user_id) do update set statut = 'demande', specialite = excluded.specialite, motivation = excluded.motivation, remarque = null, demande_le = now(), decide_le = null;
  perform public.annoncer_fondateur('Nouvelle demande de compte enseignant', coalesce(mon_nom, 'Étudiant') || ' · ' || btrim(p_specialite));
end;
$$;

create or replace function public.proposition_enregistrer(p_id uuid, p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare moi uuid := auth.uid(); avant public.propositions_lecons; pl public.playlists; nouveau uuid; mon_nom text; yt text := p ->> 'youtube';
begin
  if not public.est_enseignant() then raise exception 'réservé aux enseignants' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('proposition' || moi::text, 0));
  if coalesce(p -> 'droits', 'false'::jsonb) <> 'true'::jsonb then raise exception 'droits non confirmés' using errcode = 'YA102'; end if;
  if exists (select 1 from public.videos_versions v where v.youtube = yt)
     or exists (select 1 from public.propositions_lecons x where x.youtube = yt and x.statut in ('attente', 'a_corriger') and x.id is distinct from p_id) then
    raise exception 'vidéo déjà présente' using errcode = 'YA103';
  end if;
  if nullif(p ->> 'playlist', '') is not null then
    select * into pl from public.playlists where id = p ->> 'playlist' and publie;
    if not found then raise exception 'formation inconnue' using errcode = 'YA104'; end if;
  elsif not exists (select 1 from public.categories c where c.id = p ->> 'categorie') then
    raise exception 'thème inconnu' using errcode = 'YA104';
  end if;
  if nullif(p ->> 'fichier', '') is not null and not exists (select 1 from storage.objects o where o.bucket_id = 'propositions' and o.name = p ->> 'fichier' and split_part(o.name, '/', 1) = moi::text) then
    raise exception 'fichier absent' using errcode = 'YA105';
  end if;
  if p_id is not null then
    select * into avant from public.propositions_lecons where id = p_id and auteur_id = moi for update;
    if not found or avant.statut not in ('attente', 'a_corriger') then raise exception 'non modifiable' using errcode = '42501'; end if;
    update public.propositions_lecons set statut = 'attente', titre = btrim(p ->> 'titre'), categorie_id = coalesce(pl.categorie_id, p ->> 'categorie'), playlist_id = pl.id,
      niveau = p ->> 'niveau', youtube = yt, duree = nullif(p ->> 'duree', ''), description = btrim(p ->> 'description'), quiz = coalesce(p -> 'quiz', '[]'),
      fichier = nullif(p ->> 'fichier', ''), fichier_titre = case when nullif(p ->> 'fichier', '') is not null then btrim(p ->> 'fichier_titre') end,
      pages = case when nullif(p ->> 'fichier', '') is not null and p ->> 'pages' ~ '^[0-9]{1,3}$' then (p ->> 'pages')::smallint end, envoyee_le = now()
    where id = p_id;
    nouveau := p_id;
  else
    if (select count(*) from public.propositions_lecons x where x.auteur_id = moi and x.statut in ('attente', 'a_corriger')) >= 10
       or (select count(*) from public.propositions_lecons x where x.auteur_id = moi and x.envoyee_le > now() - interval '1 day') >= 10 then
      raise exception 'trop de propositions' using errcode = 'YA106';
    end if;
    insert into public.propositions_lecons (auteur_id, titre, categorie_id, playlist_id, niveau, youtube, duree, description, quiz, fichier, fichier_titre, pages)
    values (moi, btrim(p ->> 'titre'), coalesce(pl.categorie_id, p ->> 'categorie'), pl.id, p ->> 'niveau', yt, nullif(p ->> 'duree', ''), btrim(p ->> 'description'), coalesce(p -> 'quiz', '[]'),
      nullif(p ->> 'fichier', ''), case when nullif(p ->> 'fichier', '') is not null then btrim(p ->> 'fichier_titre') end,
      case when nullif(p ->> 'fichier', '') is not null and p ->> 'pages' ~ '^[0-9]{1,3}$' then (p ->> 'pages')::smallint end)
    returning id into nouveau;
  end if;
  if avant.id is null or avant.statut = 'a_corriger' then
    select nom into mon_nom from public.profils where id = moi;
    perform public.annoncer_fondateur(case when avant.id is null then 'Nouvelle leçon à valider' else 'Leçon corrigée à valider' end, coalesce(mon_nom, 'Enseignant') || ' · ' || btrim(p ->> 'titre'));
  end if;
  return nouveau;
end;
$$;

create or replace function public.proposition_retirer(p_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare f text;
begin
  delete from public.propositions_lecons where id = p_id and auteur_id = auth.uid() and statut <> 'publiee' returning coalesce(fichier, '') into f;
  if not found then raise exception 'non modifiable' using errcode = '42501'; end if;
  return nullif(f, '');
end;
$$;

create or replace function public.admin_enseignant_decider(p_user uuid, p_statut text, p_remarque text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not coalesce(public.est_admin(), false) then raise exception 'réservé au fondateur' using errcode = '42501'; end if;
  if p_statut is null or p_statut not in ('actif', 'refuse', 'retire') then raise exception 'statut inconnu' using errcode = 'YA104'; end if;
  update public.enseignants set statut = p_statut, remarque = nullif(btrim(p_remarque), ''), decide_le = now() where user_id = p_user and statut <> p_statut;
  if not found then raise exception 'rien à changer' using errcode = 'YA107'; end if;
  perform public.annoncer_perso(p_user, case p_statut when 'actif' then 'Votre compte enseignant est accepté' when 'refuse' then 'Votre demande de compte enseignant n’a pas été retenue' else 'Votre accès enseignant est arrêté' end, p_remarque, '#enseigner');
end;
$$;

create or replace function public.admin_proposition_renvoyer(p_id uuid, p_statut text, p_remarque text) returns void
language plpgsql security definer set search_path = '' as $$
declare x public.propositions_lecons;
begin
  if not coalesce(public.est_admin(), false) then raise exception 'réservé au fondateur' using errcode = '42501'; end if;
  if p_statut is null or p_statut not in ('a_corriger', 'refusee') then raise exception 'statut inconnu' using errcode = 'YA104'; end if;
  if char_length(btrim(coalesce(p_remarque, ''))) < 3 then raise exception 'remarque obligatoire' using errcode = 'YA108'; end if;
  update public.propositions_lecons set statut = p_statut, remarque = btrim(p_remarque), decidee_le = now(), fichier = case when p_statut = 'refusee' then null else fichier end
  where id = p_id and statut in ('attente', 'a_corriger') returning * into x;
  if not found then raise exception 'rien à changer' using errcode = 'YA107'; end if;
  perform public.annoncer_perso(x.auteur_id, case p_statut when 'refusee' then 'Leçon refusée : ' else 'Leçon à corriger : ' end || x.titre, x.remarque, '#enseigner');
end;
$$;

create or replace function public.admin_proposition_publier(p_id uuid, p_playlist text, p_fichier text default null) returns text
language plpgsql security definer set search_path = '' as $$
declare x public.propositions_lecons; pl public.playlists; vid text; docid text; cat text;
begin
  if not coalesce(public.est_admin(), false) then raise exception 'réservé au fondateur' using errcode = '42501'; end if;
  select * into x from public.propositions_lecons where id = p_id for update;
  if not found or x.statut not in ('attente', 'a_corriger') then raise exception 'rien à changer' using errcode = 'YA107'; end if;
  if nullif(p_playlist, '') is not null then
    select * into pl from public.playlists where id = p_playlist;
    if not found then raise exception 'formation inconnue' using errcode = 'YA104'; end if;
  end if;
  cat := coalesce(pl.categorie_id, x.categorie_id);
  if cat is null then raise exception 'thème inconnu' using errcode = 'YA104'; end if;
  vid := 'yt-' || x.youtube;
  if exists (select 1 from public.videos v where v.id = vid) or exists (select 1 from public.videos_versions v where v.youtube = x.youtube) then
    raise exception 'vidéo déjà présente' using errcode = 'YA103';
  end if;
  if x.fichier is not null and coalesce(p_fichier, '') !~ '^supabase://fiches/[A-Za-z0-9._-]+\.pdf$' then raise exception 'fichier absent' using errcode = 'YA105'; end if;
  if x.fichier is not null then
    docid := 'ens-' || x.id::text;
    insert into public.documents (id, titre, categorie_id, fichier, pages, ordre, publie)
    values (docid, x.fichier_titre, cat, p_fichier, x.pages, (select coalesce(max(d.ordre), 0) + 1 from public.documents d), true);
  end if;
  insert into public.videos (id, playlist_id, categorie_id, niveau, duree, ordre, document_id, publie, enseignant_id)
  values (vid, pl.id, cat, x.niveau, x.duree, (select coalesce(max(v.ordre), 0) + 1 from public.videos v where v.playlist_id is not distinct from pl.id), docid, true, x.auteur_id);
  insert into public.videos_versions (video_id, langue, titre, description, youtube) values (vid, 'fr', x.titre, x.description, x.youtube);
  insert into public.video_questions (video_id, ordre, question, choix, bonne, explication)
  select vid, (q.n - 1)::integer, btrim(q.e ->> 'q'), array(select btrim(c.v) from jsonb_array_elements_text(q.e -> 'choix') with ordinality c(v, i) order by c.i), (q.e ->> 'bonne')::smallint, nullif(btrim(q.e ->> 'explication'), '')
  from jsonb_array_elements(x.quiz) with ordinality q(e, n);
  update public.propositions_lecons set statut = 'publiee', video_id = vid, playlist_id = pl.id, categorie_id = cat, remarque = null, fichier = null, decidee_le = now() where id = p_id;
  perform public.annoncer_perso(x.auteur_id, 'Votre leçon est en ligne : ' || x.titre, null, '#video-' || vid);
  return vid;
end;
$$;

create or replace function public.enseignants_publics() returns table (id uuid, nom text, photo text, specialite text, lecons integer)
language sql stable security definer set search_path = '' as $$
  select p.id, p.nom, p.photo, e.specialite, (select count(*)::integer from public.videos v where v.enseignant_id = p.id and v.publie)
  from public.enseignants e join public.profils p on p.id = e.user_id
  where p.desactive_le is null and auth.uid() is not null
    and (e.statut = 'actif' or exists (select 1 from public.videos v where v.enseignant_id = p.id and v.publie))
  order by 5 desc, e.demande_le;
$$;

revoke all on function public.annonces_prevenir(), public.annoncer_perso(uuid, text, text, text), public.annoncer_fondateur(text, text) from public, anon, authenticated;
revoke all on function public.est_enseignant(), public.depot_proposition_autorise(text), public.demander_enseignant(text, text), public.proposition_enregistrer(uuid, jsonb),
  public.proposition_retirer(uuid), public.admin_enseignant_decider(uuid, text, text), public.admin_proposition_renvoyer(uuid, text, text),
  public.admin_proposition_publier(uuid, text, text), public.enseignants_publics() from public, anon;
grant execute on function public.est_enseignant(), public.depot_proposition_autorise(text), public.demander_enseignant(text, text), public.proposition_enregistrer(uuid, jsonb),
  public.proposition_retirer(uuid), public.admin_enseignant_decider(uuid, text, text), public.admin_proposition_renvoyer(uuid, text, text),
  public.admin_proposition_publier(uuid, text, text), public.enseignants_publics() to authenticated;

create table if not exists public.demandes_professeurs (
  id           uuid primary key default gen_random_uuid(),
  email        text not null unique check (email = lower(btrim(email)) and char_length(email) <= 200 and email ~ '^[^[:space:]@<>"]+@[^[:space:]@<>"]+[.][^[:space:]@<>"]+$'),
  nom          text not null check (char_length(btrim(nom)) between 3 and 80),
  specialite   text not null check (char_length(btrim(specialite)) between 2 and 100),
  motivation   text not null check (char_length(btrim(motivation)) between 20 and 1000),
  statut       text not null default 'demande' check (statut in ('demande', 'acceptee', 'inscrite', 'refusee')),
  user_id      uuid references public.profils (id) on delete cascade,
  demandee_le  timestamptz not null default now(),
  decidee_le   timestamptz,
  mail_le      timestamptz
);
create index if not exists demandes_professeurs_statut on public.demandes_professeurs (statut, demandee_le desc);
create index if not exists demandes_professeurs_membre on public.demandes_professeurs (user_id) where user_id is not null;
alter table public.demandes_professeurs enable row level security;
drop policy if exists "demandes professeurs : lire" on public.demandes_professeurs;
create policy "demandes professeurs : lire" on public.demandes_professeurs for select to authenticated using ((select public.est_admin()));
revoke all on public.demandes_professeurs from anon, authenticated;
grant select on public.demandes_professeurs to authenticated;

create or replace function public.demander_professeur(p_email text, p_nom text, p_specialite text, p_motivation text) returns void
language plpgsql security definer set search_path = '' as $$
declare adresse text := lower(btrim(p_email)); d public.demandes_professeurs;
begin
  perform pg_advisory_xact_lock(hashtextextended('demander_professeur', 0));
  select * into d from public.demandes_professeurs where email = adresse;
  if found and (d.statut <> 'refusee' or d.decidee_le > now() - interval '7 days') then return; end if;
  if (select count(*) from public.demandes_professeurs x where x.demandee_le > now() - interval '1 day') >= 30 then
    raise exception 'trop de demandes' using errcode = 'YA106';
  end if;
  insert into public.demandes_professeurs (email, nom, specialite, motivation) values (adresse, btrim(p_nom), btrim(p_specialite), btrim(p_motivation))
  on conflict (email) do update set nom = excluded.nom, specialite = excluded.specialite, motivation = excluded.motivation, statut = 'demande', demandee_le = now(), decidee_le = null, mail_le = null;
  perform public.annoncer_fondateur('Nouvelle demande de compte professeur', btrim(p_nom) || ' · ' || btrim(p_specialite));
end;
$$;

create or replace function public.professeur_activer(p_user uuid, p_email text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare d public.demandes_professeurs;
begin
  select * into d from public.demandes_professeurs where email = lower(btrim(p_email)) and statut = 'acceptee' for update;
  if not found then return false; end if;
  insert into public.enseignants (user_id, statut, specialite, motivation, demande_le, decide_le) values (p_user, 'actif', d.specialite, d.motivation, d.demandee_le, now())
  on conflict (user_id) do update set statut = 'actif', remarque = null, decide_le = now();
  update public.demandes_professeurs set statut = 'inscrite', user_id = p_user where id = d.id;
  perform public.annoncer_perso(p_user, 'Votre compte enseignant est accepté', null, '#enseigner');
  return true;
end;
$$;

create or replace function public.professeur_adresse_confirmee() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.email is not null and new.email_confirmed_at is not null then
    begin
      perform public.professeur_activer(new.id, new.email);
    exception when others then raise warning 'professeur : %', sqlerrm;
    end;
  end if;
  return null;
end;
$$;
drop trigger if exists b_professeur_confirme on auth.users;
create trigger b_professeur_confirme after insert or update of email_confirmed_at on auth.users
  for each row execute function public.professeur_adresse_confirmee();

create or replace function public.admin_professeur_decider(p_id uuid, p_accepter boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
declare d public.demandes_professeurs; membre uuid;
begin
  if not coalesce(public.est_admin(), false) then raise exception 'réservé au fondateur' using errcode = '42501'; end if;
  update public.demandes_professeurs set statut = case when p_accepter then 'acceptee' else 'refusee' end, decidee_le = now(), mail_le = null
  where id = p_id and p_accepter is not null and statut in ('demande', case when p_accepter then 'refusee' else 'acceptee' end) returning * into d;
  if not found then raise exception 'rien à changer' using errcode = 'YA107'; end if;
  if not p_accepter then return false; end if;
  select u.id into membre from auth.users u where lower(u.email) = d.email and u.email_confirmed_at is not null limit 1;
  return membre is not null and public.professeur_activer(membre, d.email);
end;
$$;

create or replace function public.admin_professeur_mail(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not coalesce(public.est_admin(), false) then raise exception 'réservé au fondateur' using errcode = '42501'; end if;
  update public.demandes_professeurs set mail_le = now() where id = p_id and statut in ('acceptee', 'inscrite');
end;
$$;

revoke all on function public.professeur_activer(uuid, text), public.professeur_adresse_confirmee() from public, anon, authenticated;
revoke all on function public.demander_professeur(text, text, text, text), public.admin_professeur_decider(uuid, boolean), public.admin_professeur_mail(uuid) from public, anon;
grant execute on function public.demander_professeur(text, text, text, text) to anon, authenticated;
grant execute on function public.admin_professeur_decider(uuid, boolean), public.admin_professeur_mail(uuid) to authenticated;

select 'ok' as enseignants;
