-- pgTAP: editing posts, events and groups, photos in posts, notices to attendees (0060)
begin;
create extension if not exists pgtap with schema extensions;
select plan(35);

insert into auth.users (id, aud, role, email) values
  ('b6000000-0000-0000-0000-00000000000a', 'authenticated', 'authenticated', 'edita@t.local'),
  ('b6000000-0000-0000-0000-00000000000b', 'authenticated', 'authenticated', 'editb@t.local');
insert into storage.objects (bucket_id, name) values
  ('post-media', 'b6000000-0000-0000-0000-00000000000a/11111111-1111-4111-8111-111111111111.webp'),
  ('post-media', 'b6000000-0000-0000-0000-00000000000a/22222222-2222-4222-8222-222222222222.webp'),
  ('post-media', 'b6000000-0000-0000-0000-00000000000b/33333333-3333-4333-8333-333333333333.webp');
insert into storage.objects (bucket_id, name, created_at) values
  ('post-media', 'b6000000-0000-0000-0000-00000000000b/44444444-4444-4444-8444-444444444444.webp', now() - interval '2 days');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"b6000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);

-- photos
select ok(public.create_post('Edit me', null, '[
  {"path":"b6000000-0000-0000-0000-00000000000a/11111111-1111-4111-8111-111111111111.webp","alt":"A classroom","width":1600,"height":900},
  {"path":"b6000000-0000-0000-0000-00000000000a/22222222-2222-4222-8222-222222222222.webp","width":800,"height":800}]') is not null,
  'create a post with photos');
select is((public.get_post((select id from public.posts where body = 'Edit me')) -> 'photos' -> 0) ->> 'alt', 'A classroom',
  'photos come back in order with their description');
select throws_ok($$select public.create_post('Theft', null, '[{"path":"b6000000-0000-0000-0000-00000000000b/33333333-3333-4333-8333-333333333333.webp","width":1,"height":1}]')$$,
  '42501', null, 'another member''s file is refused');
select throws_ok($$select public.create_post('Ghost', null, '[{"path":"b6000000-0000-0000-0000-00000000000a/99999999-9999-4999-8999-999999999999.webp","width":1,"height":1}]')$$,
  'P0001', 'photo_missing', 'a file that was never uploaded is refused');
select throws_ok($$select public.create_post('Reuse', null, '[{"path":"b6000000-0000-0000-0000-00000000000a/11111111-1111-4111-8111-111111111111.webp","width":1,"height":1}]')$$,
  '23505', null, 'one file belongs to one post');
select throws_ok($$select public.create_post('Many', null, '[{},{},{},{},{}]')$$, 'P0001', null, 'at most four photos');
select lives_ok($$select public.create_post('Plain')$$, 'posts without photos still work');
select throws_ok($$insert into public.post_photos (post_id, path, width, height, position) values (gen_random_uuid(), 'x', 1, 1, 1)$$,
  '42501', null, 'photo rows cannot be written directly');
select ok(public.can_upload_post_photo(), 'an active member can upload');

-- edit a post
select is(public.update_post((select id from public.posts where body = 'Plain'), 'Plain'), '{}'::text[], 'saving without changes works');
select is((select edited_at from public.posts where body = 'Plain'), null, 'and does not mark the post as edited');
select is(public.update_post((select id from public.posts where body = 'Edit me'), 'Edited text',
  '[{"path":"b6000000-0000-0000-0000-00000000000a/22222222-2222-4222-8222-222222222222.webp","alt":"Kept","width":800,"height":800}]'),
  array['b6000000-0000-0000-0000-00000000000a/11111111-1111-4111-8111-111111111111.webp'], 'removed photos are returned for deletion');
select ok((select edited_at is not null from public.posts where body = 'Edited text'), 'an edited post is marked');
select throws_ok($$select public.update_post((select id from public.posts where body = 'Edited text'), '  ')$$, 'P0001', null, 'blank edit refused');

select set_config('request.jwt.claims', '{"sub":"b6000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select throws_ok($$select public.update_post((select id from public.posts where body = 'Edited text'), 'Hijack')$$,
  'P0001', 'not_found', 'only the author edits a post');
select is((select count(*)::int from public.post_photos f join public.posts p on p.id = f.post_id where p.body = 'Edited text'), 1,
  'other members see the photo');
select throws_ok($$select public.unused_post_photos()$$, '42501', null, 'members cannot list unused files');

