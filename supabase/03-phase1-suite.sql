-- =====================================================================
--  Yousfi Academy — Phase 1 (suite) — à exécuter une fois, après 01 et 02.
--  1. Questions des étudiants sous les vidéos (remplace les commentaires locaux)
--  2. Contenus réservés aux comptes connectés (plus de lecture sans compte)
--  3. Stockage : fiches PDF privées (comptes connectés) et médias publics (images)
-- =====================================================================

-- ---------- 1. Questions sous les vidéos ----------
create table public.questions (
  id          bigint generated always as identity primary key,
  video_id    text not null references public.videos (id) on delete cascade,
  user_id     uuid not null references auth.users (id) on delete cascade,
  auteur      text,                                            -- prénom, recopié du profil (non falsifiable)
  texte       text not null check (char_length(texte) between 1 and 1000),
  reponse     text check (char_length(reponse) <= 2000),       -- réponse du fondateur
  repondu_le  timestamptz,
  cree_le     timestamptz not null default now()
);
create index on public.questions (video_id, cree_le);

create function public.question_auteur() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.user_id = auth.uid();
    new.auteur  = coalesce((select nom from public.profils where id = auth.uid()), 'Étudiant');
    new.reponse = null; new.repondu_le = null; new.cree_le = now();
  else
    -- seule la réponse peut changer (et seulement par l'admin, voir règles)
    new.video_id = old.video_id; new.user_id = old.user_id; new.auteur = old.auteur; new.texte = old.texte; new.cree_le = old.cree_le;
    new.repondu_le = case when new.reponse is distinct from old.reponse then now() else old.repondu_le end;
  end if;
  return new;
end;
$$;
create trigger auteur before insert or update on public.questions for each row execute function public.question_auteur();

alter table public.questions enable row level security;
create policy "questions : lecture"          on public.questions for select to authenticated using (true);
create policy "questions : poser"            on public.questions for insert to authenticated with check (user_id = auth.uid());
create policy "questions : supprimer la sienne" on public.questions for delete to authenticated using (user_id = auth.uid() or public.est_admin());
create policy "questions : répondre (admin)" on public.questions for update to authenticated using (public.est_admin()) with check (public.est_admin());
grant select, insert, update, delete on public.questions to authenticated;

-- ---------- 2. Contenus réservés aux comptes connectés ----------
alter policy "config : lecture"    on public.config_site     to authenticated;
alter policy "thèmes : lecture"    on public.categories      to authenticated;
alter policy "playlists : lecture" on public.playlists       to authenticated;
alter policy "fiches : lecture"    on public.documents       to authenticated;
alter policy "notes : lecture"     on public.notes           to authenticated;
alter policy "quiz : lecture"      on public.quiz_questions  to authenticated;
alter policy "vidéos : lecture"    on public.videos          to authenticated;
alter policy "versions : lecture"  on public.videos_versions to authenticated;
alter policy "reels : lecture"     on public.reels           to authenticated;
revoke select on public.config_site, public.categories, public.playlists, public.documents, public.notes,
  public.quiz_questions, public.videos, public.videos_versions, public.reels from anon;

-- ---------- 3. Stockage ----------
-- « fiches » : privé, lisible seulement par un compte connecté (liens temporaires) ; écriture admin.
-- « medias » : public (miniatures, images) ; écriture admin.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fiches', 'fiches', false, 20971520, array['application/pdf']),
       ('medias', 'medias', true, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml'])
on conflict (id) do nothing;

create policy "fiches : lecture comptes" on storage.objects for select to authenticated using (bucket_id = 'fiches');
create policy "fiches et médias : admin ajoute"   on storage.objects for insert to authenticated with check (bucket_id in ('fiches', 'medias') and public.est_admin());
create policy "fiches et médias : admin modifie"  on storage.objects for update to authenticated using (bucket_id in ('fiches', 'medias') and public.est_admin());
create policy "fiches et médias : admin supprime" on storage.objects for delete to authenticated using (bucket_id in ('fiches', 'medias') and public.est_admin());
