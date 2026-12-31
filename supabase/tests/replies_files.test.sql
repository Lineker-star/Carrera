-- pgTAP: replies, mentions, comment notices and files in messages (0061)
begin;
create extension if not exists pgtap with schema extensions;
select plan(34);

insert into auth.users (id, aud, role, email) values
  ('b7000000-0000-0000-0000-00000000000a', 'authenticated', 'authenticated', 'repa@t.local'),
  ('b7000000-0000-0000-0000-00000000000b', 'authenticated', 'authenticated', 'repb@t.local'),
  ('b7000000-0000-0000-0000-00000000000c', 'authenticated', 'authenticated', 'repc@t.local'),
  ('b7000000-0000-0000-0000-00000000000d', 'authenticated', 'authenticated', 'repd@t.local');
update public.profiles set full_name = 'Rep A', handle = 'rep-a-t', visibility = '{"profile":"public"}' where id = 'b7000000-0000-0000-0000-00000000000a';
update public.profiles set full_name = 'Rep B', handle = 'rep-b-t', visibility = '{"profile":"public"}' where id = 'b7000000-0000-0000-0000-00000000000b';
update public.profiles set full_name = 'Rep C', handle = 'rep-c-t', visibility = '{"profile":"public"}' where id = 'b7000000-0000-0000-0000-00000000000c';
update public.profiles set full_name = 'Rep D', handle = 'rep-d-t', visibility = '{"profile":"private"}' where id = 'b7000000-0000-0000-0000-00000000000d';
insert into public.connections (requester_id, addressee_id, status) values
  ('b7000000-0000-0000-0000-00000000000a', 'b7000000-0000-0000-0000-00000000000b', 'accepted');

-- parsing
select is((select array_agg(h order by h) from unnest(public.mentioned_handles('Hi @Rep-A-T, (@rep-b-t) and @rep-a-t!')) h),
  array['rep-a-t','rep-b-t'], 'handles are found once each, any case');
select is(public.mentioned_handles('write to me@example.com or https://x.cm/@someone'), '{}'::text[], 'emails and links are not mentions');

create function pg_temp.notices(u text, k text) returns int language sql security definer as $$
  select count(*)::int from public.notifications where user_id = ('b7000000-0000-0000-0000-00000000000' || u)::uuid and kind = k $$;
create function pg_temp.cid(b text) returns uuid language sql security definer as $$ select id from public.post_comments where body = b $$;
create function pg_temp.pid() returns uuid language sql security definer as $$
  select id from public.posts where author_id = 'b7000000-0000-0000-0000-00000000000a' limit 1 $$;
grant execute on all functions in schema pg_temp to authenticated;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"b7000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select ok(public.create_post('Thanks @rep-b-t and @rep-d-t') is not null, 'post with mentions');
select is(pg_temp.notices('b', 'network.mention'), 1, 'the mentioned member is told');
select is(pg_temp.notices('d', 'network.mention'), 0, 'a private profile that is not connected is left alone');
select public.update_post(pg_temp.pid(), 'Thanks @rep-b-t and @rep-c-t');
select is(pg_temp.notices('b', 'network.mention'), 1, 'an edit does not tell the same person twice');
select is(pg_temp.notices('c', 'network.mention'), 1, 'an edit tells newly mentioned people');
select is((select array_agg(h order by h) from unnest(public.linkable_handles(array['rep-b-t','REP-C-T','rep-d-t','nobody-x'])) h),
  array['rep-b-t','rep-c-t'], 'only public profiles become links');

