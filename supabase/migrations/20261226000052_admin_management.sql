-- 0052: admin management — AI provider settings, platform statistics, user directory with filters and detail, announcements.

-- AI settings: only the service role (server-only code after an admin check) can read or write these tables.
create table public.ai_settings (
  id boolean primary key default true check (id),
  provider text check (provider in ('google','groq','openrouter','openai')),
  model_chat text check (model_chat is null or char_length(model_chat) between 1 and 120),
  model_fast text check (model_fast is null or char_length(model_fast) between 1 and 120),
  public_bot_enabled boolean not null default true,
  public_daily_limit int not null default 20 check (public_daily_limit between 1 and 500),
  monthly_budget_usd numeric(10,2) check (monthly_budget_usd is null or monthly_budget_usd > 0),
  updated_by uuid references auth.users on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.ai_settings enable row level security;
revoke all on public.ai_settings from anon, authenticated;
insert into public.ai_settings (id) values (true);

create table public.ai_provider_keys (
  provider text primary key check (provider in ('google','groq','openrouter','openai')),
  key_cipher text not null,
  key_last4 text not null check (char_length(key_last4) = 4),
  updated_by uuid references auth.users on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.ai_provider_keys enable row level security;
revoke all on public.ai_provider_keys from anon, authenticated;

-- Platform statistics for staff.
create or replace function public.admin_stats(p_days int default 30)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare d int := least(greatest(coalesce(p_days, 30), 7), 90);
        since timestamptz := date_trunc('day', now()) - ((d - 1) || ' days')::interval;
begin
  if not (public.is_platform('admin') or public.is_platform('moderator') or public.is_platform('support')
          or public.is_platform('finance')) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'days', d,
    'totals', jsonb_build_object(
      'users', (select count(*) from public.profiles where deleted_at is null),
      'active_30d', (select count(distinct user_id) from public.analytics_events
                       where user_id is not null and created_at > now() - interval '30 days'),
      'profiles_complete', (select count(*) from public.profiles where deleted_at is null and completeness >= 80),
      'open_to_work', (select count(*) from public.profiles where deleted_at is null and open_to_work),
      'orgs', (select count(*) from public.organizations),
      'orgs_verified', (select count(*) from public.organizations where verification = 'verified'),
      'jobs_published', (select count(*) from public.jobs where status = 'published'),
      'applications', (select count(*) from public.applications),
      'courses_published', (select count(*) from public.courses where status = 'published'),
      'enrollments', (select count(*) from public.enrollments),
      'completions', (select count(*) from public.enrollments where completed_at is not null),
      'posts', (select count(*) from public.posts where deleted_at is null),
      'connections', (select count(*) from public.connections where status = 'accepted'),
      'messages', (select count(*) from public.messages),
      'recommendations', (select count(*) from public.recommendations),
      'ai_conversations', (select count(*) from public.ai_conversations)
    ),
    'personas', coalesce((select jsonb_object_agg(persona, n) from (
        select persona::text, count(*) n from public.user_personas group by 1) x), '{}'::jsonb),
    'cities', coalesce((select jsonb_agg(jsonb_build_object('city', city, 'count', n) order by n desc) from (
        select city, count(*) n from public.profiles
         where deleted_at is null and city is not null and btrim(city) <> ''
         group by city order by n desc limit 8) x), '[]'::jsonb),
    'series', coalesce((select jsonb_agg(jsonb_build_object(
        'day', g::date,
        'signups', (select count(*) from public.profiles p where p.created_at >= g and p.created_at < g + interval '1 day'),
        'applications', (select count(*) from public.applications a where a.created_at >= g and a.created_at < g + interval '1 day'),
        'enrollments', (select count(*) from public.enrollments e where e.created_at >= g and e.created_at < g + interval '1 day'),
        'posts', (select count(*) from public.posts q where q.created_at >= g and q.created_at < g + interval '1 day' and q.deleted_at is null)
      ) order by g)
      from generate_series(since, date_trunc('day', now()), interval '1 day') g), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.admin_stats(int) from public, anon;
grant execute on function public.admin_stats(int) to authenticated;

-- User directory with filters and paging. filter: all | suspended | staff | new | incomplete | employers
create or replace function public.admin_list_users(p_q text, p_filter text default 'all', p_limit int default 25, p_offset int default 0)
returns table (id uuid, full_name text, handle text, email text, phone text, city text, created_at timestamptz,
               suspended_at timestamptz, roles text[], completeness int, last_sign_in_at timestamptz, total bigint)
language plpgsql stable security definer set search_path = '' as $$
declare q text := replace(replace(btrim(coalesce(p_q, '')), '%', ''), '_', '');
        digits text := regexp_replace(btrim(coalesce(p_q, '')), '[^0-9]', '', 'g');
begin
  if not (public.is_platform('admin') or public.is_platform('support')) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_filter not in ('all','suspended','staff','new','incomplete','employers') then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  return query
    with m as (
      select p.id, p.full_name, p.handle::text h, u.email::text em, u.phone::text ph, p.city, p.created_at,
             p.suspended_at, p.completeness, u.last_sign_in_at,
             coalesce((select array_agg(r.role::text order by r.role) from public.platform_roles r where r.user_id = p.id), '{}') roles
        from public.profiles p join auth.users u on u.id = p.id
       where p.deleted_at is null
         and (q = '' or p.full_name ilike '%' || q || '%' or p.handle::text ilike q || '%' or u.email ilike q || '%'
              or (digits <> '' and u.phone like digits || '%'))
         and case p_filter
               when 'suspended' then p.suspended_at is not null
               when 'staff' then exists (select 1 from public.platform_roles r where r.user_id = p.id)
               when 'new' then p.created_at > now() - interval '7 days'
               when 'incomplete' then p.completeness < 50
               when 'employers' then exists (select 1 from public.organization_members om where om.user_id = p.id)
               else true end
    )
    select m.id, m.full_name, m.h, m.em, m.ph, m.city, m.created_at, m.suspended_at, m.roles, m.completeness,
           m.last_sign_in_at, count(*) over ()
      from m order by m.created_at desc
     limit least(greatest(coalesce(p_limit, 25), 1), 100) offset greatest(coalesce(p_offset, 0), 0);
end;
$$;
revoke all on function public.admin_list_users(text, text, int, int) from public, anon;
grant execute on function public.admin_list_users(text, text, int, int) to authenticated;

-- One user's activity at a glance (support and admin).
create or replace function public.admin_user_detail(p_user uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare r jsonb;
begin
  if not (public.is_platform('admin') or public.is_platform('support')) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select jsonb_build_object(
    'id', p.id, 'full_name', p.full_name, 'handle', p.handle::text, 'headline', p.headline, 'city', p.city,
    'locale', p.locale, 'email', u.email, 'phone', u.phone, 'created_at', p.created_at,
    'last_sign_in_at', u.last_sign_in_at, 'suspended_at', p.suspended_at, 'completeness', p.completeness,
    'open_to_work', p.open_to_work,
    'roles', coalesce((select jsonb_agg(role::text) from public.platform_roles where user_id = p.id), '[]'::jsonb),
    'personas', coalesce((select jsonb_agg(persona::text) from public.user_personas where user_id = p.id), '[]'::jsonb),
    'orgs', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'name', o.name, 'role', om.role::text, 'verification', o.verification))
                        from public.organization_members om join public.organizations o on o.id = om.org_id where om.user_id = p.id), '[]'::jsonb),
    'counts', jsonb_build_object(
      'applications', (select count(*) from public.applications where applicant_id = p.id),
      'enrollments', (select count(*) from public.enrollments where user_id = p.id),
      'completed', (select count(*) from public.enrollments where user_id = p.id and completed_at is not null),
      'posts', (select count(*) from public.posts where author_id = p.id and deleted_at is null),
      'connections', (select count(*) from public.connections where status = 'accepted' and p.id in (requester_id, addressee_id)),
      'reports_against', (select count(*) from public.reports where target_type = 'user' and target_id = p.id),
      'ai_conversations', (select count(*) from public.ai_conversations where user_id = p.id)
    )
  ) into r
  from public.profiles p join auth.users u on u.id = p.id
  where p.id = p_user;
  if r is null then raise exception 'not_found' using errcode = 'P0001'; end if;
  return r;
