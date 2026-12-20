-- 0017: read models for the applicant side (closed jobs must stay readable for people who applied / saved them).
set check_function_bodies = off;

create or replace function public.my_applications()
returns table (id uuid, status public.application_status, created_at timestamptz, updated_at timestamptz, job_id uuid,
               job_title text, job_status public.job_status, org_name text, org_slug text, org_verified boolean,
               match_score int, next_interview timestamptz)
language sql stable security definer set search_path = '' as $$
  select a.id, a.status, a.created_at, a.updated_at, j.id, j.title, j.status, o.name, o.slug::text, o.verification = 'verified',
         a.match_score,
         (select min(i.scheduled_at) from public.interviews i where i.application_id = a.id and i.status = 'scheduled' and i.scheduled_at > now())
    from public.applications a
    join public.jobs j on j.id = a.job_id
    join public.organizations o on o.id = j.org_id
   where a.applicant_id = auth.uid()
   order by a.created_at desc;
$$;
grant execute on function public.my_applications() to authenticated;

create or replace function public.get_my_application(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare a public.applications; res jsonb;
begin
  select * into a from public.applications where id = p_id and applicant_id = auth.uid();
  if not found then return null; end if;
  select jsonb_build_object(
    'application', jsonb_build_object('id', a.id, 'status', a.status, 'cover_letter', a.cover_letter, 'answers', a.answers,
                     'match_score', a.match_score, 'match_explanation', a.match_explanation, 'created_at', a.created_at),
    'job', (select jsonb_build_object('id', j.id, 'title', j.title, 'status', j.status, 'city', j.city, 'type', j.type,
                     'org_name', o.name, 'org_verified', o.verification = 'verified')
              from public.jobs j join public.organizations o on o.id = j.org_id where j.id = a.job_id),
    'events', coalesce((select jsonb_agg(jsonb_build_object('kind', e.kind, 'from', e.from_status, 'to', e.to_status,
                     'body', e.body, 'created_at', e.created_at) order by e.created_at)
              from public.application_events e where e.application_id = a.id and e.kind <> 'note'), '[]'::jsonb),
    'interviews', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'scheduled_at', i.scheduled_at, 'duration_min', i.duration_min,
                     'mode', i.mode, 'location', i.location_or_link, 'status', i.status) order by i.scheduled_at)
              from public.interviews i where i.application_id = a.id), '[]'::jsonb)
  ) into res;
  return res;
end;
$$;
grant execute on function public.get_my_application(uuid) to authenticated;

create or replace function public.my_saved_jobs()
returns table (id uuid, title text, status public.job_status, type public.job_type, workplace public.workplace_type, city text,
               org_name text, org_slug text, org_verified boolean, saved_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select j.id, j.title, j.status, j.type, j.workplace, j.city, o.name, o.slug::text, o.verification = 'verified', s.created_at
    from public.saved_jobs s
    join public.jobs j on j.id = s.job_id
    join public.organizations o on o.id = j.org_id
   where s.user_id = auth.uid()
   order by s.created_at desc;
$$;
grant execute on function public.my_saved_jobs() to authenticated;

-- interviewers must be picked from the org roster, which the recruiter can already read via org_roster().
