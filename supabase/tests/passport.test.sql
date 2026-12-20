-- pgTAP: passport tables, endorsements, credentials, public profile
begin;
create extension if not exists pgtap with schema extensions;
select plan(29);

insert into auth.users (id, aud, role, email) values
  ('30000000-0000-0000-0000-00000000000a', 'authenticated', 'authenticated', 'a@t.local'),
  ('30000000-0000-0000-0000-00000000000b', 'authenticated', 'authenticated', 'b@t.local'),
  ('30000000-0000-0000-0000-00000000000c', 'authenticated', 'authenticated', 'c@t.local'),
  ('30000000-0000-0000-0000-00000000000d', 'authenticated', 'authenticated', 'd@t.local'),
  ('30000000-0000-0000-0000-00000000000e', 'authenticated', 'authenticated', 'admin@t.local');
insert into public.platform_roles (user_id, role) values ('30000000-0000-0000-0000-00000000000e', 'admin');
update public.profiles set onboarding_step = 6, full_name = 'Alice A', handle = 'alice-a',
  visibility = '{"profile":"public","experience":"private"}'::jsonb where id = '30000000-0000-0000-0000-00000000000a';
update public.profiles set onboarding_step = 6, full_name = 'Bob B', handle = 'bob-b' where id = '30000000-0000-0000-0000-00000000000b';
update public.profiles set onboarding_step = 6 where id in ('30000000-0000-0000-0000-00000000000c','30000000-0000-0000-0000-00000000000d');
insert into public.user_skills (user_id, skill_id, level) select '30000000-0000-0000-0000-00000000000a', id, 4 from public.skills where slug = 'welding';
insert into public.experiences (user_id, title, company, start_date) values ('30000000-0000-0000-0000-00000000000a', 'Welder', 'ACME', '2020-01-01');
insert into public.educations (user_id, institution, degree, start_year) values ('30000000-0000-0000-0000-00000000000a', 'ENSET', 'DUT', 2015);
insert into public.portfolio_items (user_id, title, visibility) values
  ('30000000-0000-0000-0000-00000000000a', 'Public gate', 'public'),
  ('30000000-0000-0000-0000-00000000000a', 'Secret thing', 'private');
insert into public.credentials (user_id, type, title, issuer_name, verification_code, payload, signature, key_id)
  values ('30000000-0000-0000-0000-00000000000a', 'org_attestation', '{"en":"Certified","fr":"Certifié"}', 'Test Org', 'CRR-TEST-0001', '{"x":1}', 'sig', 'k1');

-- anon ---------------------------------------------------------------
set local role anon;
select throws_ok($$select * from public.experiences$$, '42501', null, 'anon cannot read experiences');
select throws_ok($$select * from public.credentials$$, '42501', null, 'anon cannot read the credentials table');
select is((public.get_public_profile('alice-a') ->> 'full_name'), 'Alice A', 'anon reads an opted-in public profile');
select ok(not (public.get_public_profile('alice-a') ? 'experience'), 'private sections are omitted');
select is(jsonb_array_length(public.get_public_profile('alice-a') -> 'portfolio'), 1, 'only public portfolio items are listed');
select is(jsonb_array_length(public.get_public_profile('alice-a') -> 'credentials'), 1, 'public credentials are listed');
select ok(public.get_public_profile('bob-b') is null, 'profiles are private unless opted in');
select ok(not (public.get_public_profile('alice-a') ? 'phone'), 'no contact data is exposed');
select is((select title ->> 'en' from public.verify_credential('crr-test-0001')), 'Certified', 'anyone can verify a credential by code (case-insensitive)');
select is((select count(*)::int from public.verify_credential('NOPE')), 0, 'unknown code returns nothing');
reset role;

-- owner / others -------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"30000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select is((select count(*)::int from public.experiences), 1, 'owner reads own experience');
select lives_ok($$update public.experiences set title = 'Senior welder'$$, 'owner edits experience');
select throws_ok($$insert into public.experiences (user_id, title, company, start_date) values ('30000000-0000-0000-0000-00000000000b','x1','y1','2020-01-01')$$, '42501', null, 'cannot add experience for others');
select throws_ok($$insert into public.portfolio_items (user_id, title, media_paths) values ('30000000-0000-0000-0000-00000000000a','Bad', array['someone-else/x.png'])$$, '42501', null, 'portfolio media must be in own folder');
select throws_ok($$insert into public.credentials (user_id, type, title, issuer_name, verification_code, payload, signature, key_id) values ('30000000-0000-0000-0000-00000000000a','org_attestation','{}','me','FAKE-CODE-0002','{}','s','k')$$, '42501', null, 'users cannot mint credentials');
select throws_ok($$update public.credentials set status = 'revoked'$$, '42501', null, 'owner cannot change credential status');
select lives_ok($$update public.credentials set is_public = false$$, 'owner can hide a credential');
select throws_ok($$update public.profiles set handle = 'admin' where id = '30000000-0000-0000-0000-00000000000a'$$, 'P0001', 'handle_reserved', 'reserved handles are rejected');
select throws_ok($$select public.endorse_skill('30000000-0000-0000-0000-00000000000a', (select id from public.skills where slug='welding'), null)$$, 'P0001', 'cannot_endorse_self', 'no self-endorsement');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"30000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select is((select count(*)::int from public.experiences), 0, 'B cannot see A''s experience');
select is((select count(*)::int from public.credentials), 0, 'B cannot see A''s credentials');
select lives_ok($$select public.endorse_skill('30000000-0000-0000-0000-00000000000a', (select id from public.skills where slug='welding'), 'Great')$$, 'B endorses A');
select throws_ok($$select public.endorse_skill('30000000-0000-0000-0000-00000000000a', (select id from public.skills where slug='welding'), 'again')$$, '23505', null, 'duplicate endorsement is rejected');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"30000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
select lives_ok($$select public.endorse_skill('30000000-0000-0000-0000-00000000000a', (select id from public.skills where slug='welding'), null)$$, 'C endorses A');
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"30000000-0000-0000-0000-00000000000d","role":"authenticated"}', true);
select lives_ok($$select public.endorse_skill('30000000-0000-0000-0000-00000000000a', (select id from public.skills where slug='welding'), null)$$, 'D endorses A');
select throws_ok($$select public.endorse_skill('30000000-0000-0000-0000-00000000000b', (select id from public.skills where slug='welding'), null)$$, 'P0001', 'not_found', 'cannot endorse a skill the person does not hold / private profile');
reset role;
select is((select source::text || ':' || endorsement_count from public.user_skills where user_id = '30000000-0000-0000-0000-00000000000a'), 'endorsement:3', '3 endorsements upgrade the evidence source');

-- admin -------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"30000000-0000-0000-0000-00000000000e","role":"authenticated"}', true);
select lives_ok($$select public.revoke_credential('CRR-TEST-0001', 'Issued in error')$$, 'admin revokes a credential');
reset role;
select is((select status::text from public.verify_credential('CRR-TEST-0001')), 'revoked', 'revoked credentials verify as revoked');

select * from finish();
rollback;
