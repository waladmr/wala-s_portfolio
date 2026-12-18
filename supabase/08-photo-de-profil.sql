-- =====================================================================
--  Yousfi Academy — photo de profil (à exécuter une fois, après 07)
--  - stockage public « avatars » : chaque compte n'écrit que dans son propre dossier (<id du compte>/…)
--  - profils.photo : chemin de la photo dans ce stockage (jamais une adresse extérieure)
--  - questions.photo : recopiée du profil à l'envoi, pour afficher la photo à côté de la question
--  Ne supprime aucune donnée existante.
-- =====================================================================

-- ---------- Stockage des photos (2 Mo au plus, images uniquement) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "avatars : ajouter la sienne"   on storage.objects;
drop policy if exists "avatars : modifier la sienne"  on storage.objects;
drop policy if exists "avatars : supprimer la sienne" on storage.objects;
drop policy if exists "avatars : lire"                on storage.objects;
create policy "avatars : ajouter la sienne"   on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and name like (select auth.uid())::text || '/%');
create policy "avatars : modifier la sienne"  on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and name like (select auth.uid())::text || '/%')
  with check (bucket_id = 'avatars' and name like (select auth.uid())::text || '/%');
create policy "avatars : supprimer la sienne" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and name like (select auth.uid())::text || '/%');
create policy "avatars : lire"                on storage.objects for select to authenticated
  using (bucket_id = 'avatars');

-- ---------- Profil : chemin de la photo, toujours dans le dossier du compte ----------
alter table public.profils add column if not exists photo text;
alter table public.profils drop constraint if exists profils_photo_dossier;
alter table public.profils add constraint profils_photo_dossier
  check (photo is null or (photo like id::text || '/%' and char_length(photo) <= 120 and photo !~ '\.\.'));

-- ---------- Questions : photo de l'auteur (recopiée, non falsifiable) ----------
alter table public.questions add column if not exists photo text;
create or replace function public.question_auteur() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.user_id = auth.uid();
    select coalesce(p.nom, 'Étudiant'), p.photo into new.auteur, new.photo from public.profils p where p.id = auth.uid();
    new.auteur  = coalesce(new.auteur, 'Étudiant');
    new.reponse = null; new.repondu_le = null; new.cree_le = now();
  else
    -- seule la réponse peut changer (et seulement par l'admin, voir règles)
    new.video_id = old.video_id; new.user_id = old.user_id; new.auteur = old.auteur; new.texte = old.texte; new.cree_le = old.cree_le;
    if pg_trigger_depth() <= 1 then new.photo = old.photo; end if;   -- seule la mise à jour automatique (changement de photo du profil) la modifie
    new.repondu_le = case when new.reponse is distinct from old.reponse then now() else old.repondu_le end;
  end if;
  return new;
end;
$$;

-- quand un étudiant change de photo, ses questions affichent la nouvelle
create or replace function public.photo_questions() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.photo is distinct from old.photo then
    update public.questions set photo = new.photo where user_id = new.id;
  end if;
  return new;
end;
$$;
drop trigger if exists photo_questions on public.profils;
create trigger photo_questions after update of photo on public.profils for each row execute function public.photo_questions();

select 'ok' as photo_de_profil;
