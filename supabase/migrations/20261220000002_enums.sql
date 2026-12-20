-- 0002 enums (MASTER_SPEC §9.3)
-- RLS helper functions live in 0003 (is_platform/is_admin need platform_roles)
-- and in the organizations migration (has_org_role needs organization_members).
create type public.persona as enum ('learner','job_seeker','worker','mentor','entrepreneur','instructor');
create type public.platform_role as enum ('admin','moderator','support','finance');
create type public.org_type as enum ('company','institution','startup','ngo');
create type public.org_member_role as enum ('owner','admin','recruiter','instructor','member');
create type public.verification_status as enum ('unverified','pending','verified','rejected');
create type public.skill_source as enum ('self','course','assessment','endorsement','org_verified');
create type public.content_status as enum ('draft','in_review','published','archived','rejected');
create type public.lesson_type as enum ('video','audio','text','pdf','quiz','assignment');
create type public.job_type as enum ('full_time','part_time','internship','apprenticeship','contract','freelance','volunteer');
create type public.workplace_type as enum ('onsite','hybrid','remote');
create type public.job_status as enum ('draft','pending_review','published','paused','closed','rejected');
create type public.application_status as enum ('applied','screening','interview','offer','hired','rejected','withdrawn');
create type public.payment_status as enum ('pending','succeeded','failed','refunded','cancelled');
create type public.credential_status as enum ('active','revoked','expired');
