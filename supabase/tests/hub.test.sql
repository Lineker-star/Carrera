-- pgTAP: Entrepreneur Hub (resources, funding, startups, co-founders, investors, introductions)
begin;
create extension if not exists pgtap with schema extensions;
select plan(18);

insert into auth.users (id, aud, role, email) values
  ('d0000000-0000-0000-0000-00000000000a', 'authenticated', 'authenticated', 'hfounder@t.local'),
  ('d0000000-0000-0000-0000-00000000000b', 'authenticated', 'authenticated', 'hinvestor@t.local'),
  ('d0000000-0000-0000-0000-00000000000c', 'authenticated', 'authenticated', 'hcofounder@t.local'),
  ('d0000000-0000-0000-0000-00000000000d', 'authenticated', 'authenticated', 'hmod@t.local');
insert into public.platform_roles (user_id, role) values ('d0000000-0000-0000-0000-00000000000d', 'moderator');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"d0000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select ok((select count(*) from public.hub_resources where published) >= 3, 'starter guides are published');
select throws_ok($$select public.admin_save_resource(null, 'x-guide', 'guide', '{"en":"a","fr":"a"}', '{"en":"a","fr":"a"}', '{"en":"a","fr":"a"}', '{}', true)$$, '42501', null, 'members cannot publish resources');
select is((select count(*)::int from public.funding_opportunities where organization = 'Test Fund'), 0, 'members see no funding before curators add it');

select set_config('request.jwt.claims', '{"sub":"d0000000-0000-0000-0000-00000000000d","role":"authenticated"}', true);
select ok(public.admin_save_funding(null, 'grant', 'Test Fund', '{"en":"Seed grant","fr":"Subvention"}', '{"en":"d","fr":"d"}', 1000, 5000, 'XAF', current_date + 30, 'https://example.com/apply', '{agri}', true) is not null, 'curator adds funding');
select throws_ok($$select public.admin_save_funding(null, 'grant', 'Bad', '{"en":"x","fr":"x"}', '{"en":"d","fr":"d"}', 1, 2, 'XAF', null, 'http://insecure.example', '{}', true)$$, '23514', null, 'funding links must be https');

select set_config('request.jwt.claims', '{"sub":"d0000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select ok((select count(*) from public.funding_opportunities where organization = 'Test Fund') = 1, 'members see published funding');
select ok(public.save_startup(null, 'Hub Test Farm', 'Fresh vegetables delivered', 'Details', 'mvp', 'agriculture', 'Douala', 'https://example.com', array['cofounder','funding']) = 'hub-test-farm', 'founder creates a startup');
select ok(jsonb_array_length(public.list_startups('Hub Test Farm', null, 'funding')) = 1, 'startup showcase lists it');

select set_config('request.jwt.claims', '{"sub":"d0000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select lives_ok($$select public.apply_investor('Test Capital', 'Early stage', 1000000, 5000000, array['agriculture'], array['mvp'], 'https://example.com')$$, 'investor applies');
select is((select count(*)::int from jsonb_array_elements(public.list_investors()) e where e ->> 'firm' = 'Test Capital'), 0, 'unverified investors are hidden');

select set_config('request.jwt.claims', '{"sub":"d0000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select throws_ok($$select public.send_intro('investor', 'd0000000-0000-0000-0000-00000000000b', (select id from public.startups where slug = 'hub-test-farm'), 'Please look at our startup')$$, 'P0001', null, 'cannot pitch an unverified investor');

select set_config('request.jwt.claims', '{"sub":"d0000000-0000-0000-0000-00000000000d","role":"authenticated"}', true);
select lives_ok($$select public.admin_decide_investor('d0000000-0000-0000-0000-00000000000b', true)$$, 'curator verifies the investor');

select set_config('request.jwt.claims', '{"sub":"d0000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select ok(public.send_intro('investor', 'd0000000-0000-0000-0000-00000000000b', (select id from public.startups where slug = 'hub-test-farm'), 'Please look at our startup') is not null, 'founder requests an introduction');
select ok(not public.can_message('d0000000-0000-0000-0000-00000000000a', 'd0000000-0000-0000-0000-00000000000b'), 'no messaging before acceptance');

select set_config('request.jwt.claims', '{"sub":"d0000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select lives_ok($$select public.respond_intro((select id from public.intros where to_user = 'd0000000-0000-0000-0000-00000000000b'), true)$$, 'investor accepts');
select ok(public.can_message('d0000000-0000-0000-0000-00000000000a', 'd0000000-0000-0000-0000-00000000000b'), 'messaging opens after acceptance');

select set_config('request.jwt.claims', '{"sub":"d0000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
select lives_ok($$select public.save_cofounder_profile('Full stack dev', 'bio', array['react'], 'agriculture', 'full_time', true)$$, 'co-founder profile saved');
select set_config('request.jwt.claims', '{"sub":"d0000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select ok(public.send_intro('cofounder', 'd0000000-0000-0000-0000-00000000000c', null, 'Join us on the farm startup') is not null, 'founder contacts a co-founder');

select * from finish();
rollback;
