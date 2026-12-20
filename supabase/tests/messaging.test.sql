-- pgTAP: messaging (application threads, direct, read receipts, block, report)
begin;
create extension if not exists pgtap with schema extensions;
select plan(15);

insert into auth.users (id, aud, role, email) values
  ('a0000000-0000-0000-0000-00000000000a', 'authenticated', 'authenticated', 'mrec@t.local'),
  ('a0000000-0000-0000-0000-00000000000b', 'authenticated', 'authenticated', 'mcand@t.local'),
  ('a0000000-0000-0000-0000-00000000000c', 'authenticated', 'authenticated', 'mother@t.local'),
  ('a0000000-0000-0000-0000-00000000000d', 'authenticated', 'authenticated', 'mrec2@t.local');
insert into public.organizations (id, type, name, slug, verification, verified_at) values
  ('a1000000-0000-0000-0000-000000000001', 'company', 'Msg Co', 'msg-co', 'verified', now()),
  ('a1000000-0000-0000-0000-000000000002', 'company', 'Other Msg Co', 'other-msg-co', 'verified', now());
insert into public.organization_members (org_id, user_id, role) values
  ('a1000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-00000000000a', 'owner'),
  ('a1000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-00000000000d', 'owner');
insert into public.jobs (id, org_id, posted_by, title, description, city, status, published_at, expires_at) values
  ('a2000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-00000000000a',
   'Msg job', 'A job with a sufficiently long description so that all gates are satisfied in this fixture.', 'Douala', 'published', now(), now() + interval '30 days');
insert into public.applications (id, job_id, applicant_id, status) values
  ('a3000000-0000-0000-0000-000000000001', 'a2000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-00000000000b', 'applied');

-- candidate opens the thread and writes
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select ok(public.start_application_thread('a3000000-0000-0000-0000-000000000001') is not null, 'applicant opens the application thread');
select ok(public.send_message((select id from public.conversations where application_id = 'a3000000-0000-0000-0000-000000000001'), 'Hello, is the job still open?') is not null, 'applicant sends a message');
select throws_ok($$select public.send_message((select id from public.conversations where application_id = 'a3000000-0000-0000-0000-000000000001'), '   ')$$, 'P0001', null, 'blank messages are rejected');

-- stranger cannot see or open it
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
select is((select count(*)::int from public.messages), 0, 'strangers read no messages');
select throws_ok($$select public.start_application_thread('a3000000-0000-0000-0000-000000000001')$$, '42501', null, 'strangers cannot open the thread');
select throws_ok($$select public.start_direct('a0000000-0000-0000-0000-00000000000b')$$, '42501', null, 'direct messages need a relationship');
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-00000000000d","role":"authenticated"}', true);
select is((select count(*)::int from public.messages), 0, 'other organisations read no messages');

-- recruiter sees and answers; unread counts and read receipts
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select is((select count(*)::int from public.messages), 1, 'recruiter sees the thread');
select is((select unread from public.my_conversations() limit 1), 1, 'recruiter has one unread message');
select public.mark_conversation_read((select id from public.conversations where application_id = 'a3000000-0000-0000-0000-000000000001'));
select is((select public.unread_message_count()), 0, 'reading clears the unread count');
select ok(public.send_message((select id from public.conversations where application_id = 'a3000000-0000-0000-0000-000000000001'), 'Yes, please send your CV.') is not null, 'recruiter replies');
select ok(public.start_direct('a0000000-0000-0000-0000-00000000000b') is not null, 'direct messages work once an application links the two');

-- report and block
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select lives_ok($$select public.report_message((select id from public.messages where body like 'Yes,%'), 'spam', null)$$, 'a participant can report a message');
select public.block_user('a0000000-0000-0000-0000-00000000000a');
select throws_ok($$select public.send_message((select id from public.conversations where application_id = 'a3000000-0000-0000-0000-000000000001'), 'still there?')$$, 'P0001', null, 'blocked pairs cannot message');
select throws_ok($$insert into public.messages (conversation_id, sender_id, body) values ((select id from public.conversations limit 1), 'a0000000-0000-0000-0000-00000000000b', 'x')$$, '42501', null, 'clients cannot insert messages directly');

select * from finish();
rollback;
