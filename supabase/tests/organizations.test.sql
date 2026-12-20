-- pgTAP: organizations, members, invites, verification, audit_logs, storage
begin;
create extension if not exists pgtap with schema extensions;
select plan(60);

insert into auth.users (id, aud, role, email, phone) values
  ('10000000-0000-0000-0000-00000000000a', 'authenticated', 'authenticated', 'owner@test.local', null),
  ('10000000-0000-0000-0000-00000000000b', 'authenticated', 'authenticated', 'admin-member@test.local', null),
  ('10000000-0000-0000-0000-00000000000c', 'authenticated', 'authenticated', 'outsider@test.local', null),
  ('10000000-0000-0000-0000-00000000000d', 'authenticated', 'authenticated', 'invitee@test.local', null),
  ('10000000-0000-0000-0000-00000000000e', 'authenticated', 'authenticated', 'mod@test.local', null),
  ('10000000-0000-0000-0000-00000000000f', 'authenticated', 'authenticated', 'admin@test.local', null),
  ('10000000-0000-0000-0000-000000000010', 'authenticated', 'authenticated', null, '237699000077');
insert into public.platform_roles (user_id, role) values
  ('10000000-0000-0000-0000-00000000000e', 'moderator'),
  ('10000000-0000-0000-0000-00000000000f', 'admin');

-- A creates an org -----------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select lives_ok($$select public.create_organization('Société Générale Étoile', 'company', 'CM', 'Douala')$$, 'A can create an organization');
select is((select slug::text from public.organizations), 'societe-generale-etoile', 'slug is derived from the name (accent-free)');
select is((select role::text from public.organization_members), 'owner', 'creator becomes owner');
select is((select verification::text from public.organizations), 'unverified', 'new orgs are unverified');
select lives_ok($$select public.create_organization('Société Générale Étoile', 'company')$$, 'duplicate names get a unique slug');
select is((select count(*)::int from public.organizations where slug::text = 'societe-generale-etoile-2'), 1, 'slug collision suffix');
select throws_ok($$insert into public.organizations (type, name, slug) values ('company', 'Direct Insert', 'direct-insert')$$,
  '42501', null, 'organizations cannot be inserted directly');
select lives_ok($$update public.organizations set description = 'We build things' where slug = 'societe-generale-etoile'$$, 'owner can edit description');
select throws_ok($$update public.organizations set verification = 'verified' where slug = 'societe-generale-etoile'$$,
  '42501', null, 'owner cannot self-verify');
select throws_ok($$update public.organizations set slug = 'hijack' where slug = 'societe-generale-etoile'$$,
  '42501', null, 'slug is not editable');
reset role;

create temp table t_org as select id from public.organizations where slug = 'societe-generale-etoile';
grant select on t_org to authenticated, anon;
insert into public.organization_members (org_id, user_id, role)
  select id, '10000000-0000-0000-0000-00000000000b', 'admin' from t_org;
insert into public.organization_invites (org_id, email, role, token, invited_by)
  select id, 'invitee@test.local', 'recruiter', 'tok-email', '10000000-0000-0000-0000-00000000000a' from t_org;
insert into public.organization_invites (org_id, phone, role, token, invited_by, expires_at)
  select id, '+237699000077', 'member', 'tok-expired', '10000000-0000-0000-0000-00000000000a', now() - interval '1 hour' from t_org;

-- outsider C ------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
select is((select count(*)::int from public.organizations), 0, 'outsider cannot see unverified orgs');
select is((select count(*)::int from public.organization_members), 0, 'outsider cannot see members');
select is((select count(*)::int from public.organization_invites), 0, 'outsider cannot see invites (tokens)');
select results_eq($$with u as (update public.organizations set name = 'Pwned' returning 1) select count(*)::int from u$$, $$values (0)$$, 'outsider cannot update orgs');
select throws_ok($$insert into public.organization_members (org_id, user_id, role) select id, '10000000-0000-0000-0000-00000000000c', 'owner' from t_org$$,
  '42501', null, 'outsider cannot add themselves as member');
