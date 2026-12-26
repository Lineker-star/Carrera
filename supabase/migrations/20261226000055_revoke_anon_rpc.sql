-- Defence in depth: anonymous visitors can no longer call member-only RPCs.
-- Postgres grants EXECUTE to PUBLIC by default, so every security-definer function was callable
-- with the anon key. These functions check auth.uid() internally, but they should not be reachable
-- at all without a session. Kept for anon: RLS policy helpers (policies run with the caller's rights)
-- and the genuinely public readers (job board, public profile, credential check, course outline).

do $$
declare
  fn text;
  r record;
begin
  foreach fn in array array[
    'add_application_note','application_document_path','application_job','apply_to_job','bulk_reject',
    'cancel_interview','get_candidate','get_my_application','invite_candidate','job_alerts_limit',
    'job_applications','job_org','mark_notifications_read','match_candidates_for_job','match_job_for_me',
    'moderation_queue','move_application','my_applications','my_saved_jobs','open_reports',
    'rate_application','report_target','resolve_report','review_job','schedule_interview',
    'search_talent','set_job_status','submit_job','withdraw_application'
  ] loop
    for r in
      select p.oid::regprocedure as sig
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname = fn
    loop
      execute format('revoke all on function %s from public, anon', r.sig);
      execute format('grant execute on function %s to authenticated, service_role', r.sig);
    end loop;
  end loop;

  -- trigger-only and maintenance functions: nobody calls them over the API
  foreach fn in array array[
    'guard_member_change','handle_new_user','rls_auto_enable','sync_course_product','sync_course_rating',
    'sync_endorsement_count','sync_enrollment_count','sync_profile_phone','touch_profile_completeness'
  ] loop
    for r in
      select p.oid::regprocedure as sig
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname = fn
    loop
      execute format('revoke all on function %s from public, anon, authenticated', r.sig);
      execute format('grant execute on function %s to service_role', r.sig);
    end loop;
  end loop;
end $$;

-- New functions are private until a migration grants them explicitly.
alter default privileges in schema public revoke execute on functions from public, anon;
