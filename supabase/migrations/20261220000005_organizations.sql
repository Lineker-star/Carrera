-- 0005 organizations, members, invites, verification, audit log (MASTER_SPEC §9.4)

-- ---------------------------------------------------------------- audit log
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users on delete set null,
  action text not null,
  target_type text not null,
  target_id uuid,
  before jsonb,
  after jsonb,
  ip inet,
  user_agent text,
  created_at timestamptz not null default now()
);
alter table public.audit_logs enable row level security;
create index audit_logs_target_idx on public.audit_logs (target_type, target_id, created_at desc);
revoke all on public.audit_logs from anon, authenticated;
grant select on public.audit_logs to authenticated;
-- insert-only by design: no insert/update/delete policy for any API role.
create policy audit_logs_select_admin on public.audit_logs
  for select to authenticated using (public.is_admin());

-- Internal helper (called by other SECURITY DEFINER functions only).
create or replace function public.write_audit_log(
  p_action text, p_target_type text, p_target_id uuid, p_before jsonb, p_after jsonb)
returns void language sql security definer set search_path = public as $$
  insert into public.audit_logs (actor_id, action, target_type, target_id, before, after)
  values (auth.uid(), p_action, p_target_type, p_target_id, p_before, p_after);
$$;
revoke all on function public.write_audit_log(text, text, uuid, jsonb, jsonb) from public, anon, authenticated;

-- -------------------------------------------------------------- organizations
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  type public.org_type not null,
  name text not null check (char_length(name) between 2 and 120),
  slug extensions.citext not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,59}$'),
  logo_path text,
  cover_path text,
  description text check (char_length(description) <= 4000),
  website text check (website is null or website ~* '^https?://'),
  email text,
  phone text,
  country_code char(2) not null default 'CM',
  city text check (char_length(city) <= 80),
  address text check (char_length(address) <= 240),
  size_range text check (size_range in ('1-10','11-50','51-200','201-500','501+')),
  industry text check (char_length(industry) <= 80),
  registration_number text check (char_length(registration_number) <= 60),
  verification public.verification_status not null default 'unverified',
  verified_at timestamptz,
  verified_by uuid references auth.users on delete set null,
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.organizations enable row level security;
create trigger organizations_set_updated_at before update on public.organizations
  for each row execute function public.set_updated_at();

create table public.organization_members (
  org_id uuid not null references public.organizations on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  role public.org_member_role not null,
  invited_by uuid references auth.users on delete set null,
  accepted_at timestamptz default now(),
  created_at timestamptz not null default now(),
  primary key (org_id, user_id)
);
alter table public.organization_members enable row level security;
create index organization_members_user_idx on public.organization_members (user_id);

-- RLS helpers (security definer: no policy recursion).
create or replace function public.has_org_role(p_org uuid, p_roles public.org_member_role[])
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.organization_members
                 where org_id = p_org and user_id = auth.uid()
                   and role = any(p_roles) and accepted_at is not null);
$$;

create or replace function public.is_org_member(p_org uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.organization_members
                 where org_id = p_org and user_id = auth.uid() and accepted_at is not null);
$$;

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_platform('admin') or public.is_platform('moderator');
$$;

create table public.organization_invites (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations on delete cascade,
  email extensions.citext,
  phone text,
  role public.org_member_role not null check (role <> 'owner'),
  token text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz,
  accepted_by uuid references auth.users on delete set null,
  invited_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now(),
  check (email is not null or phone is not null)
);
alter table public.organization_invites enable row level security;
create index organization_invites_org_idx on public.organization_invites (org_id);

