-- pgTAP: member-only RPCs are closed to anon, public readers and RLS helpers stay open
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

-- member-only RPCs are closed to anonymous callers but open to signed-in members
select ok(
  not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('apply_to_job','bulk_reject','review_job','set_job_status','submit_job','move_application','withdraw_application')
      and has_function_privilege('anon', p.oid, 'execute')
  ),
  'anon cannot execute member-only RPCs'
);
select ok(
  not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('apply_to_job','review_job','submit_job','my_applications')
      and not has_function_privilege('authenticated', p.oid, 'execute')
  ),
  'signed-in members keep access'
);

-- trigger-only functions are not callable over the API at all
select ok(
  not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('handle_new_user','sync_enrollment_count','touch_profile_completeness')
      and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))
  ),
  'trigger functions are private'
);

-- the public site keeps working for anonymous visitors
select ok(
  not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('search_jobs','get_public_job','get_public_profile','verify_credential','course_outline','bump_job_view')
      and not has_function_privilege('anon', p.oid, 'execute')
  ),
  'public readers stay open to anon'
);

-- RLS helper functions stay executable because policies run with the caller's rights
select ok(
  not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('is_admin','is_staff','is_org_member','course_is_published','job_is_open','is_enrolled')
      and not has_function_privilege('anon', p.oid, 'execute')
  ),
  'policy helpers stay executable'
);

-- every public table still has row level security
select ok(
  not exists (
    select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity
  ),
  'RLS is enabled on every public table'
);

-- every security-definer function pins its search_path
select ok(
  not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosecdef
      and (p.proconfig is null or not exists (select 1 from unnest(p.proconfig) c where c like 'search_path=%'))
  ),
  'security definer functions pin search_path'
);

select * from finish();
rollback;
