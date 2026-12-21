-- pgTAP: partner catalogue is public read-only, external certificates are private to their owner
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

insert into auth.users (id, aud, role, email) values
  ('a1000000-0000-0000-0000-00000000000a', 'authenticated', 'authenticated', 'p1@t.local'),
  ('a1000000-0000-0000-0000-00000000000b', 'authenticated', 'authenticated', 'p2@t.local');
insert into public.partner_courses (provider, slug, url, title) values
  ('acadexxa', 'pgtap-course-1-foundations', 'https://app.acadexxa.online/courses/pgtap-course-1-foundations', 'Pgtap course'),
  ('acadexxa', 'pgtap-retired-1-foundations', 'https://app.acadexxa.online/courses/pgtap-retired-1-foundations', 'Retired');
update public.partner_courses set active = false where slug = 'pgtap-retired-1-foundations';

set local role anon;
select is((select count(*)::int from public.partner_courses where slug like 'pgtap-%'), 1, 'anon reads active partner courses only');
select throws_ok($$insert into public.partner_courses (provider, slug, url, title) values ('acadexxa','x-1-y','https://a.b/c','Title')$$, '42501', null, 'clients cannot write the catalogue');

reset role;
select set_config('request.jwt.claims', '{"sub":"a1000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
select lives_ok($$insert into public.external_certificates (user_id, provider, code, title) values ('a1000000-0000-0000-0000-00000000000a','acadexxa','ACADEXXA-1234-ABCD','Python')$$, 'owner declares a certificate');
select throws_ok($$insert into public.external_certificates (user_id, provider, code, title) values ('a1000000-0000-0000-0000-00000000000b','acadexxa','ACADEXXA-9999-ABCD','Fake')$$, '42501', null, 'cannot declare for someone else');
select throws_ok($$insert into public.external_certificates (user_id, provider, code, title) values ('a1000000-0000-0000-0000-00000000000a','acadexxa','bad code','Python')$$, '23514', null, 'code format is enforced');

reset role;
select set_config('request.jwt.claims', '{"sub":"a1000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.external_certificates), 0, 'other users cannot read it');
reset role;
select set_config('request.jwt.claims', '{"sub":"a1000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.external_certificates), 1, 'owner reads own certificates');

select * from finish();
rollback;
