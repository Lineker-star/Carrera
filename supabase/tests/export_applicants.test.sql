-- pgTAP: export of a job's applicants (0063)
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

insert into auth.users (id, aud, role, email)
select ('b9000000-0000-0000-0000-00000000000' || x)::uuid, 'authenticated', 'authenticated', 'exp' || x || '@t.local'
  from unnest(array['a', 'b', 'c', 'd', 'e', 'f']) x;
-- a: recruiter, b: owner of another org, c and d: applicants, e: withdrew, f: viewer-level member of the org
update public.profiles set full_name = 'Cand C', city = 'Douala', phone = '+237677000111', handle = 'exp-cand-c',
       visibility = '{"profile":"public"}'::jsonb where id = 'b9000000-0000-0000-0000-00000000000c';
update public.profiles set full_name = 'Cand D', handle = 'exp-cand-d', visibility = '{"profile":"private"}'::jsonb
 where id = 'b9000000-0000-0000-0000-00000000000d';
insert into public.organizations (id, type, name, slug) values
  ('b9100000-0000-0000-0000-000000000001', 'company', 'Export Co', 'export-co'),
  ('b9100000-0000-0000-0000-000000000002', 'company', 'Other Co', 'export-other-co');
insert into public.organization_members (org_id, user_id, role, accepted_at) values
  ('b9100000-0000-0000-0000-000000000001', 'b9000000-0000-0000-0000-00000000000a', 'recruiter', now()),
  ('b9100000-0000-0000-0000-000000000001', 'b9000000-0000-0000-0000-00000000000f', 'instructor', now()),
  ('b9100000-0000-0000-0000-000000000002', 'b9000000-0000-0000-0000-00000000000b', 'owner', now());
insert into public.jobs (id, org_id, posted_by, title, status) values
  ('b9200000-0000-0000-0000-000000000001', 'b9100000-0000-0000-0000-000000000001', 'b9000000-0000-0000-0000-00000000000a', 'Export job', 'published');
insert into public.applications (id, job_id, applicant_id, status, answers, created_at) values
  ('b9300000-0000-0000-0000-00000000000c', 'b9200000-0000-0000-0000-000000000001', 'b9000000-0000-0000-0000-00000000000c', 'applied',
   '[{"id":"q1","question":"Licence?","answer":"Yes"}]', now() - interval '2 days'),
  ('b9300000-0000-0000-0000-00000000000d', 'b9200000-0000-0000-0000-000000000001', 'b9000000-0000-0000-0000-00000000000d', 'screening', '[]', now() - interval '1 day'),
  ('b9300000-0000-0000-0000-00000000000e', 'b9200000-0000-0000-0000-000000000001', 'b9000000-0000-0000-0000-00000000000e', 'withdrawn', '[]', now());
insert into public.application_reviews (application_id, rating) values ('b9300000-0000-0000-0000-00000000000c', 4);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"b9000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
create temp table res as select public.export_job_applicants('b9200000-0000-0000-0000-000000000001') j;
select is((select jsonb_array_length(j) from res), 2, 'every applicant except the one who withdrew');
select is((select j -> 0 ->> 'full_name' from res), 'Cand C', 'oldest application first');
select is((select j -> 0 ->> 'phone' from res), '+237677000111', 'with the phone number the recruiter already sees');
select is((select j -> 0 -> 'answers' -> 0 ->> 'answer' from res), 'Yes', 'with the screening answers');
select is((select (j -> 0 ->> 'rating')::int from res), 4, 'with the team rating');
select is((select j -> 0 ->> 'handle' from res), 'exp-cand-c', 'public profiles have a link');
select is((select j -> 1 ->> 'handle' from res), null, 'private profiles do not');

select set_config('request.jwt.claims', '{"sub":"b9000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select throws_ok($$select public.export_job_applicants('b9200000-0000-0000-0000-000000000001')$$, '42501', null, 'other organisations are refused');
select set_config('request.jwt.claims', '{"sub":"b9000000-0000-0000-0000-00000000000f","role":"authenticated"}', true);
select throws_ok($$select public.export_job_applicants('b9200000-0000-0000-0000-000000000001')$$, '42501', null, 'members who do not recruit are refused');
select set_config('request.jwt.claims', '{"sub":"b9000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
select throws_ok($$select public.export_job_applicants('b9200000-0000-0000-0000-000000000001')$$, '42501', null, 'applicants are refused');
reset role;

select is((select array_agg((after ->> 'count')::int) from public.audit_logs where action = 'job.applicants_exported'
            and target_id = 'b9200000-0000-0000-0000-000000000001' and actor_id = 'b9000000-0000-0000-0000-00000000000a'),
  array[2], 'the export is in the audit log, once, with the number of people');
set local role anon;
select throws_ok($$select public.export_job_applicants('b9200000-0000-0000-0000-000000000001')$$, '42501', null, 'visitors cannot call it');
reset role;

select * from finish();
rollback;