select throws_ok($$insert into public.organization_invites (org_id, email, role, invited_by) select id, 'x@y.z', 'member', '10000000-0000-0000-0000-00000000000c' from t_org$$,
  '42501', null, 'outsider cannot create invites');
reset role;
set local role anon;
select throws_ok($$select * from public.organization_members$$, '42501', null, 'anon cannot read members');
select is((select count(*)::int from public.organizations), 0, 'anon cannot see unverified orgs');
reset role;

-- admin-member B -------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select is((select count(*)::int from public.organization_members), 2, 'member sees the org roster');
select lives_ok($$insert into public.organization_invites (org_id, email, role, invited_by) select id, 'new@test.local', 'recruiter', '10000000-0000-0000-0000-00000000000b' from t_org$$,
  'admin can invite a recruiter');
select throws_ok($$insert into public.organization_invites (org_id, email, role, invited_by) select id, 'z@test.local', 'admin', '10000000-0000-0000-0000-00000000000b' from t_org$$,
  '42501', null, 'admin cannot invite another admin');
select throws_ok($$insert into public.organization_invites (org_id, email, role, invited_by) select id, 'z@test.local', 'owner', '10000000-0000-0000-0000-00000000000b' from t_org$$,
  '42501', null, 'admins cannot invite owners');
select throws_ok($$delete from public.organization_members where role = 'owner'$$, 'P0001', 'only_owner_can_change_owner', 'admin cannot remove an owner');
select throws_ok($$update public.organization_members set role = 'owner' where user_id = '10000000-0000-0000-0000-00000000000b'$$,
  'P0001', 'only_owner_can_change_owner', 'admin cannot promote themselves to owner');
reset role;

-- invite acceptance -------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
select throws_ok($$select public.accept_org_invite('tok-email')$$, 'P0001', 'invite_mismatch', 'wrong user cannot accept an invite');
select throws_ok($$select public.accept_org_invite('nope')$$, 'P0001', 'invite_not_found', 'unknown token rejected');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-00000000000d","role":"authenticated"}', true);
select is((select valid from public.get_invite_preview('tok-email')), true, 'invite preview is valid');
select is(public.accept_org_invite('tok-email'), 'societe-generale-etoile', 'matching email accepts the invite');
select is((select role::text from public.organization_members where user_id = '10000000-0000-0000-0000-00000000000d'), 'recruiter', 'invitee has the invited role');
select throws_ok($$select public.accept_org_invite('tok-email')$$, 'P0001', 'invite_used', 'invite cannot be reused');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000010","role":"authenticated"}', true);
select throws_ok($$select public.accept_org_invite('tok-expired')$$, 'P0001', 'invite_expired', 'expired invites are rejected');
reset role;
update public.organization_invites set expires_at = now() + interval '1 day' where token = 'tok-expired';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000010","role":"authenticated"}', true);
select is(public.accept_org_invite('tok-expired'), 'societe-generale-etoile', 'phone invite matches auth phone (E.164 normalised)');
reset role;

-- owner rules ------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select throws_ok($$delete from public.organization_members where user_id = '10000000-0000-0000-0000-00000000000a'$$, 'P0001', 'last_owner', 'the last owner cannot leave');
select throws_ok($$update public.organization_members set role = 'admin' where user_id = '10000000-0000-0000-0000-00000000000a'$$, 'P0001', 'last_owner', 'the last owner cannot be demoted');
select lives_ok($$update public.organization_members set role = 'owner' where user_id = '10000000-0000-0000-0000-00000000000b'$$, 'owner can promote another owner');
select lives_ok($$delete from public.organization_members where user_id = '10000000-0000-0000-0000-00000000000a' and org_id = (select id from t_org)$$, 'an owner can leave once another owner exists');
reset role;

