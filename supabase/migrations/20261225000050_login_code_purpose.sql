-- 0050: the one-time email code table now serves everyone's sign-in, not just staff.
-- `purpose` keeps the two flows apart so a public code can never satisfy the staff second factor.
alter table public.staff_login_codes
  add column purpose text not null default 'staff' check (purpose in ('staff','login'));
drop index if exists public.staff_login_codes_email_idx;
create index staff_login_codes_email_idx on public.staff_login_codes (purpose, email, created_at desc);
