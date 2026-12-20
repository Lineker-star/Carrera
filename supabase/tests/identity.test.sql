-- pgTAP: identity tables (profiles, user_personas, platform_roles, consents)
begin;
create extension if not exists pgtap with schema extensions;
select plan(34);

-- fixtures (as table owner) --------------------------------------------------
insert into auth.users (id, aud, role, email, phone, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'authenticated', 'authenticated', 'a@test.local', '+237600000001', '{"full_name":"Alice A","locale":"en"}'),
  ('00000000-0000-0000-0000-00000000000b', 'authenticated', 'authenticated', 'b@test.local', null, '{}'),
  ('00000000-0000-0000-0000-00000000000c', 'authenticated', 'authenticated', 'admin@test.local', null, '{}'),
  ('00000000-0000-0000-0000-00000000000d', 'authenticated', 'authenticated', 'mod@test.local', null, '{}'),
  ('00000000-0000-0000-0000-00000000000e', 'authenticated', 'authenticated', null, '237699000009', '{}');
insert into public.platform_roles (user_id, role) values
  ('00000000-0000-0000-0000-00000000000c', 'admin'),
  ('00000000-0000-0000-0000-00000000000d', 'moderator');

-- handle_new_user trigger ----------------------------------------------------
select is((select count(*)::int from public.profiles where id in (
  '00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-00000000000b')), 2,
  'profile rows are created for new auth users');
select is((select locale from public.profiles where id = '00000000-0000-0000-0000-00000000000a'), 'en',
  'locale is taken from user metadata');
select is((select locale from public.profiles where id = '00000000-0000-0000-0000-00000000000b'), 'fr',
  'locale defaults to fr');
select is((select phone from public.profiles where id = '00000000-0000-0000-0000-00000000000a'), '+237600000001',
  'phone is copied to the profile');
select is((select persona::text from public.user_personas where user_id = '00000000-0000-0000-0000-00000000000b'), 'learner',
  'default persona is learner');

select is((select phone from public.profiles where id = '00000000-0000-0000-0000-00000000000e'), '+237699000009',
  'phone without + is stored as E.164');

-- anonymous -------------------------------------------------------------------
set local role anon;
select throws_ok($$select * from public.profiles$$, '42501', null, 'anon cannot read profiles');
select throws_ok($$select * from public.user_personas$$, '42501', null, 'anon cannot read personas');
select throws_ok($$select * from public.platform_roles$$, '42501', null, 'anon cannot read platform_roles');
select throws_ok($$select * from public.consents$$, '42501', null, 'anon cannot read consents');
select throws_ok($$select public.request_account_deletion()$$, '42501', null, 'anon cannot request deletion');
reset role;

-- user A ---------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);

select is((select count(*)::int from public.profiles), 1, 'A sees only their own profile');
select is((select count(*)::int from public.user_personas), 1, 'A sees only their own personas');
select lives_ok($$update public.profiles set headline = 'Electrician' where id = '00000000-0000-0000-0000-00000000000a'$$,
  'A can update own headline');
select is((select headline from public.profiles), 'Electrician', 'update persisted');
select results_eq($$with u as (update public.profiles set headline = 'hacked' where id = '00000000-0000-0000-0000-00000000000b' returning 1) select count(*)::int from u$$,
  $$values (0)$$, 'A cannot update B');
select throws_ok($$update public.profiles set deleted_at = now() where id = '00000000-0000-0000-0000-00000000000a'$$,
  '42501', null, 'A cannot set deleted_at directly');
select throws_ok($$update public.profiles set phone = '+1' where id = '00000000-0000-0000-0000-00000000000a'$$,
  '42501', null, 'A cannot edit phone directly');
select throws_ok($$update public.profiles set handle = 'Bad Handle!' where id = '00000000-0000-0000-0000-00000000000a'$$,
  '23514', null, 'handle format is enforced');
select throws_ok($$insert into public.platform_roles (user_id, role) values ('00000000-0000-0000-0000-00000000000a','admin')$$,
  '42501', null, 'A cannot grant themselves a platform role');
select is((select count(*)::int from public.platform_roles), 0, 'A sees no platform roles');
select lives_ok($$insert into public.consents (user_id, kind, version, granted) values ('00000000-0000-0000-0000-00000000000a','terms','2026-12',true)$$,
  'A can log own consent');
select throws_ok($$insert into public.consents (user_id, kind, version, granted) values ('00000000-0000-0000-0000-00000000000b','terms','2026-12',true)$$,
  '42501', null, 'A cannot log consent for B');
select throws_ok($$update public.consents set granted = false$$, '42501', null, 'consents are append-only (update)');
select throws_ok($$delete from public.consents$$, '42501', null, 'consents are append-only (delete)');
select isnt(public.request_account_deletion(), null, 'A can request deletion');
select isnt((select deleted_at from public.profiles), null, 'deleted_at is set');
select lives_ok($$select public.restore_account()$$, 'A can restore');
select is((select deleted_at from public.profiles), null, 'deleted_at is cleared');
reset role;

-- admin ----------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
select cmp_ok((select count(*)::int from public.profiles), '>=', 4, 'admin reads all profiles');
select lives_ok($$insert into public.platform_roles (user_id, role) values ('00000000-0000-0000-0000-00000000000b','support')$$,
  'admin can grant platform roles');
reset role;

-- moderator -------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated"}', true);
select cmp_ok((select count(*)::int from public.profiles), '>=', 4, 'moderator reads profiles');
select throws_ok($$insert into public.platform_roles (user_id, role) values ('00000000-0000-0000-0000-00000000000d','admin')$$,
  '42501', null, 'moderator cannot grant roles');
reset role;

-- purge ------------------------------------------------------------------------
update public.profiles set deleted_at = now() - interval '31 days' where id = '00000000-0000-0000-0000-00000000000b';
select is(public.purge_deleted_accounts(), 1, 'purge removes accounts deleted > 30 days ago');

select * from finish();
rollback;
