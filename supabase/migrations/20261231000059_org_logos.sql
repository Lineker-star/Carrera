-- 0059: organisation logos. Public bucket, written only by the organisation's owners and admins.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('org-assets', 'org-assets', true, 512000, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy org_assets_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'org-assets' and public.has_org_role(public.storage_org_id(name), '{owner,admin}'));
create policy org_assets_delete on storage.objects for delete to authenticated
  using (bucket_id = 'org-assets' and public.has_org_role(public.storage_org_id(name), '{owner,admin}'));
-- removing a file needs to find it first; the bucket is public anyway
create policy org_assets_select on storage.objects for select to authenticated
  using (bucket_id = 'org-assets' and public.has_org_role(public.storage_org_id(name), '{owner,admin}'));

-- A logo must live in the organisation's own folder.
alter table public.organizations add constraint organizations_logo_path_own
  check (logo_path is null or logo_path like id::text || '/%');
