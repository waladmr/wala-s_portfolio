-- =====================================================================
--  Yousfi Academy — Phase 1 — Schéma de la base Supabase
--  À exécuter une seule fois dans Supabase : SQL Editor → New query → coller → Run.
--
--  Rôles : « etudiant » (par défaut) et « admin » (fondateur).
--  Le rôle « createur » n'existe pas encore : il pourra être ajouté plus tard
--  avec   alter type public.role_app add value 'createur';   sans rien casser.
--
--  Sécurité : Row Level Security (RLS) activée sur TOUTES les tables.
--   - Contenus (thèmes, playlists, vidéos, fiches, notes, quiz, reels) :
--       lecture publique de ce qui est publié ; écriture réservée à l'admin.
--   - Données personnelles (profil, progression, notes perso…) :
--       chaque utilisateur ne voit et ne modifie que les siennes ; l'admin peut les lire.
--   - Un utilisateur ne peut jamais se donner lui-même le rôle admin.
-- =====================================================================

-- ---------- Rôles ----------
create type public.role_app as enum ('etudiant', 'admin');

-- ---------- Profils (un par compte, créé automatiquement à l'inscription) ----------
create table public.profils (
  id                  uuid primary key references auth.users (id) on delete cascade,
  nom                 text check (char_length(nom) <= 80),
  langue_interface    text not null default 'fr' check (langue_interface in ('fr', 'ar', 'en', 'es')),
  langue_video        text not null default 'fr' check (langue_video in ('fr', 'ar', 'en', 'es')),
  langue_sous_titres  text not null default 'aucun' check (langue_sous_titres in ('aucun', 'fr', 'ar', 'en', 'es')),
  cree_le             timestamptz not null default now(),
  modifie_le          timestamptz not null default now()
);

create table public.roles_utilisateurs (
  user_id  uuid not null references auth.users (id) on delete cascade,
  role     public.role_app not null default 'etudiant',
  primary key (user_id, role)
);

-- L'utilisateur connecté est-il admin ? (security definer : lit la table des rôles sans dépendre de ses règles RLS)
create function public.est_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.roles_utilisateurs r where r.user_id = auth.uid() and r.role = 'admin');
$$;

-- Nouveau compte → profil + rôle « etudiant »
create function public.nouvel_utilisateur() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profils (id, nom) values (new.id, left(new.raw_user_meta_data ->> 'nom', 80));
  insert into public.roles_utilisateurs (user_id, role) values (new.id, 'etudiant');
  return new;
end;
$$;
create trigger a_l_inscription after insert on auth.users
  for each row execute function public.nouvel_utilisateur();

-- Date de modification tenue à jour automatiquement
create function public.maj_modifie_le() returns trigger
language plpgsql set search_path = '' as $$
begin new.modifie_le = now(); return new; end;
$$;

-- ---------- Contenus ----------
create table public.config_site (
  cle     text primary key,
  valeur  jsonb not null
);

create table public.categories (
  id       text primary key,
  titre    text not null,
  icone    text,
  couleur  text,
  ordre    integer not null default 0
);

create table public.playlists (
  id           text primary key,
  titre        text not null,
  categorie_id text not null references public.categories (id),
  annee        smallint check (annee between 1 and 3),
  module       text,
  description  text,
  objectifs    text[] not null default '{}',
  ordre        integer not null default 0,
  publie       boolean not null default true,
  cree_le      timestamptz not null default now(),
  modifie_le   timestamptz not null default now()
);

create table public.documents (
  id           text primary key,
  titre        text not null,
  categorie_id text references public.categories (id),
  fichier      text,
  pages        integer,
  description  text,
  ordre        integer not null default 0,
  publie       boolean not null default true
);

create table public.notes (
  id           text primary key,
  titre        text not null,
  categorie_id text references public.categories (id),
  lecture      integer,
  resume       text,
  html         text,
  ordre        integer not null default 0,
  publie       boolean not null default true
);

