-- pgTAP: data export
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

insert into auth.users (id, aud, role, email) values
  ('c0000000-0000-0000-0000-00000000000a', 'authenticated', 'authenticated', 'exp@t.local');
update public.profiles set full_name = 'Export Me' where id = 'c0000000-0000-0000-0000-00000000000a';

select throws_ok($$select public.export_my_data()$$, '42501', null, 'anonymous sessions cannot export');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"c0000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select is((public.export_my_data() -> 'profile' ->> 'full_name'), 'Export Me', 'the export contains the profile');
select is(public.export_my_data() -> 'profile' ? 'embedding', false, 'embeddings are left out');
select is(jsonb_typeof(public.export_my_data() -> 'applications'), 'array', 'collections are arrays');
select throws_ok($$select public.export_my_data()$$, 'P0001', null, 'the fourth export in a day is refused');
select is((select count(*)::int from public.data_exports), 3, 'users see their own export log only');
select * from finish();
rollback;
