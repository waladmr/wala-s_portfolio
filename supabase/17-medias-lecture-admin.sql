drop policy if exists "médias : admin lit" on storage.objects;
create policy "médias : admin lit" on storage.objects for select to authenticated
  using (bucket_id = 'medias' and public.est_admin());
select 'ok' as medias_lecture_admin;