create table public.quiz_questions (
  id           bigint generated always as identity primary key,
  note_id      text not null references public.notes (id) on delete cascade,
  ordre        integer not null default 0,
  question     text not null,
  choix        text[] not null,
  bonne        smallint not null,          -- indice de la bonne réponse (0 = la première)
  explication  text,
  check (bonne >= 0 and bonne < coalesce(array_length(choix, 1), 0))
);

-- Une vidéo (leçon) et ses versions par langue : titre, fichier ou YouTube, sous-titres
create table public.videos (
  id           text primary key,
  playlist_id  text references public.playlists (id) on delete set null,
  categorie_id text not null references public.categories (id),
  niveau       text check (niveau in ('Débutant', 'Intermédiaire', 'Avancé')),
  duree        text,
  ordre        integer not null default 0,
  note_id      text references public.notes (id) on delete set null,
  document_id  text references public.documents (id) on delete set null,
  publie       boolean not null default true,
  cree_le      timestamptz not null default now(),
  modifie_le   timestamptz not null default now()
);

create table public.videos_versions (
  video_id     text not null references public.videos (id) on delete cascade,
  langue       text not null check (langue in ('fr', 'ar', 'en', 'es')),
  titre        text not null,
  description  text,
  fichier      text,                        -- ex. videos/rdm/ch1.mp4 (vide si YouTube)
  youtube      text,                        -- identifiant YouTube (11 caractères)
  miniature    text,
  sous_titres  jsonb not null default '[]', -- [{ "langue": "en", "fichier": "…vtt" }]
  primary key (video_id, langue)
);

create table public.reels (
  id               text primary key,
  titre            text not null,
  categorie_id     text references public.categories (id),
  date_publication date,
  duree            text,
  fichier          text,
  youtube          text,
  miniature        text,
  description      text,
  ordre            integer not null default 0,
  publie           boolean not null default true
);

create index on public.playlists (categorie_id);
create index on public.videos (playlist_id, ordre);
create index on public.videos (categorie_id);
create index on public.quiz_questions (note_id, ordre);

create trigger maj before update on public.profils   for each row execute function public.maj_modifie_le();
create trigger maj before update on public.playlists for each row execute function public.maj_modifie_le();
create trigger maj before update on public.videos    for each row execute function public.maj_modifie_le();

-- ---------- Données de chaque étudiant (remplacent le stockage local du navigateur) ----------
create table public.progression_videos (
  user_id     uuid not null references auth.users (id) on delete cascade,
  video_id    text not null references public.videos (id) on delete cascade,
  terminee_le timestamptz not null default now(),
  primary key (user_id, video_id)
);

create table public.tentatives_quiz (
  id       bigint generated always as identity primary key,
  user_id  uuid not null references auth.users (id) on delete cascade,
  note_id  text not null references public.notes (id) on delete cascade,
  score    integer not null check (score >= 0),
  total    integer not null check (total > 0 and score <= total),
  cree_le  timestamptz not null default now()
);

create table public.exercices_reussis (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  generateur  text not null,               -- ex. traction, torsion, flexion
  video_id    text references public.videos (id) on delete set null,
  cree_le     timestamptz not null default now()
);

create table public.notes_personnelles (
  user_id    uuid not null references auth.users (id) on delete cascade,
  video_id   text not null references public.videos (id) on delete cascade,
  texte      text not null check (char_length(texte) <= 5000),
  modifie_le timestamptz not null default now(),
  primary key (user_id, video_id)
);

create table public.reels_aimes (
  user_id  uuid not null references auth.users (id) on delete cascade,
  reel_id  text not null references public.reels (id) on delete cascade,
  cree_le  timestamptz not null default now(),
  primary key (user_id, reel_id)
);

create index on public.tentatives_quiz (user_id, note_id);
create index on public.exercices_reussis (user_id);

-- =====================================================================
--  Sécurité : Row Level Security
-- =====================================================================
alter table public.profils            enable row level security;
alter table public.roles_utilisateurs enable row level security;
alter table public.config_site        enable row level security;
alter table public.categories         enable row level security;
alter table public.playlists          enable row level security;
alter table public.documents          enable row level security;
alter table public.notes              enable row level security;
alter table public.quiz_questions     enable row level security;
alter table public.videos             enable row level security;
alter table public.videos_versions    enable row level security;
alter table public.reels              enable row level security;
alter table public.progression_videos enable row level security;
alter table public.tentatives_quiz    enable row level security;
alter table public.exercices_reussis  enable row level security;
alter table public.notes_personnelles enable row level security;
alter table public.reels_aimes        enable row level security;

