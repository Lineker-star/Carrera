-- pgTAP: orders, idempotent fulfilment, ledger balance, payouts, credits, RLS
begin;
create extension if not exists pgtap with schema extensions;
select plan(37);

insert into auth.users (id, aud, role, email) values
  ('80000000-0000-0000-0000-00000000000a', 'authenticated', 'authenticated', 'pi@t.local'),
  ('80000000-0000-0000-0000-00000000000b', 'authenticated', 'authenticated', 'pb@t.local'),
  ('80000000-0000-0000-0000-00000000000c', 'authenticated', 'authenticated', 'pf@t.local'),
  ('80000000-0000-0000-0000-00000000000d', 'authenticated', 'authenticated', 'po@t.local'),
  ('80000000-0000-0000-0000-00000000000e', 'authenticated', 'authenticated', 'px@t.local');
insert into public.platform_roles (user_id, role) values ('80000000-0000-0000-0000-00000000000c', 'finance');
insert into public.organizations (id, type, name, slug, verification, verified_at)
  values ('81000000-0000-0000-0000-000000000001', 'company', 'Pay Co', 'pay-co', 'verified', now());
insert into public.organization_members (org_id, user_id, role)
  values ('81000000-0000-0000-0000-000000000001', '80000000-0000-0000-0000-00000000000d', 'owner');
insert into public.courses (id, instructor_id, slug, title, description, status, published_at, price_minor)
values ('82000000-0000-0000-0000-000000000001', '80000000-0000-0000-0000-00000000000a', 'paid-course', 'Paid course',
        'A long enough description to pass the review gate for this fixture course.', 'published', now(), 10000);

select is((select active from public.products where code = 'course:82000000-0000-0000-0000-000000000001'), true, 'a priced course gets an active product');
update public.courses set price_minor = 12000 where id = '82000000-0000-0000-0000-000000000001';
select is((select price_minor from public.products where code = 'course:82000000-0000-0000-0000-000000000001'), 12000::bigint, 'the product follows the course price');

update public.feature_flags set enabled = false where key = 'payments_live';
-- buyer -----------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"80000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select throws_ok($$select public.create_order((select id from public.products where code = 'plus_monthly'), 'key-plus-0001')$$, 'P0001', 'payments_not_live', 'orders are refused while payments are not live');
reset role;
update public.feature_flags set enabled = true where key = 'payments_live';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"80000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select is((select amount_minor from public.create_order((select id from public.products where code = 'course:82000000-0000-0000-0000-000000000001'), 'key-course-01')), 12000::bigint, 'the amount is recomputed from the course');
select is((select id from public.create_order((select id from public.products where code = 'course:82000000-0000-0000-0000-000000000001'), 'key-course-01')),
          (select id from public.orders where idempotency_key = 'key-course-01'), 'the same idempotency key returns the same order');
select is((select count(*)::int from public.orders), 1, 'only one order exists for a repeated key');
select throws_ok($$select public.create_order((select id from public.products where code = 'job_pack_5'), 'key-pack-0001', '81000000-0000-0000-0000-000000000001')$$, '42501', null, 'non-members cannot buy a job pack for an org');
select throws_ok($$insert into public.orders (user_id, product_id, amount_minor, currency, idempotency_key) values ('80000000-0000-0000-0000-00000000000b', (select id from public.products limit 1), 1, 'XAF', 'forged-key-01')$$, '42501', null, 'clients cannot insert orders directly');
select throws_ok($$select public.fulfil_order((select id from public.orders limit 1))$$, '42501', null, 'clients cannot fulfil an order');
select throws_ok($$select public.fail_order((select id from public.orders limit 1), 'failed')$$, '42501', null, 'clients cannot fail an order');
reset role;

-- fulfilment (service role) ----------------------------------------------------------
select is((public.fulfil_order((select id from public.orders where idempotency_key = 'key-course-01'), 240) ->> 'already')::boolean, false, 'a paid course order is fulfilled');
select is((select count(*)::int from public.enrollments where user_id = '80000000-0000-0000-0000-00000000000b' and course_id = '82000000-0000-0000-0000-000000000001' and source = 'purchase'), 1, 'the buyer is enrolled');
select is((public.fulfil_order((select id from public.orders where idempotency_key = 'key-course-01'), 240) ->> 'already')::boolean, true, 'fulfilling twice is a no-op');
select is((select count(*)::int from public.ledger_entries where order_id = (select id from public.orders where idempotency_key = 'key-course-01')), 4, 'a duplicate fulfilment does not duplicate the ledger');
select is((select sum(amount_minor) filter (where direction = 'debit') = sum(amount_minor) filter (where direction = 'credit')
             from public.ledger_entries where order_id = (select id from public.orders where idempotency_key = 'key-course-01')), true, 'the order ledger balances');
select is((select amount_minor from public.ledger_entries where account = 'instructor:80000000-0000-0000-0000-00000000000a' limit 1), 8400::bigint, 'the instructor gets 70%');
select is((public.instructor_earnings('80000000-0000-0000-0000-00000000000a') ->> 'available')::bigint, 8400::bigint, 'earnings are available');

