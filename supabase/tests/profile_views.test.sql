-- pgTAP: views are recorded once a day, anonymous browsing hides names, clients cannot read the table
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

insert into auth.users (id, aud, role, email) values
  ('a5000000-0000-0000-0000-00000000000a', 'authenticated', 'authenticated', 'v1@t.local'),
  ('a5000000-0000-0000-0000-00000000000b', 'authenticated', 'authenticated', 'v2@t.local'),
  ('a5000000-0000-0000-0000-00000000000c', 'authenticated', 'authenticated', 'v3@t.local');
update public.profiles set visibility = '{"profile":"public"}'::jsonb where id::text like 'a5000000-%';
update public.profiles set visibility = '{"profile":"public","views":"private"}'::jsonb
 where id = 'a5000000-0000-0000-0000-00000000000c';

select set_config('request.jwt.claims', '{"sub":"a5000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
set local role authenticated;
select lives_ok($$select public.record_profile_view('a5000000-0000-0000-0000-00000000000a')$$, 'B views A');
select lives_ok($$select public.record_profile_view('a5000000-0000-0000-0000-00000000000a')$$, 'same day view is a no-op');
select throws_ok($$select count(*) from public.profile_views$$, '42501', null, 'clients cannot read the table');

reset role;
select set_config('request.jwt.claims', '{"sub":"a5000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
set local role authenticated;
select lives_ok($$select public.record_profile_view('a5000000-0000-0000-0000-00000000000a')$$, 'C (private browsing) views A');

reset role;
select set_config('request.jwt.claims', '{"sub":"a5000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
select is((public.my_profile_views() ->> 'total')::int, 2, 'two distinct viewers counted');
select is(jsonb_array_length(public.my_profile_views() -> 'viewers'), 1, 'private browser is not named');
select is((select count(*)::int from jsonb_array_elements(public.my_profile_views() -> 'viewers') e
            where e ->> 'id' = 'a5000000-0000-0000-0000-00000000000b'), 1, 'named viewer is listed');
select * from finish();
rollback;
