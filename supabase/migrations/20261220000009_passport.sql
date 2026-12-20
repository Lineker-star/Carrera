-- 0009 Skill Passport: handles, experience, education, portfolio, endorsements,
-- credentials (signed by the server), public profile + verification RPCs, buckets.

-- ------------------------------------------------------------------ handles
grant update (handle, avatar_path) on public.profiles to authenticated;

create or replace function public.guard_handle()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.handle is distinct from old.handle and new.handle is not null
     and new.handle::text = any (array['admin','administrator','support','help','carrera','api','www','mail','root','system',
       'moderator','staff','team','jobs','learn','org','settings','verify','u','null','undefined','me']) then
    raise exception 'handle_reserved' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger profiles_guard_handle before update of handle on public.profiles
  for each row execute function public.guard_handle();

-- --------------------------------------------------------------- experiences
create table public.experiences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  title text not null check (char_length(title) between 2 and 120),
  company text not null check (char_length(company) between 2 and 120),
  org_id uuid references public.organizations on delete set null,
  location text check (char_length(location) <= 120),
  start_date date not null,
  end_date date,
  description text check (char_length(description) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date is null or end_date >= start_date)
);
create index experiences_user_idx on public.experiences (user_id, start_date desc);

create table public.educations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  institution text not null check (char_length(institution) between 2 and 160),
  org_id uuid references public.organizations on delete set null,
  degree text not null check (char_length(degree) between 2 and 160),
  field text check (char_length(field) <= 160),
  start_year smallint not null check (start_year between 1950 and 2100),
  end_year smallint check (end_year between 1950 and 2100),
  description text check (char_length(description) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_year is null or end_year >= start_year)
);
create index educations_user_idx on public.educations (user_id, start_year desc);

create table public.portfolio_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  title text not null check (char_length(title) between 2 and 120),
  description text check (char_length(description) <= 2000),
  url text check (url ~* '^https?://[^\s]+$' and char_length(url) <= 300),
  media_paths text[] not null default '{}' check (cardinality(media_paths) <= 6),
  skills uuid[] not null default '{}' check (cardinality(skills) <= 10),
  visibility text not null default 'public' check (visibility in ('public','private')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index portfolio_user_idx on public.portfolio_items (user_id, created_at desc);

-- own-folder constraint for uploaded media
create or replace function public.portfolio_paths_ok(p_user uuid, p_paths text[])
returns boolean language sql immutable set search_path = '' as $$
  select coalesce(bool_and(x like p_user::text || '/%' and x !~ '\.\.'), true) from unnest(p_paths) x;
$$;

create trigger experiences_touch before update on public.experiences for each row execute function public.set_updated_at();
create trigger educations_touch before update on public.educations for each row execute function public.set_updated_at();
create trigger portfolio_touch before update on public.portfolio_items for each row execute function public.set_updated_at();

alter table public.experiences enable row level security;
alter table public.educations enable row level security;
alter table public.portfolio_items enable row level security;
revoke all on public.experiences, public.educations, public.portfolio_items from anon, authenticated;
grant select, delete on public.experiences, public.educations, public.portfolio_items to authenticated;
grant insert (user_id, title, company, location, start_date, end_date, description) on public.experiences to authenticated;
grant update (title, company, location, start_date, end_date, description) on public.experiences to authenticated;
grant insert (user_id, institution, degree, field, start_year, end_year, description) on public.educations to authenticated;
grant update (institution, degree, field, start_year, end_year, description) on public.educations to authenticated;
grant insert (user_id, title, description, url, media_paths, skills, visibility) on public.portfolio_items to authenticated;
grant update (title, description, url, media_paths, skills, visibility) on public.portfolio_items to authenticated;

create policy experiences_own on public.experiences for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy educations_own on public.educations for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy portfolio_own on public.portfolio_items for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.portfolio_paths_ok(user_id, media_paths));
create policy experiences_admin on public.experiences for select to authenticated using (public.is_admin());
create policy educations_admin on public.educations for select to authenticated using (public.is_admin());
create policy portfolio_admin on public.portfolio_items for select to authenticated using (public.is_admin());

-- ------------------------------------------------------- user_skills policies
-- Owners may edit/remove skills that are self-declared or endorsement-backed; verified ones are locked.
drop policy user_skills_update_own on public.user_skills;
drop policy user_skills_delete_own on public.user_skills;
create policy user_skills_update_own on public.user_skills for update to authenticated
  using (user_id = (select auth.uid()) and source in ('self','endorsement'))
  with check (user_id = (select auth.uid()) and source in ('self','endorsement'));
create policy user_skills_delete_own on public.user_skills for delete to authenticated
  using (user_id = (select auth.uid()) and source in ('self','endorsement'));

