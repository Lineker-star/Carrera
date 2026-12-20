-- pgTAP: academy (courses, lessons, quizzes, enrollment, review workflow, cohorts)
begin;
create extension if not exists pgtap with schema extensions;
select plan(32);

insert into auth.users (id, aud, role, email) values
  ('40000000-0000-0000-0000-00000000000a', 'authenticated', 'authenticated', 'inst@t.local'),
  ('40000000-0000-0000-0000-00000000000b', 'authenticated', 'authenticated', 'learner@t.local'),
  ('40000000-0000-0000-0000-00000000000c', 'authenticated', 'authenticated', 'other@t.local'),
  ('40000000-0000-0000-0000-00000000000d', 'authenticated', 'authenticated', 'mod@t.local');
insert into public.platform_roles (user_id, role) values ('40000000-0000-0000-0000-00000000000d', 'moderator');

-- fixture as superuser: one draft course with a text lesson and a quiz lesson
insert into public.courses (id, instructor_id, slug, title, description, status, published_at)
values ('50000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-00000000000a', 'test-course', 'Test course',
        'A long enough description to pass the review gate for this fixture course.', 'draft', null);
insert into public.course_modules (id, course_id, position, title) values ('51000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', 0, 'M1');
insert into public.lessons (id, module_id, position, type, title, content) values
  ('52000000-0000-0000-0000-000000000001', '51000000-0000-0000-0000-000000000001', 0, 'text', 'Intro', '{"body":"hi"}'),
  ('52000000-0000-0000-0000-000000000002', '51000000-0000-0000-0000-000000000001', 1, 'quiz', 'Quiz', '{}');
insert into public.quizzes (id, lesson_id, pass_mark, max_attempts) values ('53000000-0000-0000-0000-000000000001', '52000000-0000-0000-0000-000000000002', 70, 2);
insert into public.quiz_questions (id, quiz_id, position, kind, prompt, options) values
  ('54000000-0000-0000-0000-000000000001', '53000000-0000-0000-0000-000000000001', 0, 'single', 'Q1', '[{"id":"a","text":"A"},{"id":"b","text":"B"}]'),
  ('54000000-0000-0000-0000-000000000002', '53000000-0000-0000-0000-000000000001', 1, 'short', 'Q2', '[]');
insert into public.quiz_answer_keys (question_id, answer) values
  ('54000000-0000-0000-0000-000000000001', '"b"'), ('54000000-0000-0000-0000-000000000002', '["électricité"]');

-- anon -------------------------------------------------------------------
set local role anon;
select is((select count(*)::int from public.courses where slug = 'test-course'), 0, 'anon cannot see draft courses');
select throws_ok($$select * from public.lessons$$, '42501', null, 'anon cannot read lessons');
select throws_ok($$select * from public.quiz_answer_keys$$, '42501', null, 'anon cannot read answer keys');
reset role;

-- instructor -----------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"40000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select is((select count(*)::int from public.courses where slug = 'test-course'), 1, 'instructor sees own draft');
select is((select count(*)::int from public.quiz_answer_keys), 2, 'instructor reads answer keys');
select throws_ok($$update public.courses set status = 'published'$$, '42501', null, 'instructor cannot publish directly');
select lives_ok($$update public.courses set subtitle = 'Sub'$$, 'instructor edits own course');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"40000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select lives_ok($$select public.submit_course_for_review('50000000-0000-0000-0000-000000000001')$$, 'instructor submits for review');
select is((select status::text from public.courses where slug = 'test-course'), 'in_review', 'course is in review');
reset role;

-- other instructor ------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"40000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
select is((select count(*)::int from public.courses where slug = 'test-course'), 0, 'other users cannot see an in-review course');
select throws_ok($$select public.review_course('50000000-0000-0000-0000-000000000001', true, null)$$, '42501', null, 'non-staff cannot review');
reset role;

-- moderator approves ------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"40000000-0000-0000-0000-00000000000d","role":"authenticated"}', true);
select lives_ok($$select public.review_course('50000000-0000-0000-0000-000000000001', true, 'ok')$$, 'moderator approves');
reset role;
select is((select status::text from public.courses where slug = 'test-course'), 'published', 'course is published');
select is((select count(*)::int from public.audit_logs where action = 'course.approved' and target_id = '50000000-0000-0000-0000-000000000001'), 1, 'approval is audited');

-- learner ------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"40000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select is((select count(*)::int from public.courses where slug = 'test-course'), 1, 'learner sees the published course');
select is((select count(*)::int from public.lessons), 0, 'learner cannot read lessons before enrolling');
select throws_ok($$select public.submit_quiz_attempt('53000000-0000-0000-0000-000000000001', '{}')$$, '42501', null, 'cannot take a quiz without enrolling');
select lives_ok($$select public.enroll_in_course('50000000-0000-0000-0000-000000000001')$$, 'learner enrolls in a free course');
select is((select count(*)::int from public.lessons), 2, 'enrolled learner reads lessons');
select is((select count(*)::int from public.quiz_questions), 2, 'enrolled learner reads questions');
select is((select count(*)::int from public.quiz_answer_keys), 0, 'learner cannot read answer keys');
select throws_ok($$select answer from public.quiz_questions$$, '42703', null, 'answers are not a question column');
select throws_ok($$select public.complete_lesson('52000000-0000-0000-0000-000000000002')$$, 'P0001', 'lesson_requires_submission', 'quizzes cannot be completed manually');
select is((public.complete_lesson('52000000-0000-0000-0000-000000000001') ->> 'progress_pct')::int, 50, 'completing a lesson updates progress');
select is((public.submit_quiz_attempt('53000000-0000-0000-0000-000000000001',
   '{"54000000-0000-0000-0000-000000000001":"a","54000000-0000-0000-0000-000000000002":"electricite"}') ->> 'passed')::boolean, false, 'a failing attempt does not complete the lesson');
select is((public.submit_quiz_attempt('53000000-0000-0000-0000-000000000001',
   '{"54000000-0000-0000-0000-000000000001":"b","54000000-0000-0000-0000-000000000002":"Electricité "}') -> 'progress' ->> 'completed_now')::boolean, true, 'passing completes the course (accent/case-insensitive short answer)');
select throws_ok($$select public.submit_quiz_attempt('53000000-0000-0000-0000-000000000001', '{}')$$, 'P0001', 'attempts_exhausted', 'attempts are limited');
select lives_ok($$insert into public.course_reviews (course_id, user_id, rating) values ('50000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-00000000000b',5)$$, 'enrolled learner can review');
reset role;
select is((select rating_count::text || ':' || rating_avg::text from public.courses where slug = 'test-course'), '1:5.00', 'rating aggregates update');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"40000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
select throws_ok($$insert into public.course_reviews (course_id, user_id, rating) values ('50000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-00000000000c',1)$$, '42501', null, 'non-enrolled users cannot review');
reset role;

-- regression: INSERT … RETURNING must work for the owner (select policy cannot rely on a function reading the new row)
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"40000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select lives_ok($$with c as (insert into public.courses (instructor_id, slug, title, language) values ('40000000-0000-0000-0000-00000000000a', 'returning-test', 'Returning', 'en') returning id) select id from c$$, 'insert … returning on a new course works for its owner');
select lives_ok($$with l as (insert into public.lessons (module_id, position, type, title) select id, 99, 'text', 'Ret' from public.course_modules limit 1 returning id) select id from l$$, 'insert … returning on a new lesson works for staff');
reset role;

select * from finish();
rollback;
