-- pgTAP: JobLink + ATS (moderation, risk scoring, apply, pipeline privacy, reports, talent, alerts)
begin;
create extension if not exists pgtap with schema extensions;
select plan(42);

-- users: a recruiter (verified org), a recruiter (unverified org), two candidates, a moderator
insert into auth.users (id, aud, role, email) values
  ('60000000-0000-0000-0000-00000000000a', 'authenticated', 'authenticated', 'rec1@t.local'),
  ('60000000-0000-0000-0000-00000000000b', 'authenticated', 'authenticated', 'rec2@t.local'),
  ('60000000-0000-0000-0000-00000000000c', 'authenticated', 'authenticated', 'cand1@t.local'),
  ('60000000-0000-0000-0000-00000000000d', 'authenticated', 'authenticated', 'cand2@t.local'),
  ('60000000-0000-0000-0000-00000000000e', 'authenticated', 'authenticated', 'mod@t.local');
insert into public.platform_roles (user_id, role) values ('60000000-0000-0000-0000-00000000000e', 'moderator');
update public.profiles set onboarding_step = 6, full_name = 'Cand One', city = 'Douala', open_to_work = true,
       headline = 'Welder', visibility = '{"profile":"public"}'::jsonb where id = '60000000-0000-0000-0000-00000000000c';
update public.profiles set onboarding_step = 6, full_name = 'Cand Two', city = 'Yaoundé' where id = '60000000-0000-0000-0000-00000000000d';

insert into public.organizations (id, type, name, slug, verification, verified_at) values
  ('61000000-0000-0000-0000-000000000001', 'company', 'Verified Co', 'verified-co', 'verified', now()),
  ('61000000-0000-0000-0000-000000000002', 'company', 'New Co', 'new-co', 'unverified', null);
insert into public.organization_members (org_id, user_id, role) values
  ('61000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-00000000000a', 'owner'),
  ('61000000-0000-0000-0000-000000000002', '60000000-0000-0000-0000-00000000000b', 'owner');

insert into public.user_skills (user_id, skill_id, level)
  select '60000000-0000-0000-0000-00000000000c', id, 4 from public.skills order by slug limit 2;

-- fixture jobs as superuser (the trigger scores them)
insert into public.jobs (id, org_id, posted_by, title, description, city, status, published_at, expires_at) values
  ('62000000-0000-0000-0000-000000000001', '61000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-00000000000a',
   'Senior welder', 'We are looking for an experienced welder to join our workshop in Douala. Safety first, steady hours.', 'Douala', 'published', now(), now() + interval '30 days'),
  ('62000000-0000-0000-0000-000000000002', '61000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-00000000000a',
   'Draft job', 'A draft job with a long enough description for the submission gate to pass without trouble.', 'Douala', 'draft', null, null),
  ('62000000-0000-0000-0000-000000000003', '61000000-0000-0000-0000-000000000002', '60000000-0000-0000-0000-00000000000b',
   'Scammy job', 'Great pay! You must pay a registration fee via Western Union before we start. Contact boss@gmail.com.', 'Douala', 'draft', null, null);
insert into public.job_skills (job_id, skill_id, required, min_level)
  select '62000000-0000-0000-0000-000000000001', id, true, 3 from public.skills order by slug limit 3;
insert into public.applications (id, job_id, applicant_id, status) values
  ('63000000-0000-0000-0000-000000000001', '62000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-00000000000d', 'applied');

select is((select risk_score from public.jobs where id = '62000000-0000-0000-0000-000000000003') >= 60, true, 'scam signals raise the risk score');
select ok((select 'asks_payment' = any (risk_flags) and 'personal_email' = any (risk_flags) from public.jobs where id = '62000000-0000-0000-0000-000000000003'), 'risk flags name the signals');

-- anon -------------------------------------------------------------------------
set local role anon;
select is((select count(*)::int from public.jobs), 1, 'anon sees only published jobs');
select throws_ok($$select risk_score from public.jobs$$, '42501', null, 'anon cannot read risk columns');
select is((select count(*)::int from public.search_jobs('welder')), 1, 'anon can search published jobs');
select is((select get_public_job('62000000-0000-0000-0000-000000000002') is null), true, 'anon cannot open a draft job');
select throws_ok($$select * from public.applications$$, '42501', null, 'anon cannot read applications');
reset role;

