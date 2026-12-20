-- pgTAP: AI usage quotas, call log privacy, admin summary, embedding queue, semantic helpers, vector matching
begin;
create extension if not exists pgtap with schema extensions;
select plan(25);

insert into auth.users (id, aud, role, email) values
  ('70000000-0000-0000-0000-00000000000a', 'authenticated', 'authenticated', 'ai1@t.local'),
  ('70000000-0000-0000-0000-00000000000b', 'authenticated', 'authenticated', 'ai2@t.local'),
  ('70000000-0000-0000-0000-00000000000c', 'authenticated', 'authenticated', 'aiadmin@t.local');
insert into public.platform_roles (user_id, role) values ('70000000-0000-0000-0000-00000000000c', 'admin');
update public.profiles set onboarding_step = 6, city = 'Douala', headline = 'Welder' where id = '70000000-0000-0000-0000-00000000000a';

-- quota (service role path) ------------------------------------------------------
select is((public.ai_consume_quota('70000000-0000-0000-0000-00000000000a') ->> 'ok')::boolean, true, 'first request is allowed');
update public.ai_usage_daily set messages = 29 where user_id = '70000000-0000-0000-0000-00000000000a';
select is((public.ai_consume_quota('70000000-0000-0000-0000-00000000000a') ->> 'ok')::boolean, true, 'request 30 is allowed');
select is((public.ai_consume_quota('70000000-0000-0000-0000-00000000000a') ->> 'ok')::boolean, false, 'request 31 is refused');
select is((select messages from public.ai_usage_daily where user_id = '70000000-0000-0000-0000-00000000000a'), 30, 'refused request is not counted');
select lives_ok($$select public.ai_record_call('70000000-0000-0000-0000-00000000000a', 'chat', 'mock', 100, 50, 1200, 340)$$, 'a call is logged');
select is((select cost_micro_usd from public.ai_usage_daily where user_id = '70000000-0000-0000-0000-00000000000a'), 1200::bigint, 'cost accumulates in the daily usage');
select is(public.ai_month_cost_micro() >= 1200, true, 'month cost sums daily usage');

-- clients ----------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"70000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select throws_ok($$select public.ai_consume_quota('70000000-0000-0000-0000-00000000000a')$$, '42501', null, 'clients cannot consume quota directly');
select throws_ok($$select public.ai_record_call('70000000-0000-0000-0000-00000000000a', 'chat', 'x', 1, 1, 1, 1)$$, '42501', null, 'clients cannot write the call log');
select throws_ok($$insert into public.ai_messages (user_id, feature) values ('70000000-0000-0000-0000-00000000000a', 'chat')$$, '42501', null, 'clients cannot insert into ai_messages');
select is((select count(*)::int from public.ai_messages), 1, 'users read their own call log');
select is((select (public.my_ai_quota() ->> 'used')::int), 30, 'my_ai_quota reports usage');
select throws_ok($$select public.ai_usage_summary(7)$$, '42501', null, 'non-admins cannot read the usage summary');
select throws_ok($$select public.claim_embedding_batch(5)$$, '42501', null, 'clients cannot claim the embedding queue');
insert into public.ai_conversations (user_id, title) values ('70000000-0000-0000-0000-00000000000a', 'Mine');
select is((select count(*)::int from public.ai_conversations), 1, 'users create and read their conversations');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"70000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select is((select count(*)::int from public.ai_conversations), 0, 'conversations are private');
select is((select count(*)::int from public.ai_messages), 0, 'call logs are private');
select is((select count(*)::int from public.ai_usage_daily), 0, 'usage rows are private');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"70000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
select is((select (public.ai_usage_summary(7) -> 'totals' ->> 'calls')::int) >= 1, true, 'admins read the usage summary');
reset role;

-- embeddings ------------------------------------------------------------------------
select is((select count(*)::int from public.embedding_queue where entity_type = 'profile' and entity_id = '70000000-0000-0000-0000-00000000000a'), 1, 'profile changes are queued for embedding');
select is((select count(*)::int from public.claim_embedding_batch(100) where entity_type = 'profile' and entity_id = '70000000-0000-0000-0000-00000000000a'), 1, 'service role claims queued rows');
select lives_ok($$select public.set_embedding('profile', '70000000-0000-0000-0000-00000000000a', (select ('[' || array_to_string(array_fill(0.01::float8, array[768]), ',') || ']')::extensions.vector))$$, 'embedding is stored');
select is((select count(*)::int from public.embedding_queue where entity_type = 'profile' and entity_id = '70000000-0000-0000-0000-00000000000a'), 0, 'storing an embedding clears the queue row');
select is((select (public.job_match(null, null)) is null), true, 'job_match of nothing is null');
select is((select position('vector' in public.embedding_source('profile', '70000000-0000-0000-0000-00000000000a'))), 0, 'profile embedding text carries no vector noise');

select * from finish();
rollback;
