-- pgTAP: gigs marketplace (listings, quotes, escrow milestones, release, dispute, reviews)
begin;
create extension if not exists pgtap with schema extensions;
select plan(20);

insert into auth.users (id, aud, role, email) values
  ('c0000000-0000-0000-0000-00000000000a', 'authenticated', 'authenticated', 'gworker@t.local'),
  ('c0000000-0000-0000-0000-00000000000b', 'authenticated', 'authenticated', 'gclient@t.local'),
  ('c0000000-0000-0000-0000-00000000000c', 'authenticated', 'authenticated', 'gother@t.local'),
  ('c0000000-0000-0000-0000-00000000000d', 'authenticated', 'authenticated', 'gfin@t.local');
insert into public.platform_roles (user_id, role) values ('c0000000-0000-0000-0000-00000000000d', 'finance');
update public.feature_flags set enabled = true where key = 'payments_live';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"c0000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select ok(public.save_gig_listing(null, 'Plumbing repairs in Douala', 'Fast and tidy', 'plumbing', 'Douala', 10000, 'active') is not null, 'worker creates a listing');

select set_config('request.jwt.claims', '{"sub":"c0000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select ok(jsonb_array_length(public.list_gigs()) >= 1, 'clients browse listings');
select ok(public.request_gig_quote((select id from public.gig_listings where title = 'Plumbing repairs in Douala'), 'Fix a leaking kitchen tap please') is not null, 'client requests a quote');
select throws_ok($$select public.request_gig_quote((select id from public.gig_listings where title = 'Plumbing repairs in Douala'), 'Another request for the same listing')$$, 'P0001', null, 'only one open request per listing');

select set_config('request.jwt.claims', '{"sub":"c0000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
select throws_ok($$select public.submit_gig_quote((select id from public.gig_quotes where client_id = 'c0000000-0000-0000-0000-00000000000b'), 3, null, '[{"title":"All","amount_minor":10000}]'::jsonb)$$, 'P0001', null, 'only the worker can quote');

select set_config('request.jwt.claims', '{"sub":"c0000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select throws_ok($$select public.submit_gig_quote((select id from public.gig_quotes where client_id = 'c0000000-0000-0000-0000-00000000000b'), 3, null, '[{"title":"All","amount_minor":10}]'::jsonb)$$, 'P0001', null, 'tiny milestones are rejected');
select lives_ok($$select public.submit_gig_quote((select id from public.gig_quotes where client_id = 'c0000000-0000-0000-0000-00000000000b'), 3, 'Parts included', '[{"title":"Diagnosis","amount_minor":4000},{"title":"Repair","amount_minor":6000}]'::jsonb)$$, 'worker submits a quote with two milestones');

select set_config('request.jwt.claims', '{"sub":"c0000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select lives_ok($$select public.respond_gig_quote((select id from public.gig_quotes where client_id = 'c0000000-0000-0000-0000-00000000000b'), true)$$, 'client accepts the quote');
select is((select count(*)::int from public.products where kind = 'gig_milestone' and active), 2, 'client can see its milestone products');
select set_config('request.jwt.claims', '{"sub":"c0000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
select is((select count(*)::int from public.products where kind = 'gig_milestone'), 0, 'strangers cannot see milestone products');

select set_config('request.jwt.claims', '{"sub":"c0000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select ok((public.create_order((select id from public.products where code = 'gig:' || (select id from public.gig_milestones where position = 1 and quote_id = (select id from public.gig_quotes where client_id = 'c0000000-0000-0000-0000-00000000000b'))), 'gig-order-key-1')).id is not null, 'client orders milestone 1');

reset role;
select public.fulfil_order((select id from public.orders where idempotency_key = 'gig-order-key-1'), 0);
select is((select status from public.gig_milestones where position = 1 and quote_id = (select id from public.gig_quotes where client_id = 'c0000000-0000-0000-0000-00000000000b')), 'funded', 'paying funds the milestone');
select is((select sum(amount_minor)::int from public.ledger_entries where account = 'platform_escrow' and direction = 'credit' and order_id = (select id from public.orders where idempotency_key = 'gig-order-key-1')), 4000, 'money is held in escrow');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"c0000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select lives_ok($$select public.deliver_gig_milestone((select id from public.gig_milestones where position = 1 and quote_id = (select id from public.gig_quotes where client_id = 'c0000000-0000-0000-0000-00000000000b')), 'Done, tap replaced')$$, 'worker delivers');
select throws_ok($$select public.release_gig_milestone((select id from public.gig_milestones where position = 1 and quote_id = (select id from public.gig_quotes where client_id = 'c0000000-0000-0000-0000-00000000000b')))$$, '42501', null, 'worker cannot release');

select set_config('request.jwt.claims', '{"sub":"c0000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select lives_ok($$select public.release_gig_milestone((select id from public.gig_milestones where position = 1 and quote_id = (select id from public.gig_quotes where client_id = 'c0000000-0000-0000-0000-00000000000b')))$$, 'client releases the payment');
reset role;
select is((select sum(amount_minor)::int from public.ledger_entries where account = 'instructor:c0000000-0000-0000-0000-00000000000a' and direction = 'credit'), 3600, 'worker receives 90 percent');
select is((select sum(case direction when 'debit' then amount_minor else -amount_minor end)::int from public.ledger_entries
            where order_id = (select id from public.orders where idempotency_key = 'gig-order-key-1')), 0, 'ledger stays balanced');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"c0000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select lives_ok($$select public.leave_gig_review((select id from public.gig_quotes where client_id = 'c0000000-0000-0000-0000-00000000000b'), 5, 'Great')$$, 'client reviews after a release');
select throws_ok($$select public.leave_gig_review((select id from public.gig_quotes where client_id = 'c0000000-0000-0000-0000-00000000000b'), 4, 'Again')$$, 'P0001', null, 'one review per party');

select * from finish();
rollback;