-- verification (B is now owner) ----------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select throws_ok($$select public.submit_verification_request((select id from t_org), array[(select id::text from t_org) || '/rccm.pdf'])$$,
  'P0001', 'registration_number_required', 'verification needs a registration number');
update public.organizations set registration_number = 'RC/DLA/2020/B/1234' where id = (select id from t_org);
select throws_ok($$select public.submit_verification_request((select id from t_org), array['someone-else/rccm.pdf'])$$,
  'P0001', 'invalid_document_path', 'documents must live under the org folder');
select lives_ok($$select public.submit_verification_request((select id from t_org), array[(select id::text from t_org) || '/rccm.pdf'])$$, 'owner submits a verification request');
select is((select verification::text from public.organizations where id = (select id from t_org)), 'pending', 'org becomes pending');
select throws_ok($$select public.submit_verification_request((select id from t_org), array[(select id::text from t_org) || '/b.pdf'])$$,
  'P0001', 'verification_not_allowed', 'cannot submit twice while pending');
select throws_ok($$select public.review_verification_request((select id from public.verification_requests limit 1), true, null)$$,
  '42501', null, 'org owner cannot review their own request');
reset role;
create temp table t_req as select id from public.verification_requests limit 1;
grant select on t_req to authenticated;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
select is((select count(*)::int from public.verification_requests), 0, 'outsider cannot see verification requests');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-00000000000e","role":"authenticated"}', true);
select is((select count(*)::int from public.verification_requests), 1, 'moderator sees the queue');
select throws_ok($$select public.review_verification_request((select id from t_req), false, '  ')$$, 'P0001', 'notes_required', 'rejection requires notes');
select lives_ok($$select public.review_verification_request((select id from t_req), true, 'RCCM checked')$$, 'moderator approves');
select is((select verification::text from public.organizations where id = (select id from t_org)), 'verified', 'org is verified');
select throws_ok($$select public.review_verification_request((select id from t_req), true, null)$$, 'P0001', 'request_not_pending', 'cannot review twice');
select is((select count(*)::int from public.audit_logs), 0, 'moderators cannot read audit logs');
reset role;

set local role anon;
select is((select count(*)::int from public.organizations), 1, 'anon can now see the verified org');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-00000000000f","role":"authenticated"}', true);
select is((select count(*)::int from public.audit_logs where action = 'org.verification.approved' and target_id::text = (select id::text from t_org)), 1, 'admin reads the audit log entry');
select throws_ok($$insert into public.audit_logs (action, target_type) values ('x','y')$$, '42501', null, 'audit logs are insert-only via functions');
select throws_ok($$delete from public.audit_logs$$, '42501', null, 'audit logs cannot be deleted');
reset role;

-- storage policies ----------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select lives_ok($$insert into storage.objects (bucket_id, name, owner) select 'verification-docs', id::text || '/extra.pdf', '10000000-0000-0000-0000-00000000000b' from t_org$$,
  'org owner can upload verification docs under the org folder');
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
select throws_ok($$insert into storage.objects (bucket_id, name, owner) select 'verification-docs', id::text || '/evil.pdf', '10000000-0000-0000-0000-00000000000c' from t_org$$,
  '42501', null, 'outsider cannot upload into an org folder');
select is((select count(*)::int from storage.objects where bucket_id = 'verification-docs'), 0, 'outsider cannot list verification docs');
reset role;

-- roster -----------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
select throws_ok($$select * from public.org_roster((select id from t_org))$$, '42501', null, 'outsider cannot read the roster');
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-00000000000d","role":"authenticated"}', true);
select is((select count(*)::int from public.org_roster((select id from t_org))), 3, 'a recruiter sees the roster');
select is((select count(contact)::int from public.org_roster((select id from t_org))), 0, 'recruiters do not see contact details');
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select cmp_ok((select count(contact)::int from public.org_roster((select id from t_org))), '>=', 1, 'owners see contact details');
reset role;

select * from finish();
rollback;
