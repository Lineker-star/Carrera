-- 0044: partner platforms (ACADEXXA courses, external certificates).

-- Catalogue of partner courses, refreshed by a cron job from the partner's public sitemap.
create table public.partner_courses (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (provider in ('acadexxa')),
  slug text not null check (slug ~ '^[a-z0-9][a-z0-9-]{1,120}$'),
  url text not null check (url ~ '^https://' and char_length(url) <= 300),
  title text not null check (char_length(title) between 2 and 200),
  title_enriched boolean not null default false,
  level text check (level in ('beginner','intermediate','advanced','expert','master')),
  domain text check (char_length(domain) <= 120),
  active boolean not null default true,
  synced_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (provider, slug)
);
alter table public.partner_courses enable row level security;
revoke all on public.partner_courses from anon, authenticated;
grant select on public.partner_courses to anon, authenticated;
create policy partner_courses_read on public.partner_courses for select to anon, authenticated using (active);
create index partner_courses_search_idx on public.partner_courses using gin (to_tsvector('simple', title || ' ' || coalesce(domain, '')));
create index partner_courses_level_idx on public.partner_courses (provider, level) where active;

-- Certificates earned on a partner platform and declared by the user. They are NOT signed by Carrera:
-- the UI always shows them as "declared" with a link to the issuer's verification page.
create table public.external_certificates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  provider text not null check (provider in ('acadexxa')),
  code text not null check (code ~ '^[A-Za-z0-9-]{6,40}$'),
  title text not null check (char_length(title) between 2 and 160),
  issued_on date check (issued_on <= current_date),
  created_at timestamptz not null default now(),
  unique (user_id, provider, code)
);
alter table public.external_certificates enable row level security;
revoke all on public.external_certificates from anon, authenticated;
grant select, insert, delete on public.external_certificates to authenticated;
create policy external_certs_select_own on public.external_certificates for select to authenticated using (user_id = auth.uid());
create policy external_certs_insert_own on public.external_certificates for insert to authenticated with check (user_id = auth.uid());
create policy external_certs_delete_own on public.external_certificates for delete to authenticated using (user_id = auth.uid());
create index external_certificates_user_idx on public.external_certificates (user_id, created_at desc);
