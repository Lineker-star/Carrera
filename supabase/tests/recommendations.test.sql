-- pgTAP: recommendations need a connection, stay hidden until accepted, are private to the two people
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

insert into auth.users (id, aud, role, email) values
  ('a3000000-0000-0000-0000-00000000000a', 'authenticated', 'authenticated', 'r1@t.local'),
  ('a3000000-0000-0000-0000-00000000000b', 'authenticated', 'authenticated', 'r2@t.local'),
  ('a3000000-0000-0000-0000-00000000000c', 'authenticated', 'authenticated', 'r3@t.local');
update public.profiles set onboarding_step = 6, visibility = '{"profile":"public"}'::jsonb
 where id::text like 'a3000000-%';
insert into public.connections (requester_id, addressee_id, status, responded_at) values
  ('a3000000-0000-0000-0000-00000000000a','a3000000-0000-0000-0000-00000000000b','accepted', now());

select set_config('request.jwt.claims', '{"sub":"a3000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$select public.write_recommendation('a3000000-0000-0000-0000-00000000000c','colleague',repeat('x',40))$$, 'P0001', 'not_connected', 'needs a connection');
select throws_ok($$select public.write_recommendation('a3000000-0000-0000-0000-00000000000b','colleague','too short')$$, '23514', null, 'body length enforced');
select lives_ok($$select public.write_recommendation('a3000000-0000-0000-0000-00000000000b','colleague','Worked with them on three projects and they always delivered.')$$, 'connection can recommend');

reset role;
set local role anon;
select is(public.public_recommendations('a3000000-0000-0000-0000-00000000000b') , '[]'::jsonb, 'pending is not public');

reset role;
select set_config('request.jwt.claims', '{"sub":"a3000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.recommendations), 1, 'recipient can read it');
select lives_ok($$select public.respond_recommendation((select id from public.recommendations limit 1), true)$$, 'recipient accepts');

reset role;
set local role anon;
select is(jsonb_array_length(public.public_recommendations('a3000000-0000-0000-0000-00000000000b')), 1, 'accepted shows publicly');

reset role;
select set_config('request.jwt.claims', '{"sub":"a3000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.recommendations), 0, 'strangers cannot read it');
select throws_ok($$select public.respond_recommendation((select id from public.recommendations limit 1), false)$$, 'P0001', 'not_found', 'only the recipient can respond');
select * from finish();
rollback;
