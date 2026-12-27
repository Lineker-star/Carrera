-- 0056: admin-managed partner links. One Village (verified local service providers, curated job links)
-- and admin control over the ACADEXXA catalogue. Public read of live rows; writes by platform admins only.

-- ---------------------------------------------------------------- partner_listings
create table public.partner_listings (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (provider in ('onevillage')),
  kind text not null check (kind in ('service', 'job')),
  slug text not null check (slug ~ '^[A-Za-z0-9][A-Za-z0-9_-]{1,120}$'),
  url text not null check (url ~ '^https://' and char_length(url) <= 300),
  title text not null check (char_length(title) between 2 and 200),
  summary text check (char_length(summary) <= 600),
  employer text check (char_length(employer) <= 120),
  city text check (char_length(city) <= 80),
  job_type public.job_type,
  closes_on date,
  source text not null default 'sync' check (source in ('sync', 'admin')),
  active boolean not null default true,
  title_enriched boolean not null default false,
  synced_at timestamptz not null default now(),
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider, kind, slug)
);
alter table public.partner_listings enable row level security;
revoke all on public.partner_listings from anon, authenticated;
grant select on public.partner_listings to anon, authenticated;
grant insert, update, delete on public.partner_listings to authenticated;

create policy partner_listings_read on public.partner_listings for select to anon, authenticated
  using (active and (closes_on is null or closes_on >= current_date));
create policy partner_listings_read_admin on public.partner_listings for select to authenticated
  using (public.is_admin());
create policy partner_listings_insert on public.partner_listings for insert to authenticated
  with check (public.is_admin() and source = 'admin' and created_by = (select auth.uid()));
create policy partner_listings_update on public.partner_listings for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy partner_listings_delete on public.partner_listings for delete to authenticated
  using (public.is_admin() and source = 'admin');

create index partner_listings_kind_idx on public.partner_listings (kind, city) where active;
create index partner_listings_search_idx on public.partner_listings
  using gin (to_tsvector('simple', title || ' ' || coalesce(summary, '') || ' ' || coalesce(employer, '')));

create or replace function public.touch_partner_listing()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger partner_listings_touch before update on public.partner_listings
  for each row execute function public.touch_partner_listing();

-- ---------------------------------------------------------------- partner_courses: admin control
alter table public.partner_courses
  add column source text not null default 'sync' check (source in ('sync', 'admin')),
  add column hidden boolean not null default false,
  add column created_by uuid references auth.users on delete set null;

drop policy partner_courses_read on public.partner_courses;
create policy partner_courses_read on public.partner_courses for select to anon, authenticated
  using (active and not hidden);
create policy partner_courses_read_admin on public.partner_courses for select to authenticated
  using (public.is_admin());
grant insert, update, delete on public.partner_courses to authenticated;
create policy partner_courses_insert on public.partner_courses for insert to authenticated
  with check (public.is_admin() and source = 'admin' and created_by = (select auth.uid()));
create policy partner_courses_update on public.partner_courses for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy partner_courses_delete on public.partner_courses for delete to authenticated
  using (public.is_admin() and source = 'admin');

-- Trigger functions are never callable over the API.
revoke all on function public.touch_partner_listing() from public, anon, authenticated;
grant execute on function public.touch_partner_listing() to service_role;

-- ---------------------------------------------------------------- dashboard: partner counters
create or replace function public.admin_partner_stats()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_staff() then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object(
    'courses', (select count(*) from public.partner_courses where active and not hidden),
    'courses_hidden', (select count(*) from public.partner_courses where hidden),
    'courses_synced_at', (select max(synced_at) from public.partner_courses where source = 'sync'),
    'services', (select count(*) from public.partner_listings where kind = 'service' and active),
    'services_synced_at', (select max(synced_at) from public.partner_listings where source = 'sync'),
    'jobs', (select count(*) from public.partner_listings
             where kind = 'job' and active and (closes_on is null or closes_on >= current_date)),
    'jobs_expired', (select count(*) from public.partner_listings
             where kind = 'job' and closes_on < current_date)
  );
end;
$$;
revoke all on function public.admin_partner_stats() from public, anon;
grant execute on function public.admin_partner_stats() to authenticated;
