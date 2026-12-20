-- 0034: GDPR-style data export (Phase 9d). One RPC returns everything the signed-in user owns,
-- limited to 3 exports per day. Account deletion already exists (request_account_deletion, 30-day grace).

create table public.data_exports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.data_exports enable row level security;
revoke all on public.data_exports from anon, authenticated;
grant select on public.data_exports to authenticated;
create policy data_exports_own on public.data_exports for select to authenticated
  using (user_id = (select auth.uid()));
create index data_exports_user_idx on public.data_exports (user_id, created_at desc);

create or replace function public.export_my_data()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); recent int; r jsonb;
begin
  if me is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  select count(*) into recent from public.data_exports where user_id = me and created_at > now() - interval '1 day';
  if recent >= 3 then raise exception 'rate_limited' using errcode = 'P0001'; end if;
  insert into public.data_exports (user_id) values (me);
  select jsonb_build_object(
    'exported_at', now(),
    'account', (select jsonb_build_object('id', u.id, 'email', u.email, 'phone', u.phone, 'created_at', u.created_at)
                  from auth.users u where u.id = me),
    'profile', (select to_jsonb(p) - 'embedding' from public.profiles p where p.id = me),
    'personas', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.user_personas x where x.user_id = me),
    'skills', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.user_skills x where x.user_id = me),
    'experiences', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.experiences x where x.user_id = me),
    'educations', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.educations x where x.user_id = me),
    'portfolio', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.portfolio_items x where x.user_id = me),
    'documents', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.documents x where x.user_id = me),
    'credentials', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.credentials x where x.user_id = me),
    'endorsements_given', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.endorsements x where x.endorser_id = me),
    'endorsements_received', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.endorsements x where x.user_id = me),
    'enrollments', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.enrollments x where x.user_id = me),
    'lesson_progress', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.lesson_progress x where x.user_id = me),
    'quiz_attempts', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.quiz_attempts x where x.user_id = me),
    'submissions', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.submissions x where x.user_id = me),
    'applications', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.applications x where x.applicant_id = me),
    'saved_jobs', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.saved_jobs x where x.user_id = me),
    'job_alerts', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.job_alerts x where x.user_id = me),
    'orders', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.orders x where x.user_id = me),
    'subscriptions', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.subscriptions x where x.user_id = me),
    'messages_sent', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.messages x where x.sender_id = me),
    'notifications', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.notifications x where x.user_id = me),
    'notification_preferences', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.notification_preferences x where x.user_id = me),
    'consents', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.consents x where x.user_id = me),
    'ai_conversations', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.ai_conversations x where x.user_id = me)
  ) into r;
  return r;
end;
$$;
revoke all on function public.export_my_data() from public, anon;
grant execute on function public.export_my_data() to authenticated;
