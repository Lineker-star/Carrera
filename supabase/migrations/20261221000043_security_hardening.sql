-- 0043: security hardening from the pre-launch audit.
-- (1) push endpoints must belong to a real push service (blind SSRF), (2) can_message() only answers for
-- the caller's own relationships, (3) lesson media must live inside its own course folder.

-- (1) -------------------------------------------------------------------------------------------
delete from public.push_subscriptions
 where endpoint !~ '^https://([a-z0-9-]+\.)*(fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com|push\.apple\.com)/';
alter table public.push_subscriptions
  add constraint push_endpoint_allowed check (
    endpoint ~ '^https://([a-z0-9-]+\.)*(fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com|push\.apple\.com)/'
  );

-- (2) -------------------------------------------------------------------------------------------
create or replace function public.can_message(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select a <> b
    and (auth.uid() is null or a = auth.uid() or b = auth.uid())
    and not public.is_blocked_between(a, b) and (
    exists (
      select 1 from public.applications ap
        join public.jobs j on j.id = ap.job_id
        join public.organization_members m on m.org_id = j.org_id and m.accepted_at is not null
                                           and m.role in ('owner','admin','recruiter')
       where (ap.applicant_id = a and m.user_id = b) or (ap.applicant_id = b and m.user_id = a))
    or exists (
      select 1 from public.talent_invites ti
        join public.organization_members m on m.org_id = ti.org_id and m.accepted_at is not null
                                           and m.role in ('owner','admin','recruiter')
       where (ti.user_id = a and m.user_id = b) or (ti.user_id = b and m.user_id = a))
    or exists (
      select 1 from public.connections c
       where c.status = 'accepted'
         and ((c.requester_id = a and c.addressee_id = b) or (c.requester_id = b and c.addressee_id = a)))
    or exists (
      select 1 from public.mentorship_sessions s
       where s.status in ('confirmed','completed')
         and ((s.mentor_id = a and s.mentee_id = b) or (s.mentor_id = b and s.mentee_id = a)))
    or exists (
      select 1 from public.intros i
       where i.status = 'accepted'
         and ((i.from_user = a and i.to_user = b) or (i.from_user = b and i.to_user = a)))
    or exists (
      select 1 from public.gig_quotes g
       where g.status in ('quoted','accepted','completed')
         and ((g.client_id = a and g.worker_id = b) or (g.client_id = b and g.worker_id = a)))
  );
$$;
revoke all on function public.can_message(uuid, uuid) from public, anon;
grant execute on function public.can_message(uuid, uuid) to authenticated;

-- (3) -------------------------------------------------------------------------------------------
create or replace function public.lessons_media_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.media_path is null then return new; end if;
  if new.media_path like '%..%' or new.media_path not like new.course_id::text || '/%' then
    raise exception 'media_path must be inside the course folder' using errcode = '22023';
  end if;
  return new;
end $$;
revoke all on function public.lessons_media_guard() from public, anon, authenticated;
create trigger lessons_media_guard before insert or update of media_path, course_id on public.lessons
  for each row execute function public.lessons_media_guard();