-- -------------------------------------------------------------- endorsements
create table public.endorsements (
  endorser_id uuid not null references auth.users on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  skill_id uuid not null references public.skills on delete cascade,
  comment text check (char_length(comment) <= 300),
  created_at timestamptz not null default now(),
  primary key (endorser_id, user_id, skill_id),
  check (endorser_id <> user_id)
);
create index endorsements_user_skill_idx on public.endorsements (user_id, skill_id);
alter table public.endorsements enable row level security;
revoke all on public.endorsements from anon, authenticated;
grant select, delete on public.endorsements to authenticated;  -- inserts go through endorse_skill()
create policy endorsements_select on public.endorsements for select to authenticated
  using (endorser_id = (select auth.uid()) or user_id = (select auth.uid()) or public.is_admin());
create policy endorsements_delete_own on public.endorsements for delete to authenticated
  using (endorser_id = (select auth.uid()));

create or replace function public.sync_endorsement_count()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_user uuid; v_skill uuid; n int;
begin
  v_user := coalesce(new.user_id, old.user_id);
  v_skill := coalesce(new.skill_id, old.skill_id);
  select count(*) into n from public.endorsements where user_id = v_user and skill_id = v_skill;
  update public.user_skills
     set endorsement_count = n,
         source = case when source = 'self' and n >= 3 then 'endorsement'::public.skill_source
                       when source = 'endorsement' and n < 3 then 'self'::public.skill_source
                       else source end
   where user_id = v_user and skill_id = v_skill;
  return null;
end;
$$;
create trigger endorsements_sync after insert or delete on public.endorsements
  for each row execute function public.sync_endorsement_count();

-- Anti-abuse: signed in + onboarded, not self, target has the skill and a public profile,
-- max 10 endorsements per rolling day, max 3 per endorsed person per day.
create or replace function public.endorse_skill(p_user uuid, p_skill uuid, p_comment text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  if me = p_user then raise exception 'cannot_endorse_self' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.profiles where id = me and onboarding_step >= 6 and deleted_at is null) then
    raise exception 'onboarding_required' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.profiles where id = p_user and deleted_at is null
                  and coalesce(visibility ->> 'profile', 'private') = 'public') then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.user_skills where user_id = p_user and skill_id = p_skill) then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  if (select count(*) from public.endorsements where endorser_id = me and created_at > now() - interval '1 day') >= 10 then
    raise exception 'endorsement_limit' using errcode = 'P0001';
  end if;
  if (select count(*) from public.endorsements where endorser_id = me and user_id = p_user and created_at > now() - interval '1 day') >= 3 then
    raise exception 'endorsement_limit' using errcode = 'P0001';
  end if;
  insert into public.endorsements (endorser_id, user_id, skill_id, comment)
  values (me, p_user, p_skill, nullif(btrim(p_comment), ''));
end;
$$;
revoke all on function public.endorse_skill(uuid, uuid, text) from public, anon;
grant execute on function public.endorse_skill(uuid, uuid, text) to authenticated;

-- --------------------------------------------------------------- credentials
create table public.credentials (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  type text not null check (type in ('course_certificate','assessment_badge','org_attestation')),
  title jsonb not null,
  issuer_org_id uuid references public.organizations on delete set null,
  issuer_name text not null,
  issued_at timestamptz not null default now(),
  expires_at timestamptz,
  status public.credential_status not null default 'active',
  verification_code text not null unique check (verification_code ~ '^[A-Z0-9-]{8,24}$'),
  payload jsonb not null,
  signature text not null,
  key_id text not null,
  is_public boolean not null default true,
  revoked_reason text,
  source_ref uuid,
  created_at timestamptz not null default now()
);
create index credentials_user_idx on public.credentials (user_id, issued_at desc);
create unique index credentials_source_uidx on public.credentials (user_id, type, source_ref) where source_ref is not null;
alter table public.credentials enable row level security;
revoke all on public.credentials from anon, authenticated;
grant select on public.credentials to authenticated;
grant update (is_public) on public.credentials to authenticated;     -- owner toggles wallet visibility only
create policy credentials_select_own on public.credentials for select to authenticated
  using (user_id = (select auth.uid()));
create policy credentials_select_issuer on public.credentials for select to authenticated
  using (issuer_org_id is not null and public.has_org_role(issuer_org_id, '{owner,admin}'));
create policy credentials_select_admin on public.credentials for select to authenticated using (public.is_admin());
create policy credentials_update_visibility on public.credentials for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
-- no insert/delete policy: credentials are created by the server with the signing key (service role).

create or replace function public.verify_credential(p_code text)
returns table (
  verification_code text, type text, title jsonb, issuer_name text, holder_name text,
  issued_at timestamptz, expires_at timestamptz, status public.credential_status,
  revoked_reason text, payload jsonb, signature text, key_id text
) language sql stable security definer set search_path = '' as $$
  select c.verification_code, c.type, c.title, c.issuer_name,
         (select p.full_name from public.profiles p where p.id = c.user_id),
         c.issued_at, c.expires_at,
         case when c.status = 'active' and c.expires_at is not null and c.expires_at < now()
              then 'expired'::public.credential_status else c.status end,
         c.revoked_reason, c.payload, c.signature, c.key_id
    from public.credentials c
   where c.verification_code = upper(btrim(p_code))
   limit 1;
