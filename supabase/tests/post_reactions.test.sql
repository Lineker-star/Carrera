-- pgTAP: reactions switch and toggle off, and counts are reported per type
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

insert into auth.users (id, aud, role, email) values
  ('a4000000-0000-0000-0000-00000000000a', 'authenticated', 'authenticated', 'x1@t.local'),
  ('a4000000-0000-0000-0000-00000000000b', 'authenticated', 'authenticated', 'x2@t.local');
insert into public.posts (id, author_id, body) values
  ('a4000000-0000-0000-0000-0000000000f1', 'a4000000-0000-0000-0000-00000000000b', 'Hello network');

select set_config('request.jwt.claims', '{"sub":"a4000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
select is(public.react_post('a4000000-0000-0000-0000-0000000000f1', 'celebrate'), 'celebrate', 'sets a reaction');
select is(public.react_post('a4000000-0000-0000-0000-0000000000f1', 'insightful'), 'insightful', 'switches reaction');
select is(public.post_reactions(array['a4000000-0000-0000-0000-0000000000f1']::uuid[]) -> 0 -> 'counts' ->> 'insightful', '1', 'counts per type');
select throws_ok($$select public.react_post('a4000000-0000-0000-0000-0000000000f1', 'angry')$$, '23514', null, 'unknown reaction rejected');
select is(public.react_post('a4000000-0000-0000-0000-0000000000f1', 'insightful'), null, 'same reaction removes it');
reset role;
set local role anon;
select throws_ok($$select public.react_post('a4000000-0000-0000-0000-0000000000f1', 'like')$$, '42501', null, 'anon cannot react');
select * from finish();
rollback;
