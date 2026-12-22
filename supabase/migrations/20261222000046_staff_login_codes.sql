-- 0046: one-time codes for the staff second factor (hashed, short-lived, server-only).
create table public.staff_login_codes (
  id uuid primary key default gen_random_uuid(),
  email text not null check (email = lower(email) and char_length(email) <= 254),
  code_hash text not null check (code_hash ~ '^[0-9a-f]{64}$'),
  attempts int not null default 0,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.staff_login_codes enable row level security;
revoke all on public.staff_login_codes from anon, authenticated;
-- no policies on purpose: only the service role (server-only code) can read or write this table.
create index staff_login_codes_email_idx on public.staff_login_codes (email, created_at desc);
