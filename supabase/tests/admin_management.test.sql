-- pgTAP: admin stats, user directory, announcements and AI settings are staff-only
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

insert into auth.users (id, aud, role, email) values
  ('a6000000-0000-0000-0000-00000000000a', 'authenticated', 'authenticated', 'adm@t.local'),
  ('a6000000-0000-0000-0000-00000000000b', 'authenticated', 'authenticated', 'usr@t.local');
insert into public.platform_roles (user_id, role) values ('a6000000-0000-0000-0000-00000000000a', 'admin');
update public.profiles set city = 'Douala' where id::text like 'a6000000-%';

select set_config('request.jwt.claims', '{"sub":"a6000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$select public.admin_stats(30)$$, '42501', null, 'member cannot read stats');
select throws_ok($$select * from public.admin_list_users('', 'all', 10, 0)$$, '42501', null, 'member cannot list users');
select throws_ok($$select public.admin_user_detail('a6000000-0000-0000-0000-00000000000a')$$, '42501', null, 'member cannot open details');
select throws_ok($$select public.admin_announce('{"en":"Hello","fr":"Salut"}'::jsonb, '{"en":"","fr":""}'::jsonb, '/jobs')$$, '42501', null, 'member cannot announce');
select throws_ok($$select * from public.ai_provider_keys$$, '42501', null, 'members cannot read provider keys');
select throws_ok($$select * from public.ai_settings$$, '42501', null, 'members cannot read ai settings');

reset role;
select set_config('request.jwt.claims', '{"sub":"a6000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
select ok((public.admin_stats(30) -> 'totals' ->> 'users')::int >= 2, 'admin sees stats');
select is((select count(*)::int from public.admin_list_users('usr@t', 'all', 10, 0)), 1, 'search finds the member');
select is(public.admin_user_detail('a6000000-0000-0000-0000-00000000000b') ->> 'city', 'Douala', 'detail returns the profile');
select ok(public.admin_announce('{"en":"Hello","fr":"Salut"}'::jsonb, '{"en":"News","fr":"Nouvelles"}'::jsonb, '/jobs', 'all', 'douala') >= 2, 'announcement reaches the city');
select throws_ok($$select public.admin_announce('{"en":"Hello","fr":"Salut"}'::jsonb, null, 'https://evil.example')$$, 'P0001', null, 'external links are refused');
select * from finish();
rollback;
