-- pgTAP: partner listings and admin control of partner courses
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

insert into auth.users (id, aud, role, email) values
  ('c1000000-0000-0000-0000-00000000000a', 'authenticated', 'authenticated', 'pl-adm@t.local'),
  ('c1000000-0000-0000-0000-00000000000b', 'authenticated', 'authenticated', 'pl-usr@t.local');
insert into public.platform_roles (user_id, role) values ('c1000000-0000-0000-0000-00000000000a', 'admin');
insert into public.partner_listings (provider, kind, slug, url, title, source) values
  ('onevillage', 'service', 'pgtap-live', 'https://www.onevillage.site/p/pgtap-live', 'Live provider', 'sync'),
  ('onevillage', 'job', 'pgtap-old', 'https://www.onevillage.site/p/pgtap-old', 'Expired job', 'admin');
update public.partner_listings set closes_on = current_date - 1 where slug = 'pgtap-old';
insert into public.partner_courses (provider, slug, url, title, hidden) values
  ('acadexxa', 'pgtap-hidden-1-foundations', 'https://app.acadexxa.online/courses/pgtap-hidden-1-foundations', 'Hidden', true);

set local role anon;
select is((select count(*)::int from public.partner_listings where slug like 'pgtap-%'), 1, 'anon sees live listings only');
select is((select count(*)::int from public.partner_courses where slug like 'pgtap-hidden%'), 0, 'hidden partner courses are not public');
select throws_ok($$insert into public.partner_listings (provider, kind, slug, url, title, source) values ('onevillage','job','x1','https://a.b/c','Title','admin')$$, '42501', null, 'anon cannot write listings');

reset role;
select set_config('request.jwt.claims', '{"sub":"c1000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$insert into public.partner_listings (provider, kind, slug, url, title, source, created_by) values ('onevillage','job','x2','https://a.b/c','Title','admin','c1000000-0000-0000-0000-00000000000b')$$, '42501', null, 'normal users cannot post partner jobs');
select throws_ok($$select public.admin_partner_stats()$$, '42501', null, 'normal users cannot read partner stats');

reset role;
select set_config('request.jwt.claims', '{"sub":"c1000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
select lives_ok($$insert into public.partner_listings (provider, kind, slug, url, title, source, created_by, employer, city, job_type) values ('onevillage','job','pgtap-new','https://www.onevillage.site/p/pgtap-new','Driver','admin','c1000000-0000-0000-0000-00000000000a','Acme','Douala','full_time')$$, 'admin posts a partner job');
select throws_ok($$insert into public.partner_listings (provider, kind, slug, url, title, source, created_by) values ('onevillage','job','pgtap-http','http://insecure.example/x','Bad','admin','c1000000-0000-0000-0000-00000000000a')$$, '23514', null, 'only https links are accepted');
select is((select count(*)::int from public.partner_listings where slug like 'pgtap-%'), 3, 'admin sees expired and live rows');
select lives_ok($$update public.partner_courses set hidden = false where slug = 'pgtap-hidden-1-foundations'$$, 'admin can unhide a course');
select ok((public.admin_partner_stats() ->> 'jobs')::int >= 1, 'admin reads partner stats');
delete from public.partner_listings where slug = 'pgtap-live';
select is((select count(*)::int from public.partner_listings where slug = 'pgtap-live'), 1, 'synced rows cannot be deleted, only hidden');

select * from finish();
rollback;