end;
$$;
revoke all on function public.admin_user_detail(uuid) from public, anon;
grant execute on function public.admin_user_detail(uuid) to authenticated;

-- Announcements: an in-app notification to everyone (or one city / one audience). Admin only, audited, limited per day.
create or replace function public.admin_announce(p_title jsonb, p_body jsonb, p_link text, p_audience text default 'all', p_city text default null)
returns int language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if not public.is_platform('admin') then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_audience not in ('all','learners','job_seekers','employers','entrepreneurs') then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  if not (p_title ? 'en' and p_title ? 'fr') or char_length(btrim(p_title->>'en')) < 3 or char_length(btrim(p_title->>'fr')) < 3
     or char_length(p_title->>'en') > 120 or char_length(p_title->>'fr') > 120
     or char_length(coalesce(p_body->>'en','')) > 500 or char_length(coalesce(p_body->>'fr','')) > 500 then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  if p_link is not null and p_link !~ '^/[^/]' then raise exception 'invalid_input' using errcode = 'P0001'; end if;
  if (select count(*) from public.audit_logs where action = 'announcement.sent' and created_at > now() - interval '1 day') >= 5 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  insert into public.notifications (user_id, kind, title, body, link)
    select p.id, 'announcement', p_title, coalesce(p_body, '{"en":"","fr":""}'::jsonb), p_link
      from public.profiles p
     where p.deleted_at is null and p.suspended_at is null
       and (p_city is null or p_city = '' or lower(p.city) = lower(p_city))
       and case p_audience
             when 'learners' then exists (select 1 from public.user_personas x where x.user_id = p.id and x.persona = 'learner')
             when 'job_seekers' then exists (select 1 from public.user_personas x where x.user_id = p.id and x.persona = 'job_seeker')
             when 'entrepreneurs' then exists (select 1 from public.user_personas x where x.user_id = p.id and x.persona = 'entrepreneur')
             when 'employers' then exists (select 1 from public.organization_members om where om.user_id = p.id)
             else true end;
  get diagnostics n = row_count;
  perform public.write_audit_log('announcement.sent', 'platform', null, null,
    jsonb_build_object('audience', p_audience, 'city', p_city, 'recipients', n, 'title', p_title));
  return n;
