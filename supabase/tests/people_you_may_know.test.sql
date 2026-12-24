-- pgTAP: suggestions come from mutual connections, exclude connected/private/self users
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

insert into auth.users (id, aud, role, email) values
  ('a2000000-0000-0000-0000-00000000000a', 'authenticated', 'authenticated', 'y1@t.local'),
  ('a2000000-0000-0000-0000-00000000000b', 'authenticated', 'authenticated', 'y2@t.local'),
  ('a2000000-0000-0000-0000-00000000000c', 'authenticated', 'authenticated', 'y3@t.local'),
  ('a2000000-0000-0000-0000-00000000000d', 'authenticated', 'authenticated', 'y4@t.local');
update public.profiles set visibility = '{"profile":"public"}'::jsonb
 where id in ('a2000000-0000-0000-0000-00000000000a','a2000000-0000-0000-0000-00000000000b',
              'a2000000-0000-0000-0000-00000000000c');
-- d keeps a private profile
insert into public.connections (requester_id, addressee_id, status, responded_at) values
  ('a2000000-0000-0000-0000-00000000000a','a2000000-0000-0000-0000-00000000000b','accepted', now()),
  ('a2000000-0000-0000-0000-00000000000b','a2000000-0000-0000-0000-00000000000c','accepted', now()),
  ('a2000000-0000-0000-0000-00000000000b','a2000000-0000-0000-0000-00000000000d','accepted', now());

select set_config('request.jwt.claims', '{"sub":"a2000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
select is(jsonb_array_length(public.people_you_may_know()), 1, 'one suggestion for A');
select is(public.people_you_may_know() -> 0 ->> 'id', 'a2000000-0000-0000-0000-00000000000c', 'friend-of-friend C is suggested');
select is((public.people_you_may_know() -> 0 ->> 'mutual')::int, 1, 'one mutual connection');
select is((select count(*)::int from jsonb_array_elements(public.people_you_may_know()) e
            where e ->> 'id' in ('a2000000-0000-0000-0000-00000000000b','a2000000-0000-0000-0000-00000000000d','a2000000-0000-0000-0000-00000000000a')),
          0, 'connected, private and self are never suggested');
reset role;
set local role anon;
select throws_ok($$select public.people_you_may_know()$$, '42501', null, 'anon cannot call it');
select * from finish();
rollback;
