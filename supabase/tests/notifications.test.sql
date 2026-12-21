-- pgTAP: notification categories, preferences and delivery state
begin;
create extension if not exists pgtap with schema extensions;
select plan(19);

insert into auth.users (id, aud, role, email) values
  ('90000000-0000-0000-0000-00000000000a', 'authenticated', 'authenticated', 'n1@t.local'),
  ('90000000-0000-0000-0000-00000000000b', 'authenticated', 'authenticated', 'n2@t.local');

select is(public.notification_category('application.status'), 'applications', 'application kinds map to applications');
select is(public.notification_category('job.alert'), 'alerts', 'alerts have their own category');
select is(public.notification_category('payout.paid'), 'payments', 'payouts are payments');
select is(public.notification_category('something.else'), 'account', 'unknown kinds fall back to account');

select public.notify_user('90000000-0000-0000-0000-00000000000a', 'application.status', '{"en":"a","fr":"a"}', '{"en":"","fr":""}', '/applications', '{}');
select is((select email_state || '/' || push_state || '/' || in_app::text from public.notifications where user_id = '90000000-0000-0000-0000-00000000000a'), 'pending/pending/true', 'defaults deliver on every channel');

insert into public.notification_preferences (user_id, category, in_app, email, push)
  values ('90000000-0000-0000-0000-00000000000a', 'payments', false, false, true);
select public.notify_user('90000000-0000-0000-0000-00000000000a', 'payment.succeeded', '{"en":"p","fr":"p"}', '{"en":"","fr":""}', '/orders', '{}');
select is((select email_state || '/' || push_state || '/' || in_app::text from public.notifications where user_id = '90000000-0000-0000-0000-00000000000a' and kind = 'payment.succeeded'), 'skipped/pending/false', 'preferences switch channels off per category');

select public.notify_user_channels('90000000-0000-0000-0000-00000000000a', 'job.alert', '{"en":"x","fr":"x"}', '{"en":"","fr":""}', '/jobs/alerts', '{}', '{email}');
select is((select email_state || '/' || push_state || '/' || in_app::text from public.notifications where user_id = '90000000-0000-0000-0000-00000000000a' and kind = 'job.alert'), 'pending/skipped/false', 'explicit alert channels override preferences');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"90000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select is((select count(*)::int from public.notifications), 1, 'in-app hidden notifications are not visible to the user');
select throws_ok($$select public.notify_user('90000000-0000-0000-0000-00000000000a', 'x', '{"en":"a","fr":"a"}', '{}', null, '{}')$$, '42501', null, 'clients cannot create notifications');
select throws_ok($$insert into public.notification_preferences (user_id, category) values ('90000000-0000-0000-0000-00000000000b', 'jobs')$$, '42501', null, 'users cannot write other users preferences');
select is((select count(*)::int from public.notification_preferences), 1, 'users read only their own preferences');
reset role;
select set_config('request.jwt.claims', '', true);
select is((select count(*)::int from public.claim_notification_deliveries(1000) where user_id = '90000000-0000-0000-0000-00000000000a'), 3, 'the worker claims pending deliveries');
-- Phase 14: SMS / WhatsApp are opt-in
select is((select sms_state || '/' || whatsapp_state from public.notifications where user_id = '90000000-0000-0000-0000-00000000000a' and kind = 'application.status'), 'skipped/skipped', 'sms and whatsapp are off by default');
update public.profiles set phone = '237699123456' where id = '90000000-0000-0000-0000-00000000000a';
insert into public.notification_preferences (user_id, category, sms, whatsapp) values ('90000000-0000-0000-0000-00000000000a', 'alerts', true, true);
select public.notify_user_channels('90000000-0000-0000-0000-00000000000a', 'job.alert', '{"en":"y","fr":"y"}', '{}', null, '{}', '{in_app}');
select is((select sms_state || '/' || whatsapp_state from public.notifications where user_id = '90000000-0000-0000-0000-00000000000a' and kind = 'job.alert' and title ->> 'en' = 'y'), 'pending/pending', 'alerts honour the sms/whatsapp opt-in');
select is(public.bot_user_by_phone('+237 699-123-456'), '90000000-0000-0000-0000-00000000000a'::uuid, 'phone numbers resolve ignoring formatting');
select is(public.bot_user_by_phone('123'), null::uuid, 'short numbers never match');
select public.bot_pause_alerts('90000000-0000-0000-0000-00000000000a');
select is((select sms::text || whatsapp::text from public.notification_preferences where user_id = '90000000-0000-0000-0000-00000000000a' and category = 'alerts'), 'falsefalse', 'STOP switches both channels off');
select throws_ok($$insert into public.push_subscriptions (user_id, endpoint, p256dh, auth) values ('90000000-0000-0000-0000-00000000000a', 'https://internal.example.com/x', 'aaaaaaaaaaaa', 'bbbbbb')$$, '23514', null, 'push endpoints must be real push services');
select lives_ok($$insert into public.push_subscriptions (user_id, endpoint, p256dh, auth) values ('90000000-0000-0000-0000-00000000000a', 'https://fcm.googleapis.com/fcm/send/abc', 'aaaaaaaaaaaa', 'bbbbbb')$$, 'FCM endpoints are accepted');
select * from finish();
rollback;
