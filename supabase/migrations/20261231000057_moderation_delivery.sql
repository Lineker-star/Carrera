-- 0057: (a) delivery retries back off, because deliveries now also run right after user actions;
--       (b) staff can take down any reported or live content, not only jobs.

-- ---------------------------------------------------------------- delivery backoff
alter table public.notifications add column last_attempt_at timestamptz;

create or replace function public.claim_notification_deliveries(p_limit int default 50)
returns setof public.notifications language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
    update public.notifications n set delivery_attempts = n.delivery_attempts + 1, last_attempt_at = now()
     where n.id in (
       select id from public.notifications
        where (email_state = 'pending' or push_state = 'pending' or sms_state = 'pending' or whatsapp_state = 'pending')
          and delivery_attempts < 5
          -- retries wait 5, 20, 45 then 80 minutes
          and (last_attempt_at is null
               or last_attempt_at < now() - make_interval(mins => 5 * delivery_attempts * delivery_attempts))
        order by created_at limit least(coalesce(p_limit, 50), 200)
        for update skip locked)
    returning n.*;
end;
$$;
revoke all on function public.claim_notification_deliveries(int) from public, anon, authenticated;
grant execute on function public.claim_notification_deliveries(int) to service_role;

-- ---------------------------------------------------------------- content takedown
-- Removes one item, tells its owner why and writes the audit log. Staff only.
create or replace function public.remove_content(p_type text, p_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_owner uuid; v_label text; v_reason text := left(btrim(coalesce(p_reason, '')), 1000);
begin
  if not public.is_staff() then raise exception 'forbidden' using errcode = '42501'; end if;
  if char_length(v_reason) < 2 then raise exception 'notes_required' using errcode = 'P0001'; end if;
  case p_type
    when 'job' then
      update public.jobs set status = 'rejected', review_notes = v_reason
       where id = p_id and status in ('published','paused','pending_review') returning posted_by, title into v_owner, v_label;
    when 'course' then
      update public.courses set status = 'rejected', review_notes = v_reason
       where id = p_id and status = 'published' returning instructor_id, title into v_owner, v_label;
    when 'post' then
      update public.posts set deleted_at = now() where id = p_id and deleted_at is null
      returning author_id, left(body, 80) into v_owner, v_label;
    when 'comment' then
      update public.post_comments set deleted_at = now() where id = p_id and deleted_at is null
      returning author_id, left(body, 80) into v_owner, v_label;
    when 'question' then
      update public.questions set deleted_at = now() where id = p_id and deleted_at is null
      returning author_id, title into v_owner, v_label;
    when 'answer' then
      update public.answers set deleted_at = now() where id = p_id and deleted_at is null
      returning author_id, left(body, 80) into v_owner, v_label;
    when 'event' then
      update public.events set cancelled_at = now() where id = p_id and cancelled_at is null
      returning host_id, title into v_owner, v_label;
    when 'gig' then
      update public.gig_listings set deleted_at = now() where id = p_id and deleted_at is null
      returning worker_id, title into v_owner, v_label;
    when 'startup' then
      update public.startups set status = 'hidden', hidden_reason = left(v_reason, 500)
       where id = p_id and status = 'published' returning owner_id, name into v_owner, v_label;
    else raise exception 'invalid_input' using errcode = 'P0001';
  end case;
  if v_label is null then raise exception 'not_found' using errcode = 'P0001'; end if;
  if v_owner is not null then
    perform public.notify_user(v_owner, case when p_type = 'job' then 'job.removed' else 'content.removed' end,
      jsonb_build_object('en', 'Your content was removed', 'fr', 'Votre contenu a été retiré'),
      jsonb_build_object('en', v_label || ' — ' || v_reason, 'fr', v_label || ' — ' || v_reason),
      '/help', jsonb_build_object('type', p_type, 'id', p_id));
  end if;
  perform public.write_audit_log('content.removed', p_type, p_id, null,
    jsonb_build_object('label', v_label, 'reason', v_reason));
end;
$$;
revoke all on function public.remove_content(text, uuid, text) from public, anon;
grant execute on function public.remove_content(text, uuid, text) to authenticated;

create or replace function public.resolve_report(p_report uuid, p_dismiss boolean, p_resolution text, p_takedown boolean default false)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.reports;
begin
  if not public.is_staff() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into r from public.reports where id = p_report for update;
  if not found or r.status <> 'open' then raise exception 'request_not_pending' using errcode = 'P0001'; end if;
  if coalesce(btrim(p_resolution), '') = '' then raise exception 'notes_required' using errcode = 'P0001'; end if;
  update public.reports set status = case when p_dismiss then 'dismissed' else 'resolved' end, resolver_id = auth.uid(),
         resolution = btrim(p_resolution), resolved_at = now() where id = p_report;
  if p_takedown and not p_dismiss then
    -- fails (and rolls everything back) when this type cannot be taken down or is already gone
    perform public.remove_content(r.target_type, r.target_id, p_resolution);
    update public.reports set status = 'resolved', resolver_id = auth.uid(), resolution = btrim(p_resolution), resolved_at = now()
     where target_type = r.target_type and target_id = r.target_id and status = 'open';
  end if;
  perform public.write_audit_log('report.resolved', r.target_type, r.target_id, jsonb_build_object('status', 'open'),
    jsonb_build_object('dismissed', p_dismiss, 'takedown', p_takedown, 'resolution', p_resolution));
end;
$$;

-- Everything currently public, one type at a time, for the moderation console.
create or replace function public.admin_live_content(p_type text, p_q text default null, p_limit int default 25, p_offset int default 0)
returns table (id uuid, label text, owner text, status text, created_at timestamptz, link text, total bigint)
language plpgsql stable security definer set search_path = '' as $$
declare pat text := '%' || replace(replace(replace(btrim(coalesce(p_q, '')), '\', '\\'), '%', '\%'), '_', '\_') || '%';
begin
  if not public.is_staff() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_type not in ('job','course','post','question','event','gig','startup') then
    raise exception 'invalid_input' using errcode = 'P0001'; end if;
  return query
  with c as (
    select j.id, j.title as label, o.name as owner, j.status::text as status, j.created_at, '/j/' || j.id as link
      from public.jobs j join public.organizations o on o.id = j.org_id
     where p_type = 'job' and j.status in ('published','paused')
    union all
    select k.id, k.title, k.instructor_name, k.status::text, k.created_at, '/courses/' || k.slug
      from public.courses k where p_type = 'course' and k.status = 'published'
    union all
    select p.id, left(p.body, 200), f.full_name, 'live', p.created_at, '/network/posts/' || p.id
      from public.posts p left join public.profiles f on f.id = p.author_id where p_type = 'post' and p.deleted_at is null
    union all
    select q.id, q.title, f.full_name, 'live', q.created_at, '/network/questions/' || q.id
      from public.questions q left join public.profiles f on f.id = q.author_id where p_type = 'question' and q.deleted_at is null
    union all
    select e.id, e.title, f.full_name, 'live', e.created_at, '/network/events'
      from public.events e left join public.profiles f on f.id = e.host_id
     where p_type = 'event' and e.cancelled_at is null and e.starts_at > now() - interval '1 day'
    union all
    select g.id, g.title, f.full_name, g.status, g.created_at, '/gigs/' || g.id
      from public.gig_listings g left join public.profiles f on f.id = g.worker_id where p_type = 'gig' and g.deleted_at is null
    union all
    select s.id, s.name, f.full_name, s.status, s.created_at, '/hub/startups/' || s.slug
      from public.startups s left join public.profiles f on f.id = s.owner_id where p_type = 'startup' and s.status = 'published'
  )
  select c.id, c.label::text, c.owner::text, c.status, c.created_at, c.link::text, count(*) over ()
    from c where c.label ilike pat or c.owner ilike pat
   order by c.created_at desc limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0);
end;
$$;
revoke all on function public.admin_live_content(text, text, int, int) from public, anon;
grant execute on function public.admin_live_content(text, text, int, int) to authenticated;
