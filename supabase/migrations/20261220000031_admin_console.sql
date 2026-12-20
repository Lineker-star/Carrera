-- 0031: admin console (Phase 9c): KPIs, user management, flags, CMS-lite (banners, FAQs).
-- Every mutation is a security-definer RPC that checks the platform role and writes the audit log.

alter table public.profiles add column suspended_at timestamptz;

create or replace function public.my_suspended()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select suspended_at is not null from public.profiles where id = auth.uid()), false);
$$;
revoke all on function public.my_suspended() from public, anon;
grant execute on function public.my_suspended() to authenticated;

create or replace function public.admin_dashboard()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_staff() then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object(
    'users_total', (select count(*) from public.profiles where deleted_at is null),
    'users_7d', (select count(*) from public.profiles where created_at > now() - interval '7 days'),
    'users_suspended', (select count(*) from public.profiles where suspended_at is not null),
    'orgs_verified', (select count(*) from public.organizations where verification = 'verified'),
    'orgs_pending', (select count(*) from public.organizations where verification = 'pending'),
    'jobs_published', (select count(*) from public.jobs where status = 'published'),
    'jobs_review', (select count(*) from public.jobs where status = 'in_review'),
    'applications_7d', (select count(*) from public.applications where created_at > now() - interval '7 days'),
    'courses_published', (select count(*) from public.courses where status = 'published'),
    'courses_review', (select count(*) from public.courses where status = 'in_review'),
    'enrollments_7d', (select count(*) from public.enrollments where created_at > now() - interval '7 days'),
    'reports_open', (select count(*) from public.reports where status = 'open'),
    'messages_7d', (select count(*) from public.messages where created_at > now() - interval '7 days'),
    'signups_by_day', coalesce((
      select jsonb_agg(jsonb_build_object('day', d::date, 'count', (
        select count(*) from public.profiles p where p.created_at >= d and p.created_at < d + interval '1 day')) order by d)
      from generate_series(date_trunc('day', now()) - interval '13 days', date_trunc('day', now()), interval '1 day') d), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.admin_dashboard() from public, anon;
grant execute on function public.admin_dashboard() to authenticated;

create or replace function public.admin_find_users(p_q text, p_limit int default 25)
returns table (id uuid, full_name text, handle text, email text, phone text, city text,
               created_at timestamptz, suspended_at timestamptz, roles text[])
language plpgsql stable security definer set search_path = '' as $$
declare q text := btrim(coalesce(p_q, ''));
begin
  if not (public.is_platform('admin') or public.is_platform('support')) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
    select p.id, p.full_name, p.handle::text, u.email::text, u.phone::text, p.city, p.created_at, p.suspended_at,
           coalesce((select array_agg(r.role::text order by r.role) from public.platform_roles r where r.user_id = p.id), '{}')
      from public.profiles p
      join auth.users u on u.id = p.id
     where p.deleted_at is null
       and (q = '' or p.full_name ilike '%' || replace(replace(q, '%', ''), '_', '') || '%'
            or p.handle::text ilike replace(replace(q, '%', ''), '_', '') || '%'
            or u.email ilike replace(replace(q, '%', ''), '_', '') || '%'
            or u.phone like regexp_replace(q, '[^0-9]', '', 'g') || '%' and regexp_replace(q, '[^0-9]', '', 'g') <> '')
     order by p.created_at desc
     limit least(greatest(coalesce(p_limit, 25), 1), 50);
end;
$$;
revoke all on function public.admin_find_users(text, int) from public, anon;
grant execute on function public.admin_find_users(text, int) to authenticated;

create or replace function public.admin_set_suspended(p_user uuid, p_suspended boolean, p_reason text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_platform('admin') then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_user = auth.uid() then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  if exists (select 1 from public.platform_roles where user_id = p_user and role = 'admin') then
    raise exception 'invalid_state' using errcode = 'P0001';
  end if;
  if p_suspended and coalesce(btrim(p_reason), '') = '' then raise exception 'notes_required' using errcode = 'P0001'; end if;
  update public.profiles set suspended_at = case when p_suspended then now() else null end where id = p_user;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  perform public.write_audit_log(case when p_suspended then 'user.suspended' else 'user.reinstated' end, 'user', p_user,
    null, jsonb_build_object('reason', nullif(btrim(p_reason), '')));
end;
$$;
revoke all on function public.admin_set_suspended(uuid, boolean, text) from public, anon;
grant execute on function public.admin_set_suspended(uuid, boolean, text) to authenticated;

create or replace function public.admin_set_role(p_user uuid, p_role public.platform_role, p_grant boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_platform('admin') then raise exception 'forbidden' using errcode = '42501'; end if;
  if not exists (select 1 from public.profiles where id = p_user) then raise exception 'not_found' using errcode = 'P0001'; end if;
  if p_grant then
    insert into public.platform_roles (user_id, role, granted_by) values (p_user, p_role, auth.uid()) on conflict do nothing;
  else
    -- an admin cannot remove their own admin role, so the platform is never left without one by accident
    if p_user = auth.uid() and p_role = 'admin' then raise exception 'invalid_state' using errcode = 'P0001'; end if;
    delete from public.platform_roles where user_id = p_user and role = p_role;
  end if;
  perform public.write_audit_log(case when p_grant then 'role.granted' else 'role.revoked' end, 'user', p_user,
    null, jsonb_build_object('role', p_role));
end;
$$;
revoke all on function public.admin_set_role(uuid, public.platform_role, boolean) from public, anon;
grant execute on function public.admin_set_role(uuid, public.platform_role, boolean) to authenticated;

-- flags: payments_live keeps its own audited switch (set_payments_live)
create or replace function public.admin_set_flag(p_key text, p_enabled boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare was boolean;
begin
  if not public.is_platform('admin') then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_key !~ '^[a-z][a-z0-9_]{2,59}$' or p_key = 'payments_live' then raise exception 'invalid_input' using errcode = 'P0001'; end if;
  select enabled into was from public.feature_flags where key = p_key;
  insert into public.feature_flags (key, enabled, updated_at) values (p_key, p_enabled, now())
  on conflict (key) do update set enabled = excluded.enabled, updated_at = now();
  perform public.write_audit_log('flag.set', 'feature_flag', null, jsonb_build_object('key', p_key, 'enabled', was),
    jsonb_build_object('key', p_key, 'enabled', p_enabled));
end;
$$;
revoke all on function public.admin_set_flag(text, boolean) from public, anon;
grant execute on function public.admin_set_flag(text, boolean) to authenticated;

-- ------------------------------------------------------------------ CMS-lite
create table public.site_banners (
  id uuid primary key default gen_random_uuid(),
  message jsonb not null check (jsonb_typeof(message) = 'object' and message ? 'en' and message ? 'fr'),
  level text not null default 'info' check (level in ('info','warning')),
  link text check (link is null or link ~ '^(/|https://)'),
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check (ends_at is null or ends_at > starts_at)
);
alter table public.site_banners enable row level security;
revoke all on public.site_banners from anon, authenticated;
grant select on public.site_banners to anon, authenticated;
create policy site_banners_public_read on public.site_banners for select to anon, authenticated
  using ((active and starts_at <= now() and (ends_at is null or ends_at > now())) or public.is_staff());

create table public.faqs (
  id uuid primary key default gen_random_uuid(),
  question jsonb not null check (jsonb_typeof(question) = 'object' and question ? 'en' and question ? 'fr'),
  answer jsonb not null check (jsonb_typeof(answer) = 'object' and answer ? 'en' and answer ? 'fr'),
  position int not null default 0,
  published boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.faqs enable row level security;
revoke all on public.faqs from anon, authenticated;
grant select on public.faqs to anon, authenticated;
create policy faqs_public_read on public.faqs for select to anon, authenticated
  using (published or public.is_staff());

create or replace function public.admin_save_banner(p_id uuid, p_message jsonb, p_level text, p_link text,
                                                    p_starts timestamptz, p_ends timestamptz, p_active boolean)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  if not public.is_platform('admin') then raise exception 'forbidden' using errcode = '42501'; end if;
  if char_length(coalesce(p_message ->> 'en', '')) not between 1 and 280 or char_length(coalesce(p_message ->> 'fr', '')) not between 1 and 280 then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  if p_id is null then
    insert into public.site_banners (message, level, link, starts_at, ends_at, active)
    values (p_message, p_level, nullif(btrim(p_link), ''), coalesce(p_starts, now()), p_ends, coalesce(p_active, true))
    returning id into v;
  else
    update public.site_banners set message = p_message, level = p_level, link = nullif(btrim(p_link), ''),
           starts_at = coalesce(p_starts, starts_at), ends_at = p_ends, active = coalesce(p_active, active)
     where id = p_id returning id into v;
    if v is null then raise exception 'not_found' using errcode = 'P0001'; end if;
  end if;
  perform public.write_audit_log('banner.saved', 'site_banner', v, null, jsonb_build_object('message', p_message, 'active', p_active));
  return v;
end;
$$;
revoke all on function public.admin_save_banner(uuid, jsonb, text, text, timestamptz, timestamptz, boolean) from public, anon;
grant execute on function public.admin_save_banner(uuid, jsonb, text, text, timestamptz, timestamptz, boolean) to authenticated;

create or replace function public.admin_delete_banner(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_platform('admin') then raise exception 'forbidden' using errcode = '42501'; end if;
  delete from public.site_banners where id = p_id;
  perform public.write_audit_log('banner.deleted', 'site_banner', p_id, null, null);
end;
$$;
revoke all on function public.admin_delete_banner(uuid) from public, anon;
grant execute on function public.admin_delete_banner(uuid) to authenticated;

create or replace function public.admin_save_faq(p_id uuid, p_question jsonb, p_answer jsonb, p_position int, p_published boolean)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  if not public.is_platform('admin') then raise exception 'forbidden' using errcode = '42501'; end if;
  if char_length(coalesce(p_question ->> 'en', '')) not between 3 and 200 or char_length(coalesce(p_question ->> 'fr', '')) not between 3 and 200
     or char_length(coalesce(p_answer ->> 'en', '')) not between 3 and 2000 or char_length(coalesce(p_answer ->> 'fr', '')) not between 3 and 2000 then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  if p_id is null then
    insert into public.faqs (question, answer, position, published)
    values (p_question, p_answer, coalesce(p_position, 0), coalesce(p_published, true)) returning id into v;
  else
    update public.faqs set question = p_question, answer = p_answer, position = coalesce(p_position, position),
           published = coalesce(p_published, published) where id = p_id returning id into v;
    if v is null then raise exception 'not_found' using errcode = 'P0001'; end if;
  end if;
  perform public.write_audit_log('faq.saved', 'faq', v, null, jsonb_build_object('question', p_question, 'published', p_published));
  return v;
end;
$$;
revoke all on function public.admin_save_faq(uuid, jsonb, jsonb, int, boolean) from public, anon;
grant execute on function public.admin_save_faq(uuid, jsonb, jsonb, int, boolean) to authenticated;

create or replace function public.admin_delete_faq(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_platform('admin') then raise exception 'forbidden' using errcode = '42501'; end if;
  delete from public.faqs where id = p_id;
  perform public.write_audit_log('faq.deleted', 'faq', p_id, null, null);
end;
$$;
revoke all on function public.admin_delete_faq(uuid) from public, anon;
grant execute on function public.admin_delete_faq(uuid) to authenticated;
