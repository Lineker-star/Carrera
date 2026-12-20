-- Client-generated conversation ids (so a new chat can keep appending to one conversation)
grant insert (id) on public.ai_conversations to authenticated;

-- Match summary for a page of jobs, for the signed-in user (explanations on job cards).
create or replace function public.my_job_matches(p_ids uuid[])
returns table (job_id uuid, score int, matched int, partial int, missing int, total int, semantic boolean)
language sql stable security definer set search_path = '' as $$
  select j.id,
         (m ->> 'score')::int,
         jsonb_array_length(m -> 'matched'),
         jsonb_array_length(m -> 'partial'),
         jsonb_array_length(m -> 'missing'),
         (m ->> 'total')::int,
         coalesce((m ->> 'semantic_used')::boolean, false)
    from public.jobs j
    cross join lateral (select public.job_match(j.id, auth.uid()) as m) x
   where auth.uid() is not null
     and j.id = any (p_ids)
     and j.status = 'published'
   limit 50;
$$;
revoke all on function public.my_job_matches(uuid[]) from public, anon;
grant execute on function public.my_job_matches(uuid[]) to authenticated;
