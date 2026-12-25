-- pgTAP: new courses are announced once, to matching members, at most one per member per day
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

insert into auth.users (id, aud, role, email) values
  ('a7000000-0000-0000-0000-00000000000a', 'authenticated', 'authenticated', 'l1@t.local'),
  ('a7000000-0000-0000-0000-00000000000b', 'authenticated', 'authenticated', 'l2@t.local'),
  ('a7000000-0000-0000-0000-00000000000c', 'authenticated', 'authenticated', 'inst@t.local');
update public.profiles set goals = '{learn_skills}', locale = 'en' where id = 'a7000000-0000-0000-0000-00000000000a';
update public.profiles set goals = '{}' where id = 'a7000000-0000-0000-0000-00000000000b';

select is((public.notify_new_courses()), 0, 'nothing to announce at first');

insert into public.courses (instructor_id, slug, title, language, status, published_at)
values ('a7000000-0000-0000-0000-00000000000c', 'alert-course', 'Alert course', 'en', 'published', now());
select is(public.notify_new_courses(), 1, 'one member with a learning goal is told');
select is((select count(*)::int from public.notifications where kind = 'course.new' and user_id = 'a7000000-0000-0000-0000-00000000000a'), 1, 'the learner got it');
select is((select count(*)::int from public.notifications where kind = 'course.new' and user_id = 'a7000000-0000-0000-0000-00000000000b'), 0, 'a member without the goal did not');
select is(public.notify_new_courses(), 0, 'running again does not repeat it');

insert into public.courses (instructor_id, slug, title, language, status, published_at)
values ('a7000000-0000-0000-0000-00000000000c', 'alert-course-2', 'Second course', 'en', 'published', now());
select is(public.notify_new_courses(), 0, 'one course alert per member per day');
select * from finish();
rollback;
