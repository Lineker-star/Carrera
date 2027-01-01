-- pgTAP: cleanup of files nothing refers to (0062)
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

insert into auth.users (id, aud, role, email) values
  ('b8000000-0000-0000-0000-00000000000a', 'authenticated', 'authenticated', 'upa@t.local');
insert into storage.objects (bucket_id, name, created_at)
select b, 'b8000000-0000-0000-0000-00000000000a/' || n, now() - a from (values
  ('documents', 'kept.pdf', interval '3 days'), ('documents', 'left.pdf', interval '3 days'),
  ('documents', 'fresh.pdf', interval '1 hour'),
  ('documents', 'tmp/old.pdf', interval '2 hours'), ('documents', 'tmp/now.pdf', interval '1 minute'),
  ('avatars', 'kept.webp', interval '3 days'), ('avatars', 'left.webp', interval '3 days'),
  ('portfolio-media', 'kept.png', interval '3 days'), ('portfolio-media', 'left.png', interval '3 days')) v(b, n, a);
insert into public.documents (user_id, kind, storage_path, original_name, mime_type, size_bytes) values
  ('b8000000-0000-0000-0000-00000000000a', 'cv', 'b8000000-0000-0000-0000-00000000000a/kept.pdf', 'kept.pdf', 'application/pdf', 10);
update public.profiles set avatar_path = 'b8000000-0000-0000-0000-00000000000a/kept.webp' where id = 'b8000000-0000-0000-0000-00000000000a';
insert into public.portfolio_items (user_id, title, media_paths) values
  ('b8000000-0000-0000-0000-00000000000a', 'Work', array['b8000000-0000-0000-0000-00000000000a/kept.png']);

create function pg_temp.unused(b text) returns text[] language sql as $$
  select coalesce(array_agg(split_part(n, '/', 2) || coalesce('/' || nullif(split_part(n, '/', 3), ''), '') order by n), '{}')
    from public.unused_uploads(b, 500) n where n like 'b8000000%' $$;
select is(pg_temp.unused('documents'), array['left.pdf', 'tmp/old.pdf'], 'unsaved CVs after a day, analysed CVs after an hour');
select is(pg_temp.unused('avatars'), array['left.webp'], 'replaced profile photos');
select is(pg_temp.unused('portfolio-media'), array['left.png'], 'unused portfolio files');
select is(pg_temp.unused('submissions') || pg_temp.unused('course-media') || pg_temp.unused('verification-docs') || pg_temp.unused('org-assets'),
  '{}'::text[], 'the other buckets answer too');
select is((select count(*)::int from public.unused_uploads('documents', 1)), 1, 'the limit is respected');
select throws_ok($$select public.unused_uploads('message-files')$$, 'P0001', null, 'buckets with their own rule are refused');

delete from auth.users where id = 'b8000000-0000-0000-0000-00000000000a';
select is(pg_temp.unused('documents'), array['kept.pdf', 'left.pdf', 'tmp/old.pdf'], 'a purged account leaves no CV behind');
select is(pg_temp.unused('avatars'), array['kept.webp', 'left.webp'], 'nor a profile photo');

set local role authenticated;
select throws_ok($$select public.unused_uploads('documents')$$, '42501', null, 'members cannot list files');

select * from finish();
rollback;