end;
$$;
revoke all on function public.admin_announce(jsonb, jsonb, text, text, text) from public, anon;
grant execute on function public.admin_announce(jsonb, jsonb, text, text, text) to authenticated;

-- Daily free-question counter for anonymous visitors of the front-page Carreraa AI. The key is a salted hash of
-- the visitor's address, never the address itself. Service role only.
create table public.public_ai_usage (
  key text not null check (char_length(key) between 16 and 128),
  day date not null default ((now() at time zone 'utc')::date),
  n int not null default 0,
  primary key (key, day)
);
alter table public.public_ai_usage enable row level security;
revoke all on public.public_ai_usage from anon, authenticated;

create or replace function public.public_ai_consume(p_key text, p_limit int)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare cur int;
begin
  insert into public.public_ai_usage (key, n) values (p_key, 1)
    on conflict (key, day) do update set n = public.public_ai_usage.n + 1
    where public.public_ai_usage.n < p_limit
    returning n into cur;
  if cur is null then
    return jsonb_build_object('ok', false, 'used', p_limit, 'limit', p_limit);
  end if;
  delete from public.public_ai_usage where day < (now() at time zone 'utc')::date - 2;
  return jsonb_build_object('ok', true, 'used', cur, 'limit', p_limit);
end;
$$;
revoke all on function public.public_ai_consume(text, int) from public, anon, authenticated;
grant execute on function public.public_ai_consume(text, int) to service_role;
