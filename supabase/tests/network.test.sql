-- pgTAP: Workforce Network (connections, feed, groups, events, Q&A, mentorship, reports)
begin;
create extension if not exists pgtap with schema extensions;
select plan(25);

insert into auth.users (id, aud, role, email) values
  ('b0000000-0000-0000-0000-00000000000a', 'authenticated', 'authenticated', 'neta@t.local'),
  ('b0000000-0000-0000-0000-00000000000b', 'authenticated', 'authenticated', 'netb@t.local'),
  ('b0000000-0000-0000-0000-00000000000c', 'authenticated', 'authenticated', 'netc@t.local');
update public.profiles set full_name = 'Alice Net', handle = 'alice-net', visibility = '{"profile":"public"}'
 where id = 'b0000000-0000-0000-0000-00000000000a';
update public.profiles set full_name = 'Bob Net', handle = 'bob-net', visibility = '{"profile":"public"}'
 where id = 'b0000000-0000-0000-0000-00000000000b';
update public.profiles set full_name = 'Carl Net', handle = 'carl-net'
 where id = 'b0000000-0000-0000-0000-00000000000c';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"b0000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);

-- connections
select is(public.request_connection('b0000000-0000-0000-0000-00000000000b'), 'pending', 'connection request is pending');
select throws_ok($$select public.request_connection('b0000000-0000-0000-0000-00000000000a')$$, 'P0001', null, 'cannot connect to yourself');
select ok(not public.can_message('b0000000-0000-0000-0000-00000000000a', 'b0000000-0000-0000-0000-00000000000b'), 'pending connection cannot message');
select is(jsonb_array_length(public.search_people('Bob Net')), 1, 'search finds public profiles');
select is(jsonb_array_length(public.search_people('Carl')), 0, 'search hides non-public profiles');

select set_config('request.jwt.claims', '{"sub":"b0000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select is(jsonb_array_length(public.my_network() -> 'incoming'), 1, 'addressee sees the incoming request');
select lives_ok($$select public.respond_connection('b0000000-0000-0000-0000-00000000000a', true)$$, 'addressee accepts');
select ok(public.can_message('b0000000-0000-0000-0000-00000000000a', 'b0000000-0000-0000-0000-00000000000b'), 'connected users can message');

-- posts and feed
select set_config('request.jwt.claims', '{"sub":"b0000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select ok(public.create_post('Hello network') is not null, 'create post');
select throws_ok($$select public.create_post('   ')$$, 'P0001', null, 'blank post rejected');
select is((select count(*)::int from jsonb_array_elements(public.get_feed('all')) e where e ->> 'author_id' = 'b0000000-0000-0000-0000-00000000000a'), 1, 'feed shows the post');
select set_config('request.jwt.claims', '{"sub":"b0000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select is((select count(*)::int from jsonb_array_elements(public.get_feed('following')) e where e ->> 'author_id' = 'b0000000-0000-0000-0000-00000000000a'), 1, 'connections appear in the following feed');
select ok(public.toggle_like((select id from public.posts where body = 'Hello network')), 'like a post');
select ok(public.add_comment((select id from public.posts where body = 'Hello network'), 'Nice') is not null, 'comment on a post');
select throws_ok($$select public.delete_post((select id from public.posts where body = 'Hello network'))$$, 'P0001', null, 'only author deletes a post');

-- blocking hides content
select set_config('request.jwt.claims', '{"sub":"b0000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
select is((select count(*)::int from jsonb_array_elements(public.get_feed('following')) e where e ->> 'author_id' = 'b0000000-0000-0000-0000-00000000000a'), 0, 'stranger sees nothing in the following feed');
reset role;
insert into public.user_blocks (blocker_id, blocked_id) values ('b0000000-0000-0000-0000-00000000000c', 'b0000000-0000-0000-0000-00000000000a');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"b0000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
select is((select count(*)::int from jsonb_array_elements(public.get_feed('all')) e where e ->> 'author_id' = 'b0000000-0000-0000-0000-00000000000a'), 0, 'blocked author is hidden');

-- groups, events
select set_config('request.jwt.claims', '{"sub":"b0000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select is(public.create_group('Douala Devs', 'Developers'), 'douala-devs', 'group slug derived from name');
select throws_ok($$select public.create_event('Meetup', '', 'online', null, 'https://example.com', now() - interval '1 day', null, null, null)$$,
  'P0001', null, 'events must be in the future');
select ok(public.create_event('Meetup', '', 'online', null, 'https://example.com', now() + interval '2 days', null, 1, null) is not null, 'create event');
select set_config('request.jwt.claims', '{"sub":"b0000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select throws_ok($$select public.rsvp_event((select id from public.events where title = 'Meetup'), 'going')$$, 'P0001', null, 'capacity is enforced');

-- Q&A
select ok(public.ask_question('How do I write a CV?', 'Help') is not null, 'ask a question');
select ok(public.answer_question((select id from public.questions where title = 'How do I write a CV?'), 'Keep it short') is not null, 'answer a question');

-- mentorship
select lives_ok($$select public.save_mentor_profile('Senior engineer', 'bio', array['react'], array['en'], true)$$, 'become a mentor');
select set_config('request.jwt.claims', '{"sub":"b0000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select ok(public.request_session('b0000000-0000-0000-0000-00000000000b', now() + interval '3 days', 30, 'CV review') is not null, 'request a session');

select * from finish();
rollback;
