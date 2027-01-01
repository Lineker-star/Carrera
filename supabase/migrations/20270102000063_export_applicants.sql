-- 0063 Export of a job's applicants for its recruiters (INVENTORY §3.4, D-113)
-- One call returns every applicant as JSON (no 1000-row cap) and leaves a line in the audit log,
-- because the file carries contact details out of the platform. People who withdrew or are leaving are not in it.

create or replace function public.export_job_applicants(p_job uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare res jsonb;
begin
  if auth.uid() is null or not coalesce(public.can_manage_job(p_job), false) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
           'full_name', p.full_name, 'status', a.status, 'applied_at', a.created_at, 'city', p.city, 'headline', p.headline,
           'phone', p.phone, 'match_score', a.match_score, 'rating', r.rating,
           'next_interview', (select min(i.scheduled_at) from public.interviews i
                               where i.application_id = a.id and i.status = 'scheduled' and i.scheduled_at > now()),
           'has_cv', a.document_id is not null,
           'handle', case when p.visibility ->> 'profile' = 'public' then p.handle end,
           'cover_letter', a.cover_letter, 'answers', a.answers) order by a.created_at, a.id), '[]'::jsonb)
    into res
    from public.applications a
    join public.profiles p on p.id = a.applicant_id
    left join public.application_reviews r on r.application_id = a.id
   where a.job_id = p_job and a.status <> 'withdrawn' and p.deleted_at is null;
  perform public.write_audit_log('job.applicants_exported', 'job', p_job, null,
    jsonb_build_object('count', jsonb_array_length(res)));
  return res;
end;
$$;
revoke all on function public.export_job_applicants(uuid) from public, anon;
grant execute on function public.export_job_applicants(uuid) to authenticated;