-- groups
select set_config('request.jwt.claims', '{"sub":"b6000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select public.create_group('Edit Circle', 'Before');
select public.create_post('In the circle', (select id from public.groups where slug = 'edit-circle'));
select lives_ok($$select public.update_group((select id from public.groups where slug = 'edit-circle'), 'Better Circle', 'After')$$, 'owner edits the group');
select is((select name from public.groups where slug = 'edit-circle'), 'Better Circle', 'name changes, address stays');
select set_config('request.jwt.claims', '{"sub":"b6000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select public.set_group_membership((select id from public.groups where slug = 'edit-circle'), true);
select throws_ok($$select public.update_group((select id from public.groups where slug = 'edit-circle'), 'Mine now', '')$$, '42501', null, 'a member cannot edit it');
select throws_ok($$select public.delete_group((select id from public.groups where slug = 'edit-circle'))$$, '42501', null, 'a member cannot delete it');

-- events
select set_config('request.jwt.claims', '{"sub":"b6000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select public.create_event('Edit Meetup', '', 'offline', 'Douala', null, now() + interval '2 days', null, null,
  (select id from public.groups where slug = 'edit-circle'));
select set_config('request.jwt.claims', '{"sub":"b6000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select public.rsvp_event((select id from public.events where title = 'Edit Meetup'), 'going');
select throws_ok($$select public.update_event((select id from public.events where title = 'Edit Meetup'), 'Taken', '', 'offline', 'X', null, now() + interval '2 days', null, null)$$,
  'P0001', 'not_found', 'only the host edits an event');
select set_config('request.jwt.claims', '{"sub":"b6000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select throws_ok($$select public.update_event((select id from public.events where title = 'Edit Meetup'), 'Edit Meetup', '', 'offline', 'Douala', null, now() - interval '1 day', null, null)$$,
  'P0001', 'invalid_date', 'an event cannot move to the past');
select throws_ok($$select public.update_event((select id from public.events where title = 'Edit Meetup'), 'Edit Meetup', '', 'offline', 'Douala', null, now() + interval '2 days', null, 1)$$,
  'P0001', 'capacity_below_going', 'capacity cannot drop below the people going');
select lives_ok($$select public.update_event((select id from public.events where title = 'Edit Meetup'), 'Edit Meetup', 'Bring a laptop', 'offline', 'Douala', null, now() + interval '2 days', null, null)$$, 'wording change');
reset role;
select is((select count(*)::int from public.notifications where user_id = 'b6000000-0000-0000-0000-00000000000b' and kind = 'network.event_updated'), 0,
  'a wording change is silent');
set local role authenticated;
select lives_ok($$select public.update_event((select id from public.events where title = 'Edit Meetup'), 'Edit Meetup', 'Bring a laptop', 'offline', 'Yaoundé', null, now() + interval '3 days', null, 50)$$, 'new time and place');
reset role;
select is((select count(*)::int from public.notifications where user_id = 'b6000000-0000-0000-0000-00000000000b' and kind = 'network.event_updated'), 1,
  'attendees are told about a new time or place');
select is((select count(*)::int from public.notifications where user_id = 'b6000000-0000-0000-0000-00000000000a' and kind like 'network.event%'), 0,
  'the host is not notified of their own change');

-- delete the group: posts go, the event stays
set local role authenticated;
select lives_ok($$select public.delete_group((select id from public.groups where slug = 'edit-circle'))$$, 'owner deletes the group');
reset role;
select is((select count(*)::int from public.posts where body = 'In the circle'), 0, 'its posts are gone');
select is((select group_id from public.events where title = 'Edit Meetup'), null, 'its event stays without a group');
set local role authenticated;
select public.cancel_event((select id from public.events where title = 'Edit Meetup'));
select public.delete_post((select id from public.posts where body = 'Edited text'));
select ok(public.export_my_data() ? 'posts', 'the data export includes posts');
reset role;
select is((select count(*)::int from public.notifications where user_id = 'b6000000-0000-0000-0000-00000000000b' and kind = 'network.event_cancelled'), 1,
  'attendees are told about a cancellation');
select is((select array_agg(n order by n) from public.unused_post_photos() n where n like 'b6000000%'), array[
  'b6000000-0000-0000-0000-00000000000a/22222222-2222-4222-8222-222222222222.webp',
  'b6000000-0000-0000-0000-00000000000b/44444444-4444-4444-8444-444444444444.webp'],
  'files of deleted posts and day-old unused uploads are listed for removal');

select * from finish();
rollback;