-- Profils : chacun le sien ; l'admin voit tout
create policy "profil : lire le sien"     on public.profils for select to authenticated using (id = auth.uid() or public.est_admin());
create policy "profil : modifier le sien" on public.profils for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Rôles : on voit les siens ; seul l'admin les attribue ou les retire
create policy "rôles : lire les siens" on public.roles_utilisateurs for select to authenticated using (user_id = auth.uid() or public.est_admin());
create policy "rôles : admin"          on public.roles_utilisateurs for all    to authenticated using (public.est_admin()) with check (public.est_admin());

-- Contenus : lecture publique de ce qui est publié, écriture admin
create policy "config : lecture"   on public.config_site for select to anon, authenticated using (true);
create policy "config : admin"     on public.config_site for all    to authenticated using (public.est_admin()) with check (public.est_admin());
create policy "thèmes : lecture"   on public.categories  for select to anon, authenticated using (true);
create policy "thèmes : admin"     on public.categories  for all    to authenticated using (public.est_admin()) with check (public.est_admin());
create policy "playlists : lecture" on public.playlists for select to anon, authenticated using (publie or public.est_admin());
create policy "playlists : admin"   on public.playlists for all    to authenticated using (public.est_admin()) with check (public.est_admin());
create policy "fiches : lecture"   on public.documents  for select to anon, authenticated using (publie or public.est_admin());
create policy "fiches : admin"     on public.documents  for all    to authenticated using (public.est_admin()) with check (public.est_admin());
create policy "notes : lecture"    on public.notes      for select to anon, authenticated using (publie or public.est_admin());
create policy "notes : admin"      on public.notes      for all    to authenticated using (public.est_admin()) with check (public.est_admin());
create policy "quiz : lecture"     on public.quiz_questions for select to anon, authenticated
  using (exists (select 1 from public.notes n where n.id = note_id and (n.publie or public.est_admin())));
create policy "quiz : admin"       on public.quiz_questions for all to authenticated using (public.est_admin()) with check (public.est_admin());
create policy "vidéos : lecture"   on public.videos     for select to anon, authenticated using (publie or public.est_admin());
create policy "vidéos : admin"     on public.videos     for all    to authenticated using (public.est_admin()) with check (public.est_admin());
create policy "versions : lecture" on public.videos_versions for select to anon, authenticated
  using (exists (select 1 from public.videos v where v.id = video_id and (v.publie or public.est_admin())));
create policy "versions : admin"   on public.videos_versions for all to authenticated using (public.est_admin()) with check (public.est_admin());
create policy "reels : lecture"    on public.reels      for select to anon, authenticated using (publie or public.est_admin());
create policy "reels : admin"      on public.reels      for all    to authenticated using (public.est_admin()) with check (public.est_admin());

-- Données personnelles : chacun les siennes (lecture, ajout, modification, suppression) ; l'admin peut lire
create policy "progression : les siennes" on public.progression_videos for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "progression : admin lit"   on public.progression_videos for select to authenticated using (public.est_admin());
create policy "quiz faits : les siens"    on public.tentatives_quiz    for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "quiz faits : admin lit"    on public.tentatives_quiz    for select to authenticated using (public.est_admin());
create policy "exercices : les siens"     on public.exercices_reussis  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "exercices : admin lit"     on public.exercices_reussis  for select to authenticated using (public.est_admin());
create policy "notes perso : les siennes" on public.notes_personnelles for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "reels aimés : les siens"   on public.reels_aimes        for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Droits de base (Supabase les donne déjà ; rappelés ici pour être explicites — la RLS décide ensuite ligne par ligne)
grant usage on schema public to anon, authenticated;
grant select on public.config_site, public.categories, public.playlists, public.documents, public.notes,
  public.quiz_questions, public.videos, public.videos_versions, public.reels to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on function public.est_admin() to anon, authenticated;
