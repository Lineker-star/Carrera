-- 0003 identity: profiles, user_personas, platform_roles, consents (MASTER_SPEC §9.4)

-- Shared trigger: keep updated_at fresh.
create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------- tables
create table public.platform_roles (
  user_id uuid not null references auth.users on delete cascade,
  role public.platform_role not null,
  granted_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);
alter table public.platform_roles enable row level security;

-- Role helpers (security definer so policies can call them without recursion).
create or replace function public.is_platform(role_name public.platform_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.platform_roles
    where user_id = auth.uid() and role = role_name
  );
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_platform('admin');
$$;

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  handle extensions.citext unique
    check (handle ~ '^[a-z0-9][a-z0-9_-]{2,29}$'),
  full_name text check (char_length(full_name) <= 120),
  avatar_path text,
  headline text check (char_length(headline) <= 160),
  bio text check (char_length(bio) <= 2000),
  country_code char(2) not null default 'CM',
  region text check (char_length(region) <= 80),
  city text check (char_length(city) <= 80),
  locale text not null default 'fr' check (locale in ('fr','en')),
  phone text,
  date_of_birth date,
  gender text,
  open_to_work boolean not null default false,
  visibility jsonb not null default '{}'::jsonb,
  onboarding_step int not null default 0,
  completeness int not null default 0 check (completeness between 0 and 100),
  embedding extensions.vector(768),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
create trigger profiles_set_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create index profiles_deleted_at_idx on public.profiles (deleted_at) where deleted_at is not null;

create table public.user_personas (
  user_id uuid not null references auth.users on delete cascade,
  persona public.persona not null,
  created_at timestamptz not null default now(),
  primary key (user_id, persona)
);
alter table public.user_personas enable row level security;

create table public.consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  kind text not null check (kind in ('terms','privacy','marketing','talent_search')),
  version text not null,
  granted boolean not null,
  created_at timestamptz not null default now()
);
alter table public.consents enable row level security;
create index consents_user_idx on public.consents (user_id, kind, created_at desc);

-- -------------------------------------------------------------- new user
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, phone, full_name, locale)
  values (
    new.id,
    nullif(new.phone, ''),
    nullif(left(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''), 120), ''),
    case when new.raw_user_meta_data ->> 'locale' in ('fr','en')
         then new.raw_user_meta_data ->> 'locale' else 'fr' end
  );
  insert into public.user_personas (user_id, persona) values (new.id, 'learner');
  -- notification_preferences defaults are created with the notifications migration.
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep the profile phone in step with auth.users.phone.
create or replace function public.sync_profile_phone()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set phone = nullif(new.phone, '') where id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_phone_changed after update of phone on auth.users
  for each row when (old.phone is distinct from new.phone)
  execute function public.sync_profile_phone();

-- ----------------------------------------------------------- account life
-- Soft delete now; hard delete after 30 days (cron below).
create or replace function public.request_account_deletion()
returns timestamptz language plpgsql security definer set search_path = public as $$
declare
  ts timestamptz := now();
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  update public.profiles
     set deleted_at = ts, open_to_work = false
   where id = auth.uid() and deleted_at is null
   returning deleted_at into ts;
  return ts;
end;
$$;

create or replace function public.restore_account()
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  update public.profiles set deleted_at = null where id = auth.uid();
end;
$$;

create or replace function public.purge_deleted_accounts()
returns int language plpgsql security definer set search_path = public, auth as $$
declare
  n int;
begin
  with gone as (
    select id from public.profiles
     where deleted_at is not null and deleted_at < now() - interval '30 days'
  ), del as (
    delete from auth.users u using gone g where u.id = g.id returning u.id
  )
  select count(*) into n from del;
  return n;
end;
$$;

revoke all on function public.request_account_deletion() from public, anon;
revoke all on function public.restore_account() from public, anon;
revoke all on function public.purge_deleted_accounts() from public, anon, authenticated;
grant execute on function public.request_account_deletion() to authenticated;
grant execute on function public.restore_account() to authenticated;

select cron.schedule('purge-deleted-accounts', '15 2 * * *', $$select public.purge_deleted_accounts()$$);

-- --------------------------------------------------------------- grants
-- Column-level privileges: users may only edit their own descriptive columns.
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (handle, full_name, avatar_path, headline, bio, country_code, region,
              city, locale, date_of_birth, gender, open_to_work, visibility)
  on public.profiles to authenticated;

revoke all on public.user_personas from anon, authenticated;
grant select, insert, delete on public.user_personas to authenticated;

revoke all on public.platform_roles from anon, authenticated;
grant select, insert, delete on public.platform_roles to authenticated;

revoke all on public.consents from anon, authenticated;
grant select, insert on public.consents to authenticated;

-- ------------------------------------------------------------------ RLS
-- profiles (public profile view arrives with the Passport phase)
create policy profiles_select_own on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy profiles_select_staff on public.profiles
  for select to authenticated
  using (public.is_platform('admin') or public.is_platform('moderator') or public.is_platform('support'));
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid()) and deleted_at is null)
  with check (id = (select auth.uid()));
-- no insert/delete policy: rows are created by handle_new_user and removed by cascade.

-- user_personas
create policy personas_select_own on public.user_personas
  for select to authenticated using (user_id = (select auth.uid()));
create policy personas_select_admin on public.user_personas
  for select to authenticated using (public.is_admin());
create policy personas_insert_own on public.user_personas
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy personas_delete_own on public.user_personas
  for delete to authenticated using (user_id = (select auth.uid()));

-- platform_roles: readable by self and admins; only admins write.
create policy platform_roles_select on public.platform_roles
  for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());
create policy platform_roles_insert_admin on public.platform_roles
  for insert to authenticated with check (public.is_admin());
create policy platform_roles_delete_admin on public.platform_roles
  for delete to authenticated using (public.is_admin());

-- consents: append-only log.
create policy consents_select_own on public.consents
  for select to authenticated using (user_id = (select auth.uid()));
create policy consents_select_admin on public.consents
  for select to authenticated using (public.is_admin());
create policy consents_insert_own on public.consents
  for insert to authenticated with check (user_id = (select auth.uid()));
