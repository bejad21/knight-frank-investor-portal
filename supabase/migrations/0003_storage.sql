-- Storage buckets. Sample photos ship with the app (public/photos); storage holds admin uploads only.
-- photos: public bucket, because uploaded images are non-confidential and are loaded straight from the public URL.
-- ims: private. Memoranda are served only by a short-lived signed URL created on the server.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('photos', 'photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('ims', 'ims', false, 10485760, array['application/pdf'])
on conflict (id) do nothing;

create policy photos_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (select app.is_admin()));
create policy photos_admin_update on storage.objects for update to authenticated
  using (bucket_id = 'photos' and (select app.is_admin()))
  with check (bucket_id = 'photos' and (select app.is_admin()));
create policy photos_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (select app.is_admin()));
-- Upsert needs select as well as insert and update.
create policy photos_admin_select on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (select app.is_admin()));

create policy ims_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'ims' and (select app.is_admin()));
create policy ims_admin_update on storage.objects for update to authenticated
  using (bucket_id = 'ims' and (select app.is_admin()))
  with check (bucket_id = 'ims' and (select app.is_admin()));
create policy ims_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'ims' and (select app.is_admin()));
create policy ims_admin_select on storage.objects for select to authenticated
  using (bucket_id = 'ims' and (select app.is_admin()));
