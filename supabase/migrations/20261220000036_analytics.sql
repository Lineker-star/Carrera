-- 0036: product analytics outbox (Phase 9d, MASTER_SPEC §16). Triggers record events with no personal data
-- (ids and categories only); a cron worker forwards them to PostHog server-side. Users can opt out.

alter table public.profiles add column analytics_opt_out boolean not null default false;

create table public.analytics_events (
  id bigint generated always as identity primary key,
  event text not null check (event ~ '^[a-z_]{3,40}$'),
  user_id uuid not null references auth.users on delete cascade,
  props jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
alter table public.analytics_events enable row level security; -- no policies: service role / definer only
revoke all on public.analytics_events from anon, authenticated;
create index analytics_events_pending_idx on public.analytics_events (id) where sent_at is null;

create or replace function public.track_event(p_user uuid, p_event text, p_props jsonb default '{}')
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_user is null then return; end if;
  if exists (select 1 from public.profiles where id = p_user and analytics_opt_out) then return; end if;
  insert into public.analytics_events (event, user_id, props) values (p_event, p_user, coalesce(p_props, '{}'));
end;
$$;
revoke all on function public.track_event(uuid, text, jsonb) from public, anon, authenticated;

-- page views are the only events the client side may report, from an allow-list
create or replace function public.track_view(p_event text, p_props jsonb default '{}')
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return; end if;
  if p_event not in ('course_viewed', 'job_viewed', 'profile_shared') then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  perform public.track_event(auth.uid(), p_event, jsonb_strip_nulls(jsonb_build_object('id', p_props -> 'id')));
end;
$$;
revoke all on function public.track_view(text, jsonb) from public, anon;
grant execute on function public.track_view(text, jsonb) to authenticated;

create or replace function public.set_analytics_opt_out(p_out boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  update public.profiles set analytics_opt_out = coalesce(p_out, false) where id = auth.uid();
  if p_out then delete from public.analytics_events where user_id = auth.uid() and sent_at is null; end if;
end;
$$;
revoke all on function public.set_analytics_opt_out(boolean) from public, anon;
grant execute on function public.set_analytics_opt_out(boolean) to authenticated;

create or replace function public.my_analytics_opt_out()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select analytics_opt_out from public.profiles where id = auth.uid()), false);
$$;
revoke all on function public.my_analytics_opt_out() from public, anon;
grant execute on function public.my_analytics_opt_out() to authenticated;

-- ------------------------------------------------------------------ triggers
create or replace function public.trg_track() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  case tg_table_name
    when 'profiles' then
      if tg_op = 'INSERT' then perform public.track_event(new.id, 'signed_up');
      elsif old.onboarding_step < 6 and new.onboarding_step >= 6 then perform public.track_event(new.id, 'onboarding_completed'); end if;
    when 'user_skills' then perform public.track_event(new.user_id, 'skill_added', jsonb_build_object('skill_id', new.skill_id));
    when 'credentials' then perform public.track_event(new.user_id, 'credential_issued', jsonb_build_object('type', new.type));
    when 'enrollments' then
      if tg_op = 'INSERT' then perform public.track_event(new.user_id, 'course_enrolled', jsonb_build_object('course_id', new.course_id, 'source', new.source));
      elsif old.completed_at is null and new.completed_at is not null then perform public.track_event(new.user_id, 'course_completed', jsonb_build_object('course_id', new.course_id)); end if;
    when 'lesson_progress' then
      if new.completed_at is not null then
        if tg_op = 'UPDATE' and old.completed_at is not null then return new; end if;
        perform public.track_event((select e.user_id from public.enrollments e where e.id = new.enrollment_id), 'lesson_completed',
          jsonb_build_object('lesson_id', new.lesson_id));
      end if;
    when 'saved_jobs' then perform public.track_event(new.user_id, 'job_saved', jsonb_build_object('job_id', new.job_id));
    when 'applications' then
      if tg_op = 'INSERT' then perform public.track_event(new.applicant_id, 'job_applied', jsonb_build_object('job_id', new.job_id));
      elsif old.status is distinct from new.status then
        perform public.track_event(new.applicant_id, 'application_status_changed', jsonb_build_object('job_id', new.job_id, 'status', new.status));
      end if;
    when 'orders' then
      if tg_op = 'INSERT' then perform public.track_event(new.user_id, 'checkout_started', jsonb_build_object('product_id', new.product_id, 'currency', new.currency));
      elsif old.status is distinct from new.status and new.status::text = 'succeeded' then
        perform public.track_event(new.user_id, 'payment_succeeded', jsonb_build_object('product_id', new.product_id, 'amount_minor', new.amount_minor, 'currency', new.currency));
      elsif old.status is distinct from new.status and new.status::text = 'failed' then
        perform public.track_event(new.user_id, 'payment_failed', jsonb_build_object('product_id', new.product_id));
      end if;
    when 'reports' then perform public.track_event(new.reporter_id, 'report_submitted', jsonb_build_object('target_type', new.target_type, 'reason', new.reason));
    when 'ai_messages' then
      if new.feature = 'chat' then perform public.track_event(new.user_id, 'ai_message_sent', jsonb_build_object('feature', new.feature)); end if;
    when 'cv_analyses' then perform public.track_event(new.user_id, 'cv_analyzed', jsonb_build_object('language', new.language));
    else null;
  end case;
  return new;
end;
$$;
revoke all on function public.trg_track() from public, anon, authenticated;

create trigger track_profiles after insert or update of onboarding_step on public.profiles for each row execute function public.trg_track();
create trigger track_user_skills after insert on public.user_skills for each row execute function public.trg_track();
create trigger track_credentials after insert on public.credentials for each row execute function public.trg_track();
create trigger track_enrollments after insert or update of completed_at on public.enrollments for each row execute function public.trg_track();
create trigger track_lesson_progress after insert or update of completed_at on public.lesson_progress for each row execute function public.trg_track();
create trigger track_saved_jobs after insert on public.saved_jobs for each row execute function public.trg_track();
create trigger track_applications after insert or update of status on public.applications for each row execute function public.trg_track();
create trigger track_orders after insert or update of status on public.orders for each row execute function public.trg_track();
create trigger track_reports after insert on public.reports for each row execute function public.trg_track();
create trigger track_ai_messages after insert on public.ai_messages for each row execute function public.trg_track();
create trigger track_cv_analyses after insert on public.cv_analyses for each row execute function public.trg_track();

-- worker: claim a batch, mark it sent after delivery; unsent rows older than 30 days are dropped
create or replace function public.claim_analytics_events(p_limit int default 200)
returns table (id bigint, event text, user_id uuid, props jsonb, created_at timestamptz)
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.analytics_events where created_at < now() - interval '30 days';
  return query
    select e.id, e.event, e.user_id, e.props, e.created_at from public.analytics_events e
     where e.sent_at is null order by e.id limit least(greatest(p_limit, 1), 500);
end;
$$;
revoke all on function public.claim_analytics_events(int) from public, anon, authenticated;
grant execute on function public.claim_analytics_events(int) to service_role;

create or replace function public.mark_analytics_sent(p_ids bigint[])
returns void language sql security definer set search_path = '' as $$
  update public.analytics_events set sent_at = now() where id = any (p_ids);
$$;
revoke all on function public.mark_analytics_sent(bigint[]) from public, anon, authenticated;
grant execute on function public.mark_analytics_sent(bigint[]) to service_role;