-- comments and replies
select set_config('request.jwt.claims', '{"sub":"b7000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select ok(public.add_comment(pg_temp.pid(), 'Root by B') is not null, 'comment without a parent');
select is(pg_temp.notices('a', 'network.comment'), 1, 'the author is told about a comment');
select public.add_comment(pg_temp.pid(), 'Second by B');
select is(pg_temp.notices('a', 'network.comment'), 1, 'no second notice while the first is unread');
select set_config('request.jwt.claims', '{"sub":"b7000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select ok(public.add_comment(pg_temp.pid(), 'Reply by A @rep-b-t', pg_temp.cid('Root by B')) is not null, 'reply');
select is(pg_temp.notices('b', 'network.reply'), 1, 'the commenter is told about the reply');
select is(pg_temp.notices('b', 'network.comment_mention'), 0, 'and not a second time for being mentioned in it');
select set_config('request.jwt.claims', '{"sub":"b7000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
select public.add_comment(pg_temp.pid(), 'Deeper by C', pg_temp.cid('Reply by A @rep-b-t'));
select is((select parent_id from public.post_comments where body = 'Deeper by C'), pg_temp.cid('Root by B'), 'threads stay one level deep');
select throws_ok($$select public.add_comment(pg_temp.pid(), 'Lost', gen_random_uuid())$$, 'P0001', 'not_found', 'unknown parent refused');

-- a removed parent keeps its replies but not its text
select set_config('request.jwt.claims', '{"sub":"b7000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select public.delete_comment(pg_temp.cid('Root by B'));
select public.delete_comment(pg_temp.cid('Second by B'));
select is(jsonb_array_length(public.get_post(pg_temp.pid()) -> 'comment_list'), 3, 'removed comment with replies stays as a shell, without replies it goes');
-- rows of one transaction share a timestamp, so find the shell by its flag and not by position
select is((select jsonb_agg(e - 'created_at') from jsonb_array_elements(public.get_post(pg_temp.pid()) -> 'comment_list') e where e ? 'removed'),
  jsonb_build_array(jsonb_build_object('id', pg_temp.cid('Root by B'), 'parent_id', null, 'removed', true)),
  'the shell carries no text and no author');
select ok(position('Root by B' in public.get_post(pg_temp.pid())::text) = 0, 'the removed text is nowhere in the answer');
select throws_ok($$select public.add_comment(pg_temp.pid(), 'Late', pg_temp.cid('Root by B'))$$, 'P0001', 'not_found', 'no reply to a removed comment');

-- files in messages
create temp table conv as select public.start_direct('b7000000-0000-0000-0000-00000000000a') as id;
grant select on conv to authenticated;
select ok(public.can_upload_message_file((select id from conv) || '/b7000000-0000-0000-0000-00000000000b/x.pdf'), 'a participant uploads to their folder');
select ok(not public.can_upload_message_file((select id from conv) || '/b7000000-0000-0000-0000-00000000000a/x.pdf'), 'but not to the other person''s folder');
select ok(not public.can_upload_message_file('nonsense/b7000000-0000-0000-0000-00000000000b/x.pdf'), 'a malformed path is refused');
reset role;
insert into storage.objects (bucket_id, name, metadata, created_at)
select 'message-files', id || '/b7000000-0000-0000-0000-00000000000b/' || n || '.pdf', '{"size":2048,"mimetype":"application/pdf"}', now() - interval '2 days'
  from conv, unnest(array['11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222']) n;
set local role authenticated;
select ok(public.send_message((select id from conv), '', (select id from conv) || '/b7000000-0000-0000-0000-00000000000b/11111111-1111-4111-8111-111111111111.pdf', 'CV.pdf') is not null,
  'a file can be sent without text');
select is((select file_size || ' ' || file_mime from public.messages where file_name = 'CV.pdf'), '2048 application/pdf', 'size and type come from storage');
select throws_ok($$select public.send_message((select id from conv), 'x', (select id from conv) || '/b7000000-0000-0000-0000-00000000000b/99999999-9999-4999-8999-999999999999.pdf', 'No.pdf')$$,
  'P0001', 'file_missing', 'a file that was not uploaded is refused');
select throws_ok($$select public.send_message((select id from conv), 'x', (select id from conv) || '/b7000000-0000-0000-0000-00000000000a/11111111-1111-4111-8111-111111111111.pdf', 'No.pdf')$$,
  '42501', null, 'another person''s file is refused');
select throws_ok($$select public.send_message((select id from conv), ' ')$$, 'P0001', null, 'an empty message is still refused');
select ok(public.send_message((select id from conv), 'Plain text') is not null, 'text messages still work');
select set_config('request.jwt.claims', '{"sub":"b7000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select is((select count(*)::int from storage.objects where bucket_id = 'message-files' and name like (select id from conv) || '/%'), 2, 'the other participant can open the files');
select set_config('request.jwt.claims', '{"sub":"b7000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
select is((select count(*)::int from storage.objects where bucket_id = 'message-files' and name like (select id from conv) || '/%'), 0, 'outsiders cannot');
select ok(not public.can_upload_message_file((select id from conv) || '/b7000000-0000-0000-0000-00000000000c/x.pdf'), 'nor add files');
select throws_ok($$select public.unused_message_files()$$, '42501', null, 'members cannot list unused files');
reset role;
select is((select count(*)::int from public.unused_message_files() n where n like (select id from conv) || '/%'), 1, 'only the unsent old file is listed for removal');

select * from finish();
rollback;
