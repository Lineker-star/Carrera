-- 0032: jobs awaiting review use status pending_review; support staff can read the KPIs too.
create or replace function public.admin_dashboard()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not (public.is_staff() or public.is_platform('support') or public.is_platform('finance')) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'users_total', (select count(*) from public.profiles where deleted_at is null),
    'users_7d', (select count(*) from public.profiles where created_at > now() - interval '7 days'),
    'users_suspended', (select count(*) from public.profiles where suspended_at is not null),
    'orgs_verified', (select count(*) from public.organizations where verification = 'verified'),
    'orgs_pending', (select count(*) from public.organizations where verification = 'pending'),
    'jobs_published', (select count(*) from public.jobs where status = 'published'),
    'jobs_review', (select count(*) from public.jobs where status = 'pending_review'),
    'applications_7d', (select count(*) from public.applications where created_at > now() - interval '7 days'),
    'courses_published', (select count(*) from public.courses where status = 'published'),
    'courses_review', (select count(*) from public.courses where status = 'in_review'),
    'enrollments_7d', (select count(*) from public.enrollments where created_at > now() - interval '7 days'),
    'reports_open', (select count(*) from public.reports where status = 'open'),
    'messages_7d', (select count(*) from public.messages where created_at > now() - interval '7 days'),
    'signups_by_day', coalesce((
      select jsonb_agg(jsonb_build_object('day', d::date, 'count', (
        select count(*) from public.profiles p where p.created_at >= d and p.created_at < d + interval '1 day')) order by d)
      from generate_series(date_trunc('day', now()) - interval '13 days', date_trunc('day', now()), interval '1 day') d), '[]'::jsonb)
  );
end;
$$;
