-- 0006 skills taxonomy, user_skills, documents, goals, profile completeness

-- unaccent() is STABLE; generated columns need IMMUTABLE. Pin the dictionary.
create or replace function public.immutable_unaccent(p text)
returns text language sql immutable parallel safe strict set search_path = '' as $$
  select extensions.unaccent('extensions.unaccent'::regdictionary, p);
$$;

-- array_to_string() is only STABLE; for text[] it is safe to treat as immutable.
create or replace function public.skill_search_text(p_name jsonb, p_aliases text[])
returns text language sql immutable parallel safe set search_path = public as $$
  select public.immutable_unaccent(lower(
    coalesce(p_name ->> 'en', '') || ' ' || coalesce(p_name ->> 'fr', '') || ' ' ||
    coalesce(array_to_string(p_aliases, ' '), '')));
$$;

-- ---------------------------------------------------------------- taxonomy
create table public.skill_categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name jsonb not null check (name ? 'en' and name ? 'fr'),
  parent_id uuid references public.skill_categories on delete set null,
  created_at timestamptz not null default now()
);
alter table public.skill_categories enable row level security;

create table public.skills (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name jsonb not null check (name ? 'en' and name ? 'fr'),
  description jsonb,
  category_id uuid references public.skill_categories on delete set null,
  esco_uri text,
  aliases text[] not null default '{}',
  is_custom boolean not null default false,
  search_text text generated always as (public.skill_search_text(name, aliases)) stored,
  search tsvector generated always as (to_tsvector('simple', public.skill_search_text(name, aliases))) stored,
  created_at timestamptz not null default now()
);
alter table public.skills enable row level security;
create index skills_search_idx on public.skills using gin (search);
create index skills_search_trgm_idx on public.skills using gin (search_text extensions.gin_trgm_ops);
create index skills_category_idx on public.skills (category_id);

revoke all on public.skill_categories, public.skills from anon, authenticated;
grant select on public.skill_categories, public.skills to anon, authenticated;
-- Reference data is public to read; only admins write (via service/SQL, no API policy yet).
create policy skill_categories_read on public.skill_categories for select to anon, authenticated using (true);
create policy skills_read on public.skills for select to anon, authenticated using (true);
create policy skill_categories_admin_write on public.skill_categories for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy skills_admin_write on public.skills for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
grant insert, update, delete on public.skill_categories, public.skills to authenticated;

-- Autocomplete: accent-insensitive substring match, best similarity first.
create or replace function public.search_skills(p_query text, p_limit int default 8)
returns table (id uuid, slug text, name jsonb, category_id uuid)
language sql stable set search_path = public, extensions as $$
  with q as (select public.immutable_unaccent(lower(trim(p_query))) as t)
  select s.id, s.slug, s.name, s.category_id
    from public.skills s, q
   where length(q.t) >= 2 and s.search_text like '%' || q.t || '%'
   order by (s.search_text like q.t || '%') desc,
            extensions.word_similarity(q.t, s.search_text) desc,
            s.slug
   limit least(greatest(p_limit, 1), 20);
$$;
grant execute on function public.search_skills(text, int) to anon, authenticated;

-- -------------------------------------------------------------- user_skills
create table public.user_skills (
  user_id uuid not null references auth.users on delete cascade,
  skill_id uuid not null references public.skills on delete cascade,
  level smallint not null default 3 check (level between 1 and 5),
  source public.skill_source not null default 'self',
  evidence_ref uuid,
  verified_by_org uuid references public.organizations on delete set null,
  endorsement_count int not null default 0,
  created_at timestamptz not null default now(),
  primary key (user_id, skill_id)
);
alter table public.user_skills enable row level security;
revoke all on public.user_skills from anon, authenticated;
grant select, delete on public.user_skills to authenticated;
grant insert (user_id, skill_id, level) on public.user_skills to authenticated;  -- source defaults to 'self'
grant update (level) on public.user_skills to authenticated;
create policy user_skills_select_own on public.user_skills for select to authenticated
  using (user_id = (select auth.uid()));
create policy user_skills_select_admin on public.user_skills for select to authenticated
  using (public.is_admin());
