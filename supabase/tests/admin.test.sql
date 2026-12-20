-- pgTAP: admin console (KPIs, user management, flags, CMS-lite)
begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

insert into auth.users (id, aud, role, email) values
  ('b0000000-0000-0000-0000-00000000000a', 'authenticated', 'authenticated', 'adm@t.local'),
  ('b0000000-0000-0000-0000-00000000000b', 'authenticated', 'authenticated', 'usr@t.local'),
  ('b0000000-0000-0000-0000-00000000000c', 'authenticated', 'authenticated', 'mod@t.local');
insert into public.platform_roles (user_id, role) values
  ('b0000000-0000-0000-0000-00000000000a', 'admin'),
  ('b0000000-0000-0000-0000-00000000000c', 'moderator');
update public.profiles set full_name = 'Zed Unique Tester' where id = 'b0000000-0000-0000-0000-00000000000b';

-- a normal user sees nothing and changes nothing
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"b0000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select throws_ok($$select public.admin_dashboard()$$, '42501', null, 'users cannot read the KPIs');
select throws_ok($$select * from public.admin_find_users('zed')$$, '42501', null, 'users cannot search users');
select throws_ok($$select public.admin_set_flag('beta_thing', true)$$, '42501', null, 'users cannot set flags');
select throws_ok($$select public.admin_set_role('b0000000-0000-0000-0000-00000000000b', 'admin', true)$$, '42501', null, 'users cannot grant roles');
select is(public.my_suspended(), false, 'a normal user is not suspended');
select is((select count(*)::int from public.site_banners), 0, 'users see no inactive banners');

-- moderators read KPIs but cannot manage users
select set_config('request.jwt.claims', '{"sub":"b0000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
select ok((public.admin_dashboard() ->> 'users_total')::int >= 3, 'moderators read the KPIs');
select throws_ok($$select public.admin_set_suspended('b0000000-0000-0000-0000-00000000000b', true, 'x')$$, '42501', null, 'moderators cannot suspend');

-- admin
select set_config('request.jwt.claims', '{"sub":"b0000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select is((select count(*)::int from public.admin_find_users('Zed Unique')), 1, 'admin finds a user by name');
select public.admin_set_suspended('b0000000-0000-0000-0000-00000000000b', true, 'abuse');
select is((select suspended_at is not null from public.profiles where id = 'b0000000-0000-0000-0000-00000000000b'), true, 'admin suspends a user');
select throws_ok($$select public.admin_set_suspended('b0000000-0000-0000-0000-00000000000b', true, '')$$, 'P0001', null, 'a reason is required');
select throws_ok($$select public.admin_set_suspended('b0000000-0000-0000-0000-00000000000a', true, 'no')$$, 'P0001', null, 'admins cannot suspend themselves');
select public.admin_set_role('b0000000-0000-0000-0000-00000000000b', 'support', true);
select is((select roles from public.admin_find_users('Zed Unique')), array['support'], 'admin grants a role');
select throws_ok($$select public.admin_set_role('b0000000-0000-0000-0000-00000000000a', 'admin', false)$$, 'P0001', null, 'admins keep their own admin role');
select public.admin_set_flag('beta_thing', true);
select is((select enabled from public.feature_flags where key = 'beta_thing'), true, 'admin sets a flag');
select public.admin_save_banner(null, '{"en":"Maintenance tonight","fr":"Maintenance ce soir"}', 'warning', null, now() - interval '1 minute', null, true);
select is((select count(*)::int from public.site_banners where active), 1, 'admin publishes a banner');
select cmp_ok((select count(*)::int from public.audit_logs where actor_id = 'b0000000-0000-0000-0000-00000000000a' and action in ('user.suspended','role.granted','flag.set','banner.saved')), '>=', 4, 'every change is audited');

select * from finish();
rollback;
