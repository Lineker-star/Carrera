-- pgTAP: skills taxonomy, user_skills, documents, goals, completeness
begin;
create extension if not exists pgtap with schema extensions;
select plan(23);

insert into auth.users (id, aud, role, email, phone) values
  ('20000000-0000-0000-0000-00000000000a', 'authenticated', 'authenticated', 'a@test.local', null),
  ('20000000-0000-0000-0000-00000000000b', 'authenticated', 'authenticated', 'b@test.local', null),
  ('20000000-0000-0000-0000-00000000000c', 'authenticated', 'authenticated', 'admin@test.local', null);
insert into public.platform_roles (user_id, role) values ('20000000-0000-0000-0000-00000000000c', 'admin');

-- taxonomy ------------------------------------------------------------------
select cmp_ok((select count(*)::int from public.skills), '>=', 480, 'taxonomy has ~500 skills');
select cmp_ok((select count(*)::int from public.skill_categories), '>=', 30, 'taxonomy has 30+ categories');
select is((select count(*)::int from public.skills where name ->> 'en' is null or name ->> 'fr' is null), 0, 'every skill has EN and FR names');

set local role anon;
select cmp_ok((select count(*)::int from public.skills), '>=', 480, 'anon can read skills');
select is((select count(*)::int from public.search_skills('electricite', 10) where slug = 'auto-electrics'), 1,
  'search is accent-insensitive across FR names (electricite -> Électricité)');
select is((select slug from public.search_skills('soudure', 3) limit 1), 'welding', 'French query finds the English-slug skill');
select is((select count(*)::int from public.search_skills('x', 10)), 0, 'queries shorter than 2 chars return nothing');
select throws_ok($$insert into public.skills (slug, name) values ('hack', '{"en":"x","fr":"y"}')$$, '42501', null, 'anon cannot write skills');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"20000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select throws_ok($$insert into public.skills (slug, name) values ('hack', '{"en":"x","fr":"y"}')$$, '42501', null, 'non-admin cannot write skills (RLS)');

-- user_skills ------------------------------------------------------------------
select lives_ok($$insert into public.user_skills (user_id, skill_id, level) select '20000000-0000-0000-0000-00000000000a', id, 4 from public.skills where slug = 'welding'$$, 'A adds a self-declared skill');
select is((select source::text from public.user_skills), 'self', 'source is forced to self');
select throws_ok($$insert into public.user_skills (user_id, skill_id, source) select '20000000-0000-0000-0000-00000000000a', id, 'org_verified' from public.skills where slug = 'plumbing'$$,
  '42501', null, 'users cannot set the evidence source');
select throws_ok($$insert into public.user_skills (user_id, skill_id) select '20000000-0000-0000-0000-00000000000b', id from public.skills where slug = 'plumbing'$$,
  '42501', null, 'users cannot add skills for someone else');
select throws_ok($$update public.user_skills set endorsement_count = 99$$, '42501', null, 'users cannot edit endorsement counts');
select lives_ok($$update public.user_skills set level = 5$$, 'users can change their level');
select throws_ok($$update public.user_skills set level = 9$$, '23514', null, 'level is range-checked');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"20000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select is((select count(*)::int from public.user_skills), 0, 'B cannot see A''s skills');
reset role;

-- documents + goals + completeness ---------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"20000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select throws_ok($$insert into public.documents (user_id, kind, storage_path) values ('20000000-0000-0000-0000-00000000000a', 'cv', 'someone-else/cv.pdf')$$,
  '42501', null, 'document path must be inside the owner folder');
select lives_ok($$insert into public.documents (user_id, kind, storage_path, original_name) values ('20000000-0000-0000-0000-00000000000a', 'cv', '20000000-0000-0000-0000-00000000000a/cv.pdf', 'cv.pdf')$$, 'A registers a CV');
select throws_ok($$update public.profiles set goals = array['world_domination'] where id = '20000000-0000-0000-0000-00000000000a'$$, '23514', null, 'goals are constrained to known values');
select lives_ok($$update public.profiles set goals = array['find_job','learn_skills'], full_name = 'Ada', headline = 'Welder', city = 'Douala', region = 'Littoral', bio = 'Hi', onboarding_step = 6 where id = '20000000-0000-0000-0000-00000000000a'$$, 'A fills the profile');
select is((select completeness from public.profiles), 75, 'completeness counts every filled item except skills (needs 5)');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"20000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select is((select count(*)::int from public.documents), 0, 'B cannot see A''s documents');
reset role;

select * from finish();
rollback;