create policy user_skills_insert_own on public.user_skills for insert to authenticated
  with check (user_id = (select auth.uid()) and source = 'self');
create policy user_skills_update_own on public.user_skills for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and source = 'self');
create policy user_skills_delete_own on public.user_skills for delete to authenticated
  using (user_id = (select auth.uid()) and source = 'self');

-- ---------------------------------------------------------------- documents
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  kind text not null check (kind in ('cv','cover_letter','id','other')),
  storage_path text not null,
  original_name text check (char_length(original_name) <= 200),
  mime_type text,
  size_bytes int,
  parsed jsonb,
  ai_feedback jsonb,
  created_at timestamptz not null default now()
);
alter table public.documents enable row level security;
create index documents_user_idx on public.documents (user_id, kind);
revoke all on public.documents from anon, authenticated;
grant select, delete on public.documents to authenticated;
grant insert (user_id, kind, storage_path, original_name, mime_type, size_bytes) on public.documents to authenticated;
create policy documents_select_own on public.documents for select to authenticated using (user_id = (select auth.uid()));
create policy documents_insert_own on public.documents for insert to authenticated
  with check (user_id = (select auth.uid()) and storage_path like (select auth.uid())::text || '/%');
create policy documents_delete_own on public.documents for delete to authenticated using (user_id = (select auth.uid()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documents', 'documents', false, 5242880,
  array['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do nothing;
create policy documents_bucket_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy documents_bucket_select on storage.objects for select to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy documents_bucket_delete on storage.objects for delete to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ------------------------------------------------------------ profile goals
alter table public.profiles
  add column goals text[] not null default '{}'
    check (goals <@ array['find_job','get_clients','learn_skills','get_certified','start_business','find_mentor']::text[]),
  add constraint profiles_onboarding_step_range check (onboarding_step between 0 and 6);
grant update (goals, onboarding_step) on public.profiles to authenticated;

-- ---------------------------------------------------------- completeness
create or replace function public.profile_completeness(p public.profiles)
returns jsonb language sql stable security definer set search_path = public as $$
  with items(key, weight, done) as (values
    ('full_name', 15, length(trim(coalesce(p.full_name, ''))) > 0),
    ('headline',  10, length(trim(coalesce(p.headline, ''))) > 0),
    ('location',  10, p.city is not null and p.region is not null),
    ('bio',       10, length(trim(coalesce(p.bio, ''))) > 0),
    ('skills',    25, (select count(*) from public.user_skills where user_id = p.id) >= 5),
    ('goals',     10, cardinality(p.goals) > 0),
    ('cv',        10, exists (select 1 from public.documents where user_id = p.id and kind = 'cv')),
    ('contact',   10, p.phone is not null
                      or exists (select 1 from auth.users u where u.id = p.id and u.email is not null))
  )
  select jsonb_build_object(
    'score', coalesce(sum(weight) filter (where done), 0)::int,
    'missing', coalesce(jsonb_agg(key order by weight desc) filter (where not done), '[]'::jsonb))
  from items;
$$;
revoke all on function public.profile_completeness(public.profiles) from public, anon;
grant execute on function public.profile_completeness(public.profiles) to authenticated;

create or replace function public.profiles_refresh_completeness()
returns trigger language plpgsql set search_path = public as $$
begin
  new.completeness := (public.profile_completeness(new) ->> 'score')::int;
  return new;
end;
$$;
create trigger profiles_completeness before insert or update on public.profiles
  for each row execute function public.profiles_refresh_completeness();

-- Touch the profile when related rows change so the stored score refreshes.
create or replace function public.touch_profile_completeness()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set updated_at = now() where id = coalesce(new.user_id, old.user_id);
  return coalesce(new, old);
end;
$$;
create trigger user_skills_touch after insert or delete on public.user_skills
  for each row execute function public.touch_profile_completeness();
create trigger documents_touch after insert or delete on public.documents
  for each row execute function public.touch_profile_completeness();

-- Details for the UI (score + missing keys) for the caller's own profile.
create or replace function public.my_profile_completeness()
returns jsonb language sql stable security invoker set search_path = public as $$
  select public.profile_completeness(p) from public.profiles p where p.id = auth.uid();
$$;
grant execute on function public.my_profile_completeness() to authenticated;
