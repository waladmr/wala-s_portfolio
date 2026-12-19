-- =====================================================================
--  Stockage « medias » : l'admin peut lire la liste de ses fichiers (à exécuter après 16)
--  Nécessaire pour remplacer un fichier existant (dépôt « upsert » des modèles 3D et des images).
--  Les fichiers restent visibles par tous à leur adresse publique, comme avant.
-- =====================================================================
drop policy if exists "médias : admin lit" on storage.objects;
create policy "médias : admin lit" on storage.objects for select to authenticated
  using (bucket_id = 'medias' and public.est_admin());
select 'ok' as medias_lecture_admin;