-- recruiter of the verified org --------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"60000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select is((select count(*)::int from public.jobs), 2, 'recruiter sees own published + draft jobs');
select is((select public.submit_job('62000000-0000-0000-0000-000000000002')::text), 'published', 'clean job of a verified org publishes immediately');
select throws_ok($$update public.jobs set status = 'published' where id = '62000000-0000-0000-0000-000000000003'$$, '42501', null, 'recruiters cannot set status directly');
select is((select count(*)::int from public.job_applications('62000000-0000-0000-0000-000000000001')), 1, 'recruiter sees the applicant list');
select lives_ok($$select public.rate_application('63000000-0000-0000-0000-000000000001', 4)$$, 'recruiter rates an application');
select lives_ok($$select public.add_application_note('63000000-0000-0000-0000-000000000001', 'Strong welds')$$, 'recruiter adds a private note');
select lives_ok($$select public.move_application('63000000-0000-0000-0000-000000000001', 'screening', 'Looks good')$$, 'recruiter moves the application');
select lives_ok($$select public.schedule_interview('63000000-0000-0000-0000-000000000001', now() + interval '3 days', 30, 'video', 'https://meet.example/x', '{}')$$, 'recruiter schedules an interview');
select is((select status::text from public.applications where id = '63000000-0000-0000-0000-000000000001'), 'interview', 'scheduling moves screening to interview');
select ok((select (public.get_candidate('63000000-0000-0000-0000-000000000001') -> 'profile' ->> 'full_name') = 'Cand Two'), 'recruiter reads the candidate passport');
select throws_ok($$select public.search_talent('61000000-0000-0000-0000-000000000002')$$, '42501', null, 'recruiter cannot search talent for another org');
select is((select count(*)::int from public.search_talent('61000000-0000-0000-0000-000000000001')), 1, 'talent search returns only opted-in users');
select lives_ok($$select public.invite_candidate('62000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-00000000000c')$$, 'verified org invites an opted-in candidate');
reset role;

-- recruiter of the unverified org -------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"60000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select is((select public.submit_job('62000000-0000-0000-0000-000000000003')::text), 'pending_review', 'unverified org jobs go to moderation');
select throws_ok($$select * from public.job_applications('62000000-0000-0000-0000-000000000001')$$, '42501', null, 'other orgs cannot read applicants');
select throws_ok($$select public.search_talent('61000000-0000-0000-0000-000000000002')$$, 'P0001', null, 'unverified org cannot use talent search');
select is((select count(*)::int from public.applications), 0, 'other orgs see no applications');
reset role;

-- moderator -----------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"60000000-0000-0000-0000-00000000000e","role":"authenticated"}', true);
select is((select count(*)::int from public.moderation_queue()), 1, 'moderation queue lists the pending job');
select throws_ok($$select public.review_job('62000000-0000-0000-0000-000000000003', false, null)$$, 'P0001', null, 'rejection needs notes');
select lives_ok($$select public.review_job('62000000-0000-0000-0000-000000000003', false, 'Looks like a scam')$$, 'moderator rejects the job');
select is((select status::text from public.jobs where id = '62000000-0000-0000-0000-000000000003'), 'rejected', 'job is rejected');
select is((select count(*)::int from public.applications), 0, 'moderators cannot read applications');
reset role;

-- candidate 1: apply, privacy ---------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"60000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
select lives_ok($$select public.apply_to_job('62000000-0000-0000-0000-000000000001', 'Hello', null, '[]')$$, 'candidate applies');
select throws_ok($$select public.apply_to_job('62000000-0000-0000-0000-000000000001', 'Again', null, '[]')$$, 'P0001', null, 'cannot apply twice');
select is((select count(*)::int from public.applications), 1, 'candidate sees only their own application');
select is((select count(*)::int from public.application_events where kind = 'note'), 0, 'candidate cannot see internal notes');
select is((select count(*)::int from public.application_reviews), 0, 'candidate cannot see ratings');
select throws_ok($$select public.get_candidate((select id from public.applications limit 1))$$, '42501', null, 'candidate cannot open the recruiter view');
select ok((select match_score is not null from public.applications limit 1), 'application stores a match score');
select is((select count(*)::int from public.notifications where kind = 'job.invite'), 1, 'candidate received the talent invite');
select lives_ok($$select public.report_target('job', '62000000-0000-0000-0000-000000000001', 'scam', 'asked me for money')$$, 'candidate reports a job');
select throws_ok($$select public.report_target('job', '62000000-0000-0000-0000-000000000001', 'scam', null)$$, 'P0001', null, 'duplicate reports are rejected');
reset role;

-- candidate 2 (applicant of the fixture): sees only own timeline ---------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"60000000-0000-0000-0000-00000000000d","role":"authenticated"}', true);
select is((select count(*)::int from public.application_events where kind = 'note'), 0, 'applicant cannot see notes on own application');
select ok((select count(*) from public.notifications where kind = 'application.status') >= 1, 'applicant was notified of the status change');
select is((select count(*)::int from public.interviews), 1, 'applicant sees their interview');
reset role;

select * from finish();
rollback;