create table public.verification_requests (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations on delete cascade,
  documents text[] not null check (cardinality(documents) between 1 and 5),
  status public.verification_status not null default 'pending',
  requested_by uuid references auth.users on delete set null,
  reviewer_id uuid references auth.users on delete set null,
  notes text check (char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);
alter table public.verification_requests enable row level security;
create index verification_requests_status_idx on public.verification_requests (status, created_at);
create unique index verification_requests_one_pending on public.verification_requests (org_id) where status = 'pending';

-- ---------------------------------------------------------------- functions
create or replace function public.slugify(p text)
returns text language sql immutable set search_path = extensions, public as $$
  select trim(both '-' from regexp_replace(lower(unaccent(coalesce(p, ''))), '[^a-z0-9]+', '-', 'g'));
$$;

create or replace function public.create_organization(
  p_name text, p_type public.org_type, p_country char(2) default 'CM', p_city text default null)
returns public.organizations language plpgsql security definer set search_path = public as $$
declare
  v_base text;
  v_slug text;
  v_n int := 1;
  v_org public.organizations;
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if (select count(*) from public.organization_members
       where user_id = auth.uid() and role = 'owner') >= 5 then
    raise exception 'org_limit_reached' using errcode = 'P0001';
  end if;
  v_base := left(coalesce(nullif(public.slugify(p_name), ''), 'org'), 50);
  v_slug := v_base;
  while exists (select 1 from public.organizations where slug = v_slug) loop
    v_n := v_n + 1;
    v_slug := v_base || '-' || v_n;
  end loop;
  insert into public.organizations (type, name, slug, country_code, city, created_by)
  values (p_type, trim(p_name), v_slug, upper(p_country), nullif(trim(p_city), ''), auth.uid())
  returning * into v_org;
  insert into public.organization_members (org_id, user_id, role)
  values (v_org.id, auth.uid(), 'owner');
  return v_org;
end;
$$;

-- Member changes: only owners touch owners; never leave an org ownerless.
create or replace function public.guard_member_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  actor uuid := auth.uid();
begin
  -- Cascades (org deleted / auth user deleted) and server-side jobs are not guarded.
  if actor is null
     or not exists (select 1 from public.organizations where id = old.org_id)
     or not exists (select 1 from auth.users where id = old.user_id) then
    return coalesce(new, old);
  end if;

  if tg_op = 'UPDATE' then
    if (old.role = 'owner' or new.role = 'owner') and not public.has_org_role(old.org_id, '{owner}') then
      raise exception 'only_owner_can_change_owner' using errcode = 'P0001';
    end if;
    if old.role = 'owner' and new.role <> 'owner'
       and not exists (select 1 from public.organization_members
                       where org_id = old.org_id and role = 'owner' and user_id <> old.user_id) then
      raise exception 'last_owner' using errcode = 'P0001';
    end if;
    return new;
  end if;

  -- DELETE
  if old.role = 'owner' then
    if old.user_id <> actor and not public.has_org_role(old.org_id, '{owner}') then
      raise exception 'only_owner_can_change_owner' using errcode = 'P0001';
    end if;
    if not exists (select 1 from public.organization_members
                   where org_id = old.org_id and role = 'owner' and user_id <> old.user_id) then
      raise exception 'last_owner' using errcode = 'P0001';
    end if;
  end if;
  return old;
end;
$$;
create trigger organization_members_guard before update or delete on public.organization_members
  for each row execute function public.guard_member_change();

create or replace function public.get_invite_preview(p_token text)
returns table (org_name text, org_slug text, role public.org_member_role, valid boolean, reason text)
language plpgsql security definer set search_path = public as $$
declare
  i public.organization_invites;
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  select * into i from public.organization_invites where token = p_token;
  if not found then
    return query select null::text, null::text, null::public.org_member_role, false, 'not_found'::text;
    return;
  end if;
  return query
    select o.name, o.slug::text, i.role,
           (i.accepted_at is null and i.expires_at > now()),
           case when i.accepted_at is not null then 'used'
                when i.expires_at <= now() then 'expired' else null end
      from public.organizations o where o.id = i.org_id;
end;
$$;

create or replace function public.accept_org_invite(p_token text)
returns text language plpgsql security definer set search_path = public as $$
declare
  i public.organization_invites;
  u auth.users;
  v_slug text;
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  select * into i from public.organization_invites where token = p_token for update;
  if not found then raise exception 'invite_not_found' using errcode = 'P0001'; end if;
  if i.accepted_at is not null then raise exception 'invite_used' using errcode = 'P0001'; end if;
  if i.expires_at <= now() then raise exception 'invite_expired' using errcode = 'P0001'; end if;

  select * into u from auth.users where id = auth.uid();
  if not ((i.email is not null and u.email is not null and lower(u.email) = lower(i.email::text))
       or (i.phone is not null and public.to_e164(u.phone) = public.to_e164(i.phone))) then
    raise exception 'invite_mismatch' using errcode = 'P0001';
  end if;

  insert into public.organization_members (org_id, user_id, role, invited_by)
  values (i.org_id, auth.uid(), i.role, i.invited_by)
  on conflict (org_id, user_id) do nothing;
  update public.organization_invites set accepted_at = now(), accepted_by = auth.uid() where id = i.id;
  select slug::text into v_slug from public.organizations where id = i.org_id;
  return v_slug;
end;
$$;

create or replace function public.submit_verification_request(p_org uuid, p_documents text[])
returns uuid language plpgsql security definer set search_path = public as $$
declare
  o public.organizations;
  v_id uuid;
  d text;
begin
  if not public.has_org_role(p_org, '{owner,admin}') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select * into o from public.organizations where id = p_org;
  if o.verification in ('verified', 'pending') then
    raise exception 'verification_not_allowed' using errcode = 'P0001';
  end if;
  if o.registration_number is null or trim(o.registration_number) = '' then
    raise exception 'registration_number_required' using errcode = 'P0001';
  end if;
  foreach d in array p_documents loop
    if d not like p_org::text || '/%' then
      raise exception 'invalid_document_path' using errcode = 'P0001';
    end if;
  end loop;
  insert into public.verification_requests (org_id, documents, requested_by)
  values (p_org, p_documents, auth.uid()) returning id into v_id;
  update public.organizations set verification = 'pending' where id = p_org;
  return v_id;
end;
$$;

create or replace function public.review_verification_request(
  p_request uuid, p_approve boolean, p_notes text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  r public.verification_requests;
  o public.organizations;
  v_new public.verification_status := case when p_approve then 'verified' else 'rejected' end;
begin
  if not public.is_staff() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select * into r from public.verification_requests where id = p_request for update;
  if not found or r.status <> 'pending' then
    raise exception 'request_not_pending' using errcode = 'P0001';
  end if;
  if not p_approve and (p_notes is null or trim(p_notes) = '') then
    raise exception 'notes_required' using errcode = 'P0001';
  end if;
  select * into o from public.organizations where id = r.org_id;

  update public.verification_requests
     set status = v_new, reviewer_id = auth.uid(), notes = nullif(trim(p_notes), ''), reviewed_at = now()
   where id = r.id;
  update public.organizations
     set verification = v_new,
         verified_at = case when p_approve then now() else null end,
         verified_by = case when p_approve then auth.uid() else null end
   where id = r.org_id;
  perform public.write_audit_log(
    case when p_approve then 'org.verification.approved' else 'org.verification.rejected' end,
    'organization', r.org_id,
    jsonb_build_object('verification', o.verification),
    jsonb_build_object('verification', v_new, 'request_id', r.id, 'notes', nullif(trim(p_notes), '')));
end;
$$;

-- ------------------------------------------------------------------ grants
revoke all on public.organizations, public.organization_members,
              public.organization_invites, public.verification_requests from anon, authenticated;
grant select on public.organizations to anon, authenticated;
grant update (name, logo_path, cover_path, description, website, email, phone, country_code,
              city, address, size_range, industry, registration_number)
  on public.organizations to authenticated;
grant select on public.organization_members to authenticated;
grant update (role) on public.organization_members to authenticated;
grant delete on public.organization_members to authenticated;
grant select, delete on public.organization_invites to authenticated;
grant insert (org_id, email, phone, role, invited_by) on public.organization_invites to authenticated;
grant select on public.verification_requests to authenticated;

revoke all on function public.create_organization(text, public.org_type, char, text) from public, anon;
revoke all on function public.get_invite_preview(text) from public, anon;
revoke all on function public.accept_org_invite(text) from public, anon;
revoke all on function public.submit_verification_request(uuid, text[]) from public, anon;
revoke all on function public.review_verification_request(uuid, boolean, text) from public, anon;
grant execute on function public.create_organization(text, public.org_type, char, text) to authenticated;
grant execute on function public.get_invite_preview(text) to authenticated;
grant execute on function public.accept_org_invite(text) to authenticated;
grant execute on function public.submit_verification_request(uuid, text[]) to authenticated;
grant execute on function public.review_verification_request(uuid, boolean, text) to authenticated;

-- --------------------------------------------------------------------- RLS
create policy organizations_select_verified on public.organizations
  for select to anon, authenticated using (verification = 'verified');
create policy organizations_select_member on public.organizations
  for select to authenticated using (public.is_org_member(id));
create policy organizations_select_staff on public.organizations
  for select to authenticated using (public.is_staff());
create policy organizations_update_admins on public.organizations
  for update to authenticated
  using (public.has_org_role(id, '{owner,admin}'))
  with check (public.has_org_role(id, '{owner,admin}'));
-- inserts happen only through create_organization().

create policy members_select on public.organization_members
  for select to authenticated
  using (user_id = (select auth.uid()) or public.is_org_member(org_id) or public.is_admin());
create policy members_update on public.organization_members
  for update to authenticated
  using (public.has_org_role(org_id, '{owner,admin}'))
  with check (public.has_org_role(org_id, '{owner,admin}'));
create policy members_delete on public.organization_members
  for delete to authenticated
  using (user_id = (select auth.uid()) or public.has_org_role(org_id, '{owner,admin}'));

create policy invites_select on public.organization_invites
  for select to authenticated using (public.has_org_role(org_id, '{owner,admin}'));
create policy invites_insert on public.organization_invites
  for insert to authenticated
  with check (
    invited_by = (select auth.uid())
    and public.has_org_role(org_id, '{owner,admin}')
    and (role in ('recruiter','instructor','member') or public.has_org_role(org_id, '{owner}'))
  );
create policy invites_delete on public.organization_invites
  for delete to authenticated using (public.has_org_role(org_id, '{owner,admin}'));

create policy verification_select on public.verification_requests
  for select to authenticated
  using (public.has_org_role(org_id, '{owner,admin}') or public.is_staff());

-- ----------------------------------------------------------------- storage
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('verification-docs', 'verification-docs', false, 10485760,
        array['application/pdf','image/jpeg','image/png'])
on conflict (id) do nothing;

create or replace function public.storage_org_id(p_name text)
returns uuid language sql immutable set search_path = '' as $$
  select case when split_part(p_name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
              then split_part(p_name, '/', 1)::uuid end;
$$;

create policy verification_docs_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'verification-docs'
              and public.has_org_role(public.storage_org_id(name), '{owner,admin}'));
create policy verification_docs_select on storage.objects
  for select to authenticated
  using (bucket_id = 'verification-docs'
         and (public.has_org_role(public.storage_org_id(name), '{owner,admin}') or public.is_staff()));
create policy verification_docs_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'verification-docs'
         and public.has_org_role(public.storage_org_id(name), '{owner,admin}'));