$$;
revoke all on function public.verify_credential(text) from public;
grant execute on function public.verify_credential(text) to anon, authenticated;

-- Staff/issuer revocation (writes the audit log).
create or replace function public.revoke_credential(p_code text, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare c public.credentials;
begin
  select * into c from public.credentials where verification_code = upper(btrim(p_code));
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  if not (public.is_admin() or (c.issuer_org_id is not null and public.has_org_role(c.issuer_org_id, '{owner,admin}'))) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if coalesce(btrim(p_reason), '') = '' then raise exception 'notes_required' using errcode = 'P0001'; end if;
  update public.credentials set status = 'revoked', revoked_reason = btrim(p_reason) where id = c.id;
  perform public.write_audit_log('credential.revoked', 'credential', c.id::text,
    jsonb_build_object('status', c.status), jsonb_build_object('status', 'revoked', 'reason', btrim(p_reason)));
end;
$$;
revoke all on function public.revoke_credential(text, text) from public, anon;
grant execute on function public.revoke_credential(text, text) to authenticated;

-- ------------------------------------------------------------ public profile
create or replace function public.get_public_profile(p_handle text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare p public.profiles; v jsonb; res jsonb;
begin
  select * into p from public.profiles
   where handle = p_handle::extensions.citext and deleted_at is null;
  if not found or coalesce(p.visibility ->> 'profile', 'private') <> 'public' then return null; end if;
  v := p.visibility;
  res := jsonb_build_object(
    'id', p.id, 'handle', p.handle, 'full_name', p.full_name, 'headline', p.headline,
    'region', p.region, 'city', p.city, 'country_code', p.country_code,
    'avatar_path', p.avatar_path, 'open_to_work', p.open_to_work);
  if coalesce(v ->> 'bio', 'public') = 'public' then res := res || jsonb_build_object('bio', p.bio); end if;
  if coalesce(v ->> 'skills', 'public') = 'public' then
    res := res || jsonb_build_object('skills', coalesce((
      select jsonb_agg(jsonb_build_object('skill_id', s.id, 'slug', s.slug, 'name', s.name,
               'level', us.level, 'source', us.source, 'endorsements', us.endorsement_count)
               order by us.level desc, s.slug)
        from public.user_skills us join public.skills s on s.id = us.skill_id
       where us.user_id = p.id), '[]'::jsonb));
  end if;
  if coalesce(v ->> 'experience', 'public') = 'public' then
    res := res || jsonb_build_object('experience', coalesce((
      select jsonb_agg(jsonb_build_object('title', e.title, 'company', e.company, 'location', e.location,
               'start_date', e.start_date, 'end_date', e.end_date, 'description', e.description)
               order by e.start_date desc)
        from public.experiences e where e.user_id = p.id), '[]'::jsonb));
  end if;
  if coalesce(v ->> 'education', 'public') = 'public' then
    res := res || jsonb_build_object('education', coalesce((
      select jsonb_agg(jsonb_build_object('institution', d.institution, 'degree', d.degree, 'field', d.field,
               'start_year', d.start_year, 'end_year', d.end_year) order by d.start_year desc)
        from public.educations d where d.user_id = p.id), '[]'::jsonb));
  end if;
  if coalesce(v ->> 'portfolio', 'public') = 'public' then
    res := res || jsonb_build_object('portfolio', coalesce((
      select jsonb_agg(jsonb_build_object('title', i.title, 'description', i.description, 'url', i.url,
               'media_paths', i.media_paths) order by i.created_at desc)
        from public.portfolio_items i where i.user_id = p.id and i.visibility = 'public'), '[]'::jsonb));
  end if;
  if coalesce(v ->> 'credentials', 'public') = 'public' then
    res := res || jsonb_build_object('credentials', coalesce((
      select jsonb_agg(jsonb_build_object('code', c.verification_code, 'title', c.title, 'issuer_name', c.issuer_name,
               'issued_at', c.issued_at, 'type', c.type) order by c.issued_at desc)
        from public.credentials c
       where c.user_id = p.id and c.is_public and c.status = 'active'
         and (c.expires_at is null or c.expires_at > now())), '[]'::jsonb));
  end if;
  return res;
end;
$$;
revoke all on function public.get_public_profile(text) from public;
grant execute on function public.get_public_profile(text) to anon, authenticated;

-- ------------------------------------------------------------------ buckets
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('avatars', 'avatars', true, 204800, array['image/jpeg','image/png','image/webp']),
  ('portfolio-media', 'portfolio-media', true, 3145728, array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do nothing;

create policy avatars_write on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy avatars_update on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy avatars_delete on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy portfolio_media_write on storage.objects for insert to authenticated
  with check (bucket_id = 'portfolio-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy portfolio_media_delete on storage.objects for delete to authenticated
  using (bucket_id = 'portfolio-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
