-- pgTAP: content takedown, support inbox, org logos, delivery backoff
begin;
create extension if not exists pgtap with schema extensions;
select plan(20);

insert into auth.users (id, aud, role, email) values
  ('d1000000-0000-0000-0000-00000000000a', 'authenticated', 'authenticated', 'ms-mod@t.local'),
  ('d1000000-0000-0000-0000-00000000000b', 'authenticated', 'authenticated', 'ms-usr@t.local'),
  ('d1000000-0000-0000-0000-00000000000c', 'authenticated', 'authenticated', 'ms-sup@t.local');
insert into public.platform_roles (user_id, role) values
  ('d1000000-0000-0000-0000-00000000000a', 'moderator'), ('d1000000-0000-0000-0000-00000000000c', 'support');
insert into public.posts (id, author_id, body) values
  ('d2000000-0000-0000-0000-000000000001', 'd1000000-0000-0000-0000-00000000000b', 'pgtap bad post'),
  ('d2000000-0000-0000-0000-000000000002', 'd1000000-0000-0000-0000-00000000000b', 'pgtap 100% fine');
insert into public.reports (id, reporter_id, target_type, target_id, reason) values
  ('d3000000-0000-0000-0000-000000000001', 'd1000000-0000-0000-0000-00000000000c', 'post', 'd2000000-0000-0000-0000-000000000001', 'spam'),
  ('d3000000-0000-0000-0000-000000000002', 'd1000000-0000-0000-0000-00000000000c', 'user', 'd1000000-0000-0000-0000-00000000000b', 'spam');

-- ordinary member
select set_config('request.jwt.claims', '{"sub":"d1000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$select public.remove_content('post','d2000000-0000-0000-0000-000000000001','no')$$, '42501', null, 'members cannot remove content');
select throws_ok($$select * from public.admin_live_content('post')$$, '42501', null, 'members cannot list the moderation console');
select throws_ok($$select public.create_support_ticket(null,'0123456789abcdef0123','A B','a@b.co','other','long enough message','en')$$, '42501', null, 'clients cannot create tickets directly');
select throws_ok($$select sender_key from public.support_tickets$$, '42501', null, 'the sender key is never readable');

-- moderator
reset role;
select set_config('request.jwt.claims', '{"sub":"d1000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.admin_live_content('post', '100%')), 1, 'search treats % literally');
select lives_ok($$select public.resolve_report('d3000000-0000-0000-0000-000000000001', false, 'Spam', true)$$, 'takedown works for posts');
select throws_ok($$select public.resolve_report('d3000000-0000-0000-0000-000000000002', false, 'x y', true)$$, 'P0001', 'invalid_input', 'users cannot be taken down as content');
select throws_ok($$select public.remove_content('post','d2000000-0000-0000-0000-000000000001','again')$$, 'P0001', 'not_found', 'removing twice fails');
select throws_ok($$select public.remove_content('post','d2000000-0000-0000-0000-000000000002',' ')$$, 'P0001', 'notes_required', 'a reason is required');
reset role;
select isnt((select deleted_at from public.posts where id = 'd2000000-0000-0000-0000-000000000001'), null, 'the post is gone');
select is((select status from public.reports where id = 'd3000000-0000-0000-0000-000000000002'), 'open', 'a failed takedown leaves the report open');
select is((select count(*)::int from public.notifications where user_id = 'd1000000-0000-0000-0000-00000000000b' and kind = 'content.removed'), 1, 'the author is told');

-- support
select set_config('request.jwt.claims', '', true);
select lives_ok($$select public.create_support_ticket('d1000000-0000-0000-0000-00000000000b','0123456789abcdef0123','A B','A@b.co','other','long enough message','en') from generate_series(1,5)$$, 'the server creates tickets');
select throws_ok($$select public.create_support_ticket(null,'0123456789abcdef0123','A B','z@b.co','other','long enough message','en')$$, 'P0001', 'rate_limited', 'five a day per sender');
select set_config('request.jwt.claims', '{"sub":"d1000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
set local role authenticated;
select lives_ok($$select public.answer_support_ticket((select id from public.support_tickets where message = 'long enough message' limit 1), 'Here is your answer')$$, 'support answers');
reset role;
select set_config('request.jwt.claims', '{"sub":"d1000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.support_tickets where reply = 'Here is your answer'), 1, 'the member reads the reply');
select throws_ok($$select public.answer_support_ticket((select id from public.support_tickets where status = 'open' limit 1), 'x')$$, '42501', null, 'members cannot answer');
reset role;

-- logos
insert into public.organizations (id, type, name, slug) values ('d4000000-0000-0000-0000-000000000001', 'company', 'Pgtap Org', 'pgtap-org-logo');
select throws_ok($$update public.organizations set logo_path = 'other/x.png' where slug = 'pgtap-org-logo'$$, '23514', null, 'a logo must be in the own folder');

-- backoff
select set_config('request.jwt.claims', '', true);
update public.notifications set email_state = 'pending', delivery_attempts = 1, last_attempt_at = now()
 where kind = 'content.removed' and user_id = 'd1000000-0000-0000-0000-00000000000b';
select is((select count(*)::int from public.claim_notification_deliveries(200) where kind = 'content.removed' and user_id = 'd1000000-0000-0000-0000-00000000000b'), 0, 'a fresh failure is not retried at once');
update public.notifications set last_attempt_at = now() - interval '6 minutes'
 where kind = 'content.removed' and user_id = 'd1000000-0000-0000-0000-00000000000b';
select is((select count(*)::int from public.claim_notification_deliveries(200) where kind = 'content.removed' and user_id = 'd1000000-0000-0000-0000-00000000000b'), 1, 'it is retried after the wait');

select * from finish();
rollback;
