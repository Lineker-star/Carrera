-- 0030: block flags consider every other participant (application threads have several staff).
create or replace function public.conversation_info(p_conv uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare c public.conversations; other uuid; r jsonb; me uuid := auth.uid(); blocked_by_me uuid;
begin
  if me is null or not public.can_access_conversation(p_conv) then return null; end if;
  select * into c from public.conversations where id = p_conv;
  select b.blocked_id into blocked_by_me
    from public.user_blocks b
    join public.conversation_members m on m.user_id = b.blocked_id and m.conversation_id = p_conv
   where b.blocker_id = me limit 1;
  if c.kind = 'direct' then
    select user_id into other from public.conversation_members where conversation_id = p_conv and user_id <> me limit 1;
  else
    select case when ap.applicant_id = me then null else ap.applicant_id end into other
      from public.applications ap where ap.id = c.application_id;
  end if;
  select jsonb_build_object(
    'id', c.id, 'kind', c.kind, 'application_id', c.application_id,
    'job_title', (select j.title from public.applications ap join public.jobs j on j.id = ap.job_id where ap.id = c.application_id),
    'org_name', (select o.name from public.applications ap join public.jobs j on j.id = ap.job_id
                   join public.organizations o on o.id = j.org_id where ap.id = c.application_id),
    'applicant_id', (select ap.applicant_id from public.applications ap where ap.id = c.application_id),
    'applicant_name', (select coalesce(nullif(btrim(p.full_name), ''), p.handle::text) from public.applications ap
                         join public.profiles p on p.id = ap.applicant_id where ap.id = c.application_id),
    'other_id', coalesce(blocked_by_me, other),
    'other_name', (select coalesce(nullif(btrim(p.full_name), ''), p.handle::text) from public.profiles p where p.id = other),
    'i_blocked', blocked_by_me is not null,
    'blocked_me', exists (select 1 from public.user_blocks b
                           join public.conversation_members m on m.user_id = b.blocker_id and m.conversation_id = p_conv
                          where b.blocked_id = me),
    'others_read_at', (select max(m.last_read_at) from public.conversation_members m where m.conversation_id = p_conv and m.user_id <> me)
  ) into r;
  return r;
end;
$$;