-- failure paths -------------------------------------------------------------------
insert into public.orders (id, user_id, product_id, amount_minor, currency, idempotency_key)
  values ('83000000-0000-0000-0000-000000000001', '80000000-0000-0000-0000-00000000000e', (select id from public.products where code = 'plus_monthly'), 2000, 'XAF', 'key-fail-0001');
select is((public.fail_order('83000000-0000-0000-0000-000000000001', 'cancelled', 'user') ->> 'changed')::boolean, true, 'a pending order can be cancelled');
select is((public.fail_order('83000000-0000-0000-0000-000000000001', 'failed') ->> 'changed')::boolean, false, 'a finished order is not changed again');
select is((public.fulfil_order('83000000-0000-0000-0000-000000000001', 0) ->> 'already')::boolean, false, 'a late success after cancellation still fulfils');
select is(public.has_plus('80000000-0000-0000-0000-00000000000e'), true, 'Plus is active after payment');
select is(public.ai_daily_limit('80000000-0000-0000-0000-00000000000e'), 300, 'Plus raises the AI daily limit');
select is(public.ai_daily_limit('80000000-0000-0000-0000-00000000000b'), 30, 'free users keep the standard AI limit');

-- job credits ---------------------------------------------------------------------
insert into public.orders (id, user_id, org_id, product_id, amount_minor, currency, idempotency_key)
  values ('83000000-0000-0000-0000-000000000002', '80000000-0000-0000-0000-00000000000d', '81000000-0000-0000-0000-000000000001',
          (select id from public.products where code = 'job_pack_5'), 15000, 'XAF', 'key-pack-0002');
select public.fulfil_order('83000000-0000-0000-0000-000000000002', 0);
select is((select balance from public.org_job_credits where org_id = '81000000-0000-0000-0000-000000000001'), 5, 'a job pack adds credits');

-- payouts -----------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"80000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select throws_ok($$select public.request_payout(9000, 'mtn_momo', '+237670000000')$$, 'P0001', 'insufficient_balance', 'a payout above the balance is refused');
select lives_ok($$select public.request_payout(5000, 'mtn_momo', '+237670000000')$$, 'a payout within the balance is accepted');
select is((public.my_earnings() ->> 'available')::bigint, 3400::bigint, 'a pending payout reduces the available balance');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"80000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select is((select count(*)::int from public.payouts), 0, 'other users cannot see payouts');
select throws_ok($$select public.decide_payout((select id from public.payouts where instructor_id = '80000000-0000-0000-0000-00000000000a'), 'approve')$$, '42501', null, 'non-finance users cannot decide payouts');
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"80000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
select lives_ok($$select public.decide_payout((select id from public.payouts where instructor_id = '80000000-0000-0000-0000-00000000000a'), 'approve')$$, 'finance approves a payout');
select lives_ok($$select public.decide_payout((select id from public.payouts where instructor_id = '80000000-0000-0000-0000-00000000000a'), 'paid', null, 'MOMO-TX-1')$$, 'finance marks a payout as paid');
select is((select count(*)::int from public.unbalanced_orders()), 0, 'every order ledger balances');
reset role;
select is((public.instructor_earnings('80000000-0000-0000-0000-00000000000a') ->> 'paid_out')::bigint, 5000::bigint, 'the payout is debited from the instructor account');
-- featured jobs and credits at posting time
insert into public.jobs (id, org_id, posted_by, title, description, city, status, published_at, expires_at)
  values ('84000000-0000-0000-0000-000000000001', '81000000-0000-0000-0000-000000000001', '80000000-0000-0000-0000-00000000000d',
          'Featured welder', 'We are looking for an experienced welder to join our workshop in Douala. Safety first, steady hours.', 'Douala', 'published', now(), now() + interval '30 days');
insert into public.orders (id, user_id, org_id, product_id, amount_minor, currency, idempotency_key, metadata)
  values ('83000000-0000-0000-0000-000000000003', '80000000-0000-0000-0000-00000000000d', '81000000-0000-0000-0000-000000000001',
          (select id from public.products where code = 'featured_7d'), 5000, 'XAF', 'key-feat-0003', '{"job_id":"84000000-0000-0000-0000-000000000001"}');
select public.fulfil_order('83000000-0000-0000-0000-000000000003', 100);
select is((select featured_until > now() + interval '6 days' from public.jobs where id = '84000000-0000-0000-0000-000000000001'), true, 'a featured order extends featured_until by 7 days');
select is((select count(*)::int from public.ledger_entries where order_id = '83000000-0000-0000-0000-000000000003'), 3, 'a platform product books net, fee and revenue');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"80000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select throws_ok($$select public.finance_summary(7)$$, '42501', null, 'non-finance users cannot read the finance summary');
reset role;
select is((select count(*)::int from public.orders where id = '83000000-0000-0000-0000-000000000003' and status = 'succeeded'), 1, 'featured order is paid');
select * from finish();
rollback;
