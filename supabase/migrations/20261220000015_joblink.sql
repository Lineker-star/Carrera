-- 0015 JobLink + ATS (MASTER_SPEC §4D, §9.4, §9.5, §9.6)
-- jobs, job_skills, applications (+ private reviews, events, interviews), saved jobs, alerts, reports,
-- notifications (in-app, expanded in Phase 9), domain_events outbox, search/match RPCs, risk scoring, cron.

set check_function_bodies = off; -- SQL functions below reference tables created later in this file

-- ============================================================ shared plumbing
create table public.domain_events (
  id bigint generated always as identity primary key,
  type text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  processed_at timestamptz,
  attempts int not null default 0,
  last_error text
);
alter table public.domain_events enable row level security; -- no policies: service role / SECURITY DEFINER only
revoke all on public.domain_events from anon, authenticated;
create index domain_events_pending_idx on public.domain_events (created_at) where processed_at is null;

create or replace function public.emit_event(p_type text, p_payload jsonb)
returns void language sql security definer set search_path = '' as $$
  insert into public.domain_events (type, payload) values (p_type, coalesce(p_payload, '{}'::jsonb));
$$;
revoke all on function public.emit_event(text, jsonb) from public, anon, authenticated;

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  kind text not null check (char_length(kind) between 2 and 60),
  title jsonb not null check (title ? 'en' and title ? 'fr'),
  body jsonb not null default '{"en":"","fr":""}'::jsonb,
  link text check (link is null or link ~ '^/'),
  data jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.notifications enable row level security;
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;
revoke all on public.notifications from anon, authenticated;
grant select, delete on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
create policy notifications_select_own on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy notifications_update_own on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy notifications_delete_own on public.notifications for delete to authenticated using (user_id = (select auth.uid()));

create or replace function public.notify_user(p_user uuid, p_kind text, p_title jsonb, p_body jsonb, p_link text, p_data jsonb default '{}'::jsonb)
returns void language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, kind, title, body, link, data) values (p_user, p_kind, p_title, p_body, p_link, coalesce(p_data, '{}'::jsonb));
$$;
revoke all on function public.notify_user(uuid, text, jsonb, jsonb, text, jsonb) from public, anon, authenticated;

create or replace function public.mark_notifications_read(p_ids uuid[] default null)
returns int language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if auth.uid() is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  update public.notifications set read_at = now()
   where user_id = auth.uid() and read_at is null and (p_ids is null or id = any (p_ids));
  get diagnostics n = row_count;
  return n;
end;
$$;
grant execute on function public.mark_notifications_read(uuid[]) to authenticated;

-- ===================================================================== jobs
create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations on delete cascade,
  posted_by uuid references auth.users on delete set null,
  title text not null check (char_length(title) between 3 and 140),
  description text not null default '' check (char_length(description) <= 12000),
  responsibilities text not null default '' check (char_length(responsibilities) <= 6000),
  requirements text not null default '' check (char_length(requirements) <= 6000),
  type public.job_type not null default 'full_time',
  workplace public.workplace_type not null default 'onsite',
  country_code char(2) not null default 'CM',
  region text check (char_length(region) <= 80),
  city text check (char_length(city) <= 80),
  salary_min_minor bigint check (salary_min_minor >= 0),
  salary_max_minor bigint check (salary_max_minor >= 0),
  currency char(3) not null default 'XAF',
  salary_period text not null default 'month' check (salary_period in ('month','year','hour','project')),
  salary_visible boolean not null default true,
  experience_level text check (experience_level in ('entry','junior','mid','senior','lead')),
  education_level text check (education_level in ('none','secondary','vocational','bachelor','master','phd')),
  languages text[] not null default '{}' check (cardinality(languages) <= 6),
  openings int not null default 1 check (openings between 1 and 500),
  apply_method text not null default 'platform' check (apply_method in ('platform','external_url','email')),
  apply_url text check (char_length(apply_url) <= 300),
  screening_questions jsonb not null default '[]'::jsonb
    check (jsonb_typeof(screening_questions) = 'array' and jsonb_array_length(screening_questions) <= 8),
  status public.job_status not null default 'draft',
  review_notes text,
  expires_at timestamptz,
  published_at timestamptz,
  risk_score int not null default 0 check (risk_score between 0 and 100),
  risk_flags text[] not null default '{}',
  view_count int not null default 0,
  application_count int not null default 0,
  search tsvector generated always as (
    to_tsvector('simple', public.immutable_unaccent(
      coalesce(title,'') || ' ' || coalesce(description,'') || ' ' || coalesce(requirements,'') || ' ' || coalesce(city,'')))
  ) stored,
  embedding extensions.vector(768),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (salary_max_minor is null or salary_min_minor is null or salary_max_minor >= salary_min_minor),
  check (apply_method = 'platform' or apply_url is not null),
  check (apply_method <> 'external_url' or apply_url ~* '^https://'),
  check (apply_method <> 'email' or apply_url ~* '^[^\s@]+@[^\s@]+\.[^\s@]+$')
);
alter table public.jobs enable row level security;
create index jobs_org_idx on public.jobs (org_id, status);
create index jobs_status_idx on public.jobs (status, published_at desc);
create index jobs_search_idx on public.jobs using gin (search);
create index jobs_title_trgm_idx on public.jobs using gin (title extensions.gin_trgm_ops);
create trigger jobs_touch before update on public.jobs for each row execute function public.set_updated_at();

create table public.job_skills (
  job_id uuid not null references public.jobs on delete cascade,
  skill_id uuid not null references public.skills on delete cascade,
  required boolean not null default true,
  min_level smallint not null default 1 check (min_level between 1 and 5),
  primary key (job_id, skill_id)
);
alter table public.job_skills enable row level security;
create index job_skills_skill_idx on public.job_skills (skill_id);

-- ------------------------------------------------------------------ helpers
create or replace function public.job_org(p_job uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select org_id from public.jobs where id = p_job;
$$;

create or replace function public.can_manage_job(p_job uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.has_org_role((select org_id from public.jobs where id = p_job), '{owner,admin,recruiter}');
$$;

create or replace function public.job_is_open(p_job uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.jobs where id = p_job and status = 'published' and (expires_at is null or expires_at > now()));
$$;

create or replace function public.application_status_label(p_status public.application_status)
returns jsonb language sql immutable set search_path = '' as $$
  select case p_status
    when 'applied' then '{"en":"Applied","fr":"Postulée"}'::jsonb
    when 'screening' then '{"en":"Screening","fr":"En présélection"}'::jsonb
    when 'interview' then '{"en":"Interview","fr":"Entretien"}'::jsonb
    when 'offer' then '{"en":"Offer","fr":"Offre"}'::jsonb
    when 'hired' then '{"en":"Hired","fr":"Embauché"}'::jsonb
    when 'rejected' then '{"en":"Not selected","fr":"Non retenue"}'::jsonb
    else '{"en":"Withdrawn","fr":"Retirée"}'::jsonb end;
$$;

-- ------------------------------------------------------- risk scoring trigger
create or replace function public.job_risk_before()
returns trigger language plpgsql set search_path = '' as $$
declare
  txt text; score int := 0; flags text[] := '{}'; monthly numeric; verified boolean;
begin
  txt := public.immutable_unaccent(lower(coalesce(new.title,'') || ' ' || coalesce(new.description,'') || ' ' ||
         coalesce(new.responsibilities,'') || ' ' || coalesce(new.requirements,'')));
  if txt ~ '(frais (de )?(dossier|inscription|traitement|formation|visa|recrutement)|payer (les )?frais|paiement (avant|prealable)|verser|acompte|caution|registration fee|processing fee|application fee|pay (a|the) fee|training fee|western union|moneygram|send money|envoyer de l.argent|transfert (d.argent|mobile))' then
    score := score + 50; flags := flags || 'asks_payment';
  end if;
  if (new.apply_method = 'email' and new.apply_url ~* '@(gmail|yahoo|ymail|hotmail|outlook|live|icloud|protonmail|aol)\.')
     or txt ~ '[a-z0-9._-]+@(gmail|yahoo|ymail|hotmail|outlook|live|icloud|protonmail|aol)\.' then
    score := score + 15; flags := flags || 'personal_email';
  end if;
  if (new.apply_method <> 'platform' and new.apply_url ~* '(wa\.me|whatsapp)') or
     (new.apply_method <> 'platform' and txt ~ 'whatsapp' and txt !~ '@') then
    score := score + 20; flags := flags || 'whatsapp_only';
  end if;
  monthly := case new.salary_period when 'year' then coalesce(new.salary_max_minor, new.salary_min_minor, 0) / 12.0
                                    when 'hour' then coalesce(new.salary_max_minor, new.salary_min_minor, 0) * 160.0
                                    when 'project' then 0
                                    else coalesce(new.salary_max_minor, new.salary_min_minor, 0) end;
  if new.currency = 'XAF' and monthly > 3000000 and coalesce(new.experience_level, 'entry') in ('entry','junior') then
    score := score + 25; flags := flags || 'salary_too_high';
  end if;
  if char_length(coalesce(new.description,'')) < 80 then
    score := score + 10; flags := flags || 'thin_description';
  end if;
  select (verification = 'verified') into verified from public.organizations where id = new.org_id;
  if not coalesce(verified, false) then score := score + 10; flags := flags || 'unverified_org'; end if;
  new.risk_score := least(score, 100);
  new.risk_flags := flags;

  -- editing a live job cannot bypass moderation
  if tg_op = 'UPDATE' and old.status in ('published','paused') and new.status = old.status
     and (new.title, new.description, new.responsibilities, new.requirements, new.apply_method, new.apply_url,
          new.salary_min_minor, new.salary_max_minor)
         is distinct from
         (old.title, old.description, old.responsibilities, old.requirements, old.apply_method, old.apply_url,
          old.salary_min_minor, old.salary_max_minor)
     and (not coalesce(verified, false) or new.risk_score >= 40) then
    new.status := 'pending_review';
    new.published_at := old.published_at;
  end if;
  return new;
end;
$$;
create trigger jobs_risk before insert or update on public.jobs for each row execute function public.job_risk_before();

-- ------------------------------------------------------------------- RLS jobs
revoke all on public.jobs, public.job_skills from anon, authenticated;
grant select (id, org_id, posted_by, title, description, responsibilities, requirements, type, workplace, country_code,
              region, city, salary_min_minor, salary_max_minor, currency, salary_period, salary_visible, experience_level,
              education_level, languages, openings, apply_method, apply_url, screening_questions, status, review_notes,
              expires_at, published_at, view_count, application_count, created_at, updated_at)
  on public.jobs to anon, authenticated;
grant insert (org_id, posted_by, title, description, responsibilities, requirements, type, workplace, country_code,
              region, city, salary_min_minor, salary_max_minor, currency, salary_period, salary_visible, experience_level,
              education_level, languages, openings, apply_method, apply_url, screening_questions, expires_at)
  on public.jobs to authenticated;
grant update (title, description, responsibilities, requirements, type, workplace, country_code,
              region, city, salary_min_minor, salary_max_minor, currency, salary_period, salary_visible, experience_level,
              education_level, languages, openings, apply_method, apply_url, screening_questions, expires_at)
  on public.jobs to authenticated;
grant delete on public.jobs to authenticated;

create policy jobs_select_public on public.jobs for select to anon, authenticated
  using (status = 'published' and (expires_at is null or expires_at > now()));
create policy jobs_select_org on public.jobs for select to authenticated
  using (public.has_org_role(org_id, '{owner,admin,recruiter}'));
create policy jobs_select_staff on public.jobs for select to authenticated using (public.is_staff());
create policy jobs_insert on public.jobs for insert to authenticated
  with check (posted_by = (select auth.uid()) and public.has_org_role(org_id, '{owner,admin,recruiter}'));
create policy jobs_update on public.jobs for update to authenticated
  using (public.has_org_role(org_id, '{owner,admin,recruiter}') and status in ('draft','rejected','published','paused'))
  with check (public.has_org_role(org_id, '{owner,admin,recruiter}'));
create policy jobs_delete on public.jobs for delete to authenticated
  using (public.has_org_role(org_id, '{owner,admin,recruiter}') and status in ('draft','rejected') and application_count = 0);

grant select on public.job_skills to anon, authenticated;
grant insert, update, delete on public.job_skills to authenticated;
create policy job_skills_select on public.job_skills for select to anon, authenticated
  using (public.job_is_open(job_id) or public.can_manage_job(job_id) or public.is_staff());
create policy job_skills_write on public.job_skills for all to authenticated
  using (public.can_manage_job(job_id)) with check (public.can_manage_job(job_id));

-- ----------------------------------------------------------- job lifecycle RPCs
create or replace function public.submit_job(p_job uuid)
returns public.job_status language plpgsql security definer set search_path = '' as $$
declare j public.jobs; verified boolean; open_count int; target public.job_status;
begin
  select * into j from public.jobs where id = p_job for update;
  if not found or not public.has_org_role(j.org_id, '{owner,admin,recruiter}') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if j.status not in ('draft','rejected') then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  if char_length(btrim(j.description)) < 50 then raise exception 'job_incomplete' using errcode = 'P0001'; end if;
  select (verification = 'verified') into verified from public.organizations where id = j.org_id;
  if not coalesce(verified, false) then
    select count(*) into open_count from public.jobs
     where org_id = j.org_id and status in ('pending_review','published','paused') and id <> j.id;
    if open_count >= 3 then raise exception 'job_limit_reached' using errcode = 'P0001'; end if;
  end if;
  target := case when coalesce(verified, false) and j.risk_score < 40 then 'published' else 'pending_review' end;
  update public.jobs
     set status = target,
         review_notes = null,
         published_at = case when target = 'published' then coalesce(published_at, now()) else published_at end,
         expires_at = coalesce(expires_at, now() + interval '30 days')
   where id = p_job;
  perform public.write_audit_log('job.submitted', 'job', p_job, jsonb_build_object('status', j.status),
    jsonb_build_object('status', target, 'risk_score', j.risk_score, 'risk_flags', to_jsonb(j.risk_flags)));
  perform public.emit_event('job.' || case when target = 'published' then 'published' else 'submitted' end,
    jsonb_build_object('job_id', p_job, 'org_id', j.org_id));
  return target;
end;
$$;
grant execute on function public.submit_job(uuid) to authenticated;

create or replace function public.set_job_status(p_job uuid, p_status public.job_status)
returns void language plpgsql security definer set search_path = '' as $$
declare j public.jobs; verified boolean;
begin
  select * into j from public.jobs where id = p_job for update;
  if not found or not public.has_org_role(j.org_id, '{owner,admin,recruiter}') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_status = 'paused' and j.status = 'published' then
    update public.jobs set status = 'paused' where id = p_job;
  elsif p_status = 'published' and j.status = 'paused' then
    select (verification = 'verified') into verified from public.organizations where id = j.org_id;
    if not coalesce(verified, false) and j.risk_score >= 40 then raise exception 'invalid_state' using errcode = 'P0001'; end if;
    update public.jobs set status = 'published', expires_at = greatest(coalesce(expires_at, now()), now() + interval '7 days') where id = p_job;
  elsif p_status = 'closed' and j.status in ('published','paused','pending_review') then
    update public.jobs set status = 'closed' where id = p_job;
  else
    raise exception 'invalid_state' using errcode = 'P0001';
  end if;
  perform public.write_audit_log('job.status', 'job', p_job, jsonb_build_object('status', j.status), jsonb_build_object('status', p_status));
end;
$$;
grant execute on function public.set_job_status(uuid, public.job_status) to authenticated;

create or replace function public.review_job(p_job uuid, p_approve boolean, p_notes text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare j public.jobs;
begin
  if not public.is_staff() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into j from public.jobs where id = p_job for update;
  if not found or j.status <> 'pending_review' then raise exception 'request_not_pending' using errcode = 'P0001'; end if;
  if p_approve then
    update public.jobs set status = 'published', review_notes = null, published_at = coalesce(published_at, now()),
           expires_at = coalesce(expires_at, now() + interval '30 days') where id = p_job;
    perform public.emit_event('job.published', jsonb_build_object('job_id', p_job, 'org_id', j.org_id));
  else
    if coalesce(btrim(p_notes), '') = '' then raise exception 'notes_required' using errcode = 'P0001'; end if;
    update public.jobs set status = 'rejected', review_notes = btrim(p_notes) where id = p_job;
  end if;
  if j.posted_by is not null then
    perform public.notify_user(j.posted_by, 'job.review',
      case when p_approve then '{"en":"Your job was approved","fr":"Votre offre a été approuvée"}'::jsonb
           else '{"en":"Your job was not approved","fr":"Votre offre n''a pas été approuvée"}'::jsonb end,
      jsonb_build_object('en', j.title, 'fr', j.title) || case when p_approve then '{}'::jsonb else jsonb_build_object('en', j.title || ' — ' || btrim(p_notes), 'fr', j.title || ' — ' || btrim(p_notes)) end,
      '/org/' || (select slug::text from public.organizations where id = j.org_id) || '/jobs/' || p_job::text,
      jsonb_build_object('job_id', p_job, 'approved', p_approve));
  end if;
  perform public.write_audit_log(case when p_approve then 'job.approved' else 'job.rejected' end, 'job', p_job,
    jsonb_build_object('status', j.status), jsonb_build_object('approved', p_approve, 'notes', p_notes, 'risk', j.risk_score));
end;
$$;
grant execute on function public.review_job(uuid, boolean, text) to authenticated;

create or replace function public.moderation_queue()
returns table (id uuid, title text, org_id uuid, org_name text, org_slug text, org_verified boolean, risk_score int,
               risk_flags text[], description text, type public.job_type, city text, apply_method text, apply_url text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_staff() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
    select j.id, j.title, j.org_id, o.name, o.slug::text, (o.verification = 'verified'), j.risk_score, j.risk_flags,
           j.description, j.type, j.city, j.apply_method, j.apply_url, j.created_at
      from public.jobs j join public.organizations o on o.id = j.org_id
     where j.status = 'pending_review'
     order by j.risk_score desc, j.created_at;
end;
$$;
grant execute on function public.moderation_queue() to authenticated;

create or replace function public.expire_jobs()
returns int language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  update public.jobs set status = 'closed' where status in ('published','paused') and expires_at is not null and expires_at < now();
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke all on function public.expire_jobs() from public, anon, authenticated;
select cron.schedule('expire-jobs', '30 2 * * *', $$select public.expire_jobs()$$);

create or replace function public.bump_job_view(p_job uuid)
returns void language sql security definer set search_path = '' as $$
  update public.jobs set view_count = view_count + 1
   where id = p_job and status = 'published' and not public.is_org_member(org_id);
$$;
grant execute on function public.bump_job_view(uuid) to anon, authenticated;

-- ------------------------------------------------------------------- matching
create or replace function public.job_match(p_job uuid, p_user uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  j public.jobs; p public.profiles; r record; tw numeric := 0; sf numeric := 0; w numeric; f numeric;
  overlap numeric; loc numeric := 0; rec numeric; n int := 0; score int;
  matched jsonb := '[]'::jsonb; partial jsonb := '[]'::jsonb; missing jsonb := '[]'::jsonb; age_days numeric;
begin
  select * into j from public.jobs where id = p_job;
  if not found then return null; end if;
  select * into p from public.profiles where id = p_user;
  for r in
    select js.required, js.min_level, s.name, us.level as have
      from public.job_skills js
      join public.skills s on s.id = js.skill_id
      left join public.user_skills us on us.skill_id = js.skill_id and us.user_id = p_user
     where js.job_id = p_job
  loop
    n := n + 1;
    w := case when r.required then 2 else 1 end;
    tw := tw + w;
    if r.have is null then
      missing := missing || jsonb_build_array(jsonb_build_object('name', r.name, 'required', r.required, 'min_level', r.min_level));
    else
      f := least(r.have::numeric / greatest(r.min_level, 1), 1);
      sf := sf + w * f;
      if r.have >= r.min_level then
        matched := matched || jsonb_build_array(jsonb_build_object('name', r.name, 'required', r.required));
      else
        partial := partial || jsonb_build_array(jsonb_build_object('name', r.name, 'required', r.required, 'have', r.have, 'min_level', r.min_level));
      end if;
    end if;
  end loop;
  overlap := case when tw = 0 then 0.5 else sf / tw end;
  if j.workplace = 'remote' then loc := 1;
  elsif p.city is not null and j.city is not null and lower(p.city) = lower(j.city) then loc := 1;
  elsif p.region is not null and j.region is not null and lower(p.region) = lower(j.region) then loc := 0.6;
  end if;
  age_days := extract(epoch from (now() - coalesce(j.published_at, j.created_at))) / 86400;
  rec := case when age_days <= 7 then 1 when age_days <= 30 then 0.6 else 0.3 end;
  -- vector similarity joins the formula after Phase 7 embeddings (0.5 skills / 0.3 vector / 0.1 location / 0.1 recency)
  score := round(100 * (0.7 * overlap + 0.2 * loc + 0.1 * rec));
  return jsonb_build_object('score', score, 'matched', matched, 'partial', partial, 'missing', missing,
                            'total', n, 'location', loc);
end;
$$;
revoke all on function public.job_match(uuid, uuid) from public, anon, authenticated;

create or replace function public.match_job_for_me(p_job uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when auth.uid() is null or not (public.job_is_open(p_job) or public.can_manage_job(p_job)) then null
              else public.job_match(p_job, auth.uid()) end;
$$;
grant execute on function public.match_job_for_me(uuid) to authenticated;

create or replace function public.job_search_ids(p_query text, p_filters jsonb, p_since timestamptz default null)
returns table (id uuid, rank real) language sql stable security definer set search_path = '' as $$
  with q as (
    select case when coalesce(btrim(p_query), '') = '' then null
                else to_tsquery('simple', (
                  select string_agg(w || ':*', ' & ')
                    from unnest(regexp_split_to_array(public.immutable_unaccent(lower(btrim(p_query))), '[^[:alnum:]]+')) w
                   where w <> '')) end as tsq
  )
  select j.id, case when q.tsq is null then 0::real else ts_rank(j.search, q.tsq) end
    from public.jobs j
    join public.organizations o on o.id = j.org_id
    cross join q
   where j.status = 'published' and (j.expires_at is null or j.expires_at > now())
     and (q.tsq is null or j.search @@ q.tsq)
     and (p_since is null or j.published_at > p_since)
     and (not (p_filters ? 'types') or j.type::text = any (select jsonb_array_elements_text(p_filters -> 'types')))
     and (not (p_filters ? 'workplaces') or j.workplace::text = any (select jsonb_array_elements_text(p_filters -> 'workplaces')))
     and (coalesce(p_filters ->> 'city', '') = '' or public.immutable_unaccent(lower(j.city)) = public.immutable_unaccent(lower(p_filters ->> 'city')))
     and (coalesce(p_filters ->> 'region', '') = '' or public.immutable_unaccent(lower(j.region)) = public.immutable_unaccent(lower(p_filters ->> 'region')))
     and (coalesce(p_filters ->> 'experience', '') = '' or j.experience_level = p_filters ->> 'experience')
     and (coalesce(p_filters ->> 'salary_min', '') = '' or (j.salary_visible and j.salary_max_minor >= (p_filters ->> 'salary_min')::bigint))
     and (coalesce((p_filters ->> 'verified_only')::boolean, false) = false or o.verification = 'verified')
     and (coalesce(p_filters ->> 'posted_days', '') = '' or j.published_at >= now() - ((p_filters ->> 'posted_days')::int || ' days')::interval)
     and (not (p_filters ? 'skill_ids') or exists (
            select 1 from public.job_skills js
             where js.job_id = j.id and js.skill_id::text = any (select jsonb_array_elements_text(p_filters -> 'skill_ids'))));
$$;
revoke all on function public.job_search_ids(text, jsonb, timestamptz) from public, anon, authenticated;

create or replace function public.search_jobs(
  p_query text default null, p_filters jsonb default '{}'::jsonb, p_sort text default 'new',
  p_limit int default 12, p_offset int default 0)
returns table (id uuid, title text, type public.job_type, workplace public.workplace_type, city text, region text,
               salary_min_minor bigint, salary_max_minor bigint, currency char(3), salary_period text, salary_visible boolean,
               published_at timestamptz, org_id uuid, org_name text, org_slug text, org_verified boolean,
               match_score int, saved boolean, total bigint)
language sql stable security definer set search_path = '' as $$
  with base as (
    select j.id, j.title, j.type, j.workplace, j.city, j.region, j.salary_min_minor, j.salary_max_minor, j.currency,
           j.salary_period, j.salary_visible, j.published_at, j.org_id, o.name as org_name, o.slug::text as org_slug,
           (o.verification = 'verified') as org_verified, ids.rank,
           case when p_sort = 'match' and auth.uid() is not null then (public.job_match(j.id, auth.uid()) ->> 'score')::int end as ms
      from public.job_search_ids(p_query, coalesce(p_filters, '{}'::jsonb)) ids
      join public.jobs j on j.id = ids.id
      join public.organizations o on o.id = j.org_id
  ), paged as (
    select b.*, count(*) over () as total
      from base b
     order by (case when p_sort = 'match' then b.ms end) desc nulls last,
              (case when p_sort = 'relevance' then b.rank end) desc nulls last,
              (case when p_sort = 'salary' then b.salary_max_minor end) desc nulls last,
              b.published_at desc, b.id
     limit least(coalesce(p_limit, 12), 50) offset greatest(coalesce(p_offset, 0), 0)
  )
  select pg.id, pg.title, pg.type, pg.workplace, pg.city, pg.region, pg.salary_min_minor, pg.salary_max_minor, pg.currency,
         pg.salary_period, pg.salary_visible, pg.published_at, pg.org_id, pg.org_name, pg.org_slug, pg.org_verified,
         coalesce(pg.ms, case when auth.uid() is null then null else (public.job_match(pg.id, auth.uid()) ->> 'score')::int end),
         case when auth.uid() is null then false else exists (select 1 from public.saved_jobs sj where sj.user_id = auth.uid() and sj.job_id = pg.id) end,
         pg.total
    from paged pg
   order by (case when p_sort = 'match' then pg.ms end) desc nulls last,
            (case when p_sort = 'relevance' then pg.rank end) desc nulls last,
            (case when p_sort = 'salary' then pg.salary_max_minor end) desc nulls last,
            pg.published_at desc, pg.id;
$$;
grant execute on function public.search_jobs(text, jsonb, text, int, int) to anon, authenticated;

-- ------------------------------------------------------------- saved + alerts
create table public.saved_jobs (
  user_id uuid not null references auth.users on delete cascade,
  job_id uuid not null references public.jobs on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, job_id)
);
alter table public.saved_jobs enable row level security;
revoke all on public.saved_jobs from anon, authenticated;
grant select, insert, delete on public.saved_jobs to authenticated;
create policy saved_jobs_select on public.saved_jobs for select to authenticated using (user_id = (select auth.uid()));
create policy saved_jobs_insert on public.saved_jobs for insert to authenticated
  with check (user_id = (select auth.uid()) and public.job_is_open(job_id));
create policy saved_jobs_delete on public.saved_jobs for delete to authenticated using (user_id = (select auth.uid()));

create table public.job_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  name text not null check (char_length(name) between 2 and 80),
  query text check (char_length(query) <= 120),
  filters jsonb not null default '{}'::jsonb,
  frequency text not null default 'daily' check (frequency in ('instant','daily','weekly')),
  channels text[] not null default '{in_app,email}',
  active boolean not null default true,
  last_sent_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.job_alerts enable row level security;
create index job_alerts_user_idx on public.job_alerts (user_id);
revoke all on public.job_alerts from anon, authenticated;
grant select, delete on public.job_alerts to authenticated;
grant insert (user_id, name, query, filters, frequency, channels) on public.job_alerts to authenticated;
grant update (name, frequency, channels, active) on public.job_alerts to authenticated;
create policy job_alerts_all on public.job_alerts for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create or replace function public.job_alerts_limit()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.job_alerts where user_id = new.user_id) >= 10 then
    raise exception 'alert_limit' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger job_alerts_limit before insert on public.job_alerts for each row execute function public.job_alerts_limit();

create or replace function public.process_job_alerts(p_frequency text)
returns int language plpgsql security definer set search_path = '' as $$
declare a record; ids uuid[]; sent int := 0; n int;
begin
  for a in select * from public.job_alerts where active and frequency = p_frequency loop
    select coalesce(array_agg(s.id), '{}') into ids
      from public.job_search_ids(a.query, a.filters, coalesce(a.last_sent_at, a.created_at)) s;
    n := coalesce(cardinality(ids), 0);
    if n > 0 then
      if 'in_app' = any (a.channels) then
        perform public.notify_user(a.user_id, 'job.alert',
          jsonb_build_object('en', n || ' new jobs for “' || a.name || '”', 'fr', n || ' nouvelles offres pour « ' || a.name || ' »'),
          jsonb_build_object('en', 'Open the search to see them.', 'fr', 'Ouvrez la recherche pour les voir.'),
          '/jobs/alerts', jsonb_build_object('alert_id', a.id, 'job_ids', to_jsonb(ids)));
      end if;
      perform public.emit_event('job_alert.digest', jsonb_build_object('alert_id', a.id, 'user_id', a.user_id, 'job_ids', to_jsonb(ids), 'channels', to_jsonb(a.channels)));
      sent := sent + 1;
    end if;
    update public.job_alerts set last_sent_at = now() where id = a.id;
  end loop;
  return sent;
end;
$$;
revoke all on function public.process_job_alerts(text) from public, anon, authenticated;
select cron.schedule('job-alerts-instant', '5 * * * *', $$select public.process_job_alerts('instant')$$);
select cron.schedule('job-alerts-daily', '0 6 * * *', $$select public.process_job_alerts('daily')$$);
select cron.schedule('job-alerts-weekly', '0 6 * * 1', $$select public.process_job_alerts('weekly')$$);

-- ============================================================== applications
create table public.applications (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs on delete cascade,
  applicant_id uuid not null references auth.users on delete cascade,
  status public.application_status not null default 'applied',
  cover_letter text check (char_length(cover_letter) <= 4000),
  document_id uuid references public.documents on delete set null,
  answers jsonb not null default '[]'::jsonb,
  match_score int check (match_score between 0 and 100),
  match_explanation jsonb,
  source text not null default 'platform',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (job_id, applicant_id)
);
alter table public.applications enable row level security;
create index applications_job_idx on public.applications (job_id, status);
create index applications_applicant_idx on public.applications (applicant_id, created_at desc);
create trigger applications_touch before update on public.applications for each row execute function public.set_updated_at();

create table public.application_reviews (
  application_id uuid primary key references public.applications on delete cascade,
  rating smallint check (rating between 1 and 5),
  updated_by uuid references auth.users on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.application_reviews enable row level security;

create table public.application_events (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications on delete cascade,
  actor_id uuid references auth.users on delete set null,
  kind text not null check (kind in ('status_change','note','message','interview')),
  from_status public.application_status,
  to_status public.application_status,
  body text check (char_length(body) <= 4000),
  created_at timestamptz not null default now()
);
alter table public.application_events enable row level security;
create index application_events_app_idx on public.application_events (application_id, created_at);

create table public.interviews (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications on delete cascade,
  scheduled_at timestamptz not null,
  duration_min int not null default 30 check (duration_min between 10 and 480),
  mode text not null check (mode in ('video','phone','onsite')),
  location_or_link text check (char_length(location_or_link) <= 300),
  interviewer_ids uuid[] not null default '{}' check (cardinality(interviewer_ids) <= 10),
  status text not null default 'scheduled' check (status in ('scheduled','cancelled','completed')),
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now()
);
alter table public.interviews enable row level security;
create index interviews_app_idx on public.interviews (application_id, scheduled_at);

create or replace function public.application_job(p_app uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select job_id from public.applications where id = p_app;
$$;

create or replace function public.can_manage_application(p_app uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.can_manage_job((select job_id from public.applications where id = p_app));
$$;

create or replace function public.is_applicant(p_app uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.applications where id = p_app and applicant_id = auth.uid());
$$;

revoke all on public.applications, public.application_reviews, public.application_events, public.interviews from anon, authenticated;
grant select on public.applications, public.application_reviews, public.application_events, public.interviews to authenticated;
create policy applications_select on public.applications for select to authenticated
  using (applicant_id = (select auth.uid()) or public.can_manage_job(job_id));
create policy reviews_select on public.application_reviews for select to authenticated
  using (public.can_manage_application(application_id));
create policy events_select_org on public.application_events for select to authenticated
  using (public.can_manage_application(application_id));
create policy events_select_applicant on public.application_events for select to authenticated
  using (kind <> 'note' and public.is_applicant(application_id));
create policy interviews_select on public.interviews for select to authenticated
  using (public.is_applicant(application_id) or public.can_manage_application(application_id));

-- ---------------------------------------------------------------- apply
create or replace function public.apply_to_job(p_job uuid, p_cover text, p_document uuid, p_answers jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  j public.jobs; me uuid := auth.uid(); app uuid; q jsonb; a jsonb; norm jsonb := '[]'::jsonb; m jsonb; recent int; rec uuid;
  applicant_name text;
begin
  if me is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  if coalesce((select onboarding_step from public.profiles where id = me), 0) < 6 then
    raise exception 'onboarding_required' using errcode = 'P0001';
  end if;
  select * into j from public.jobs where id = p_job;
  if not found or j.status <> 'published' or (j.expires_at is not null and j.expires_at < now()) then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  if j.apply_method <> 'platform' then raise exception 'apply_external' using errcode = 'P0001'; end if;
  if public.is_org_member(j.org_id) then raise exception 'cannot_apply_own_org' using errcode = 'P0001'; end if;
  if p_document is not null and not exists (select 1 from public.documents where id = p_document and user_id = me and kind = 'cv') then
    raise exception 'invalid_document' using errcode = 'P0001';
  end if;
  select count(*) into recent from public.applications where applicant_id = me and created_at > now() - interval '1 day';
  if recent >= 30 then raise exception 'application_limit' using errcode = 'P0001'; end if;
  for q in select * from jsonb_array_elements(j.screening_questions) loop
    select x into a from jsonb_array_elements(coalesce(p_answers, '[]'::jsonb)) x where x ->> 'id' = q ->> 'id' limit 1;
    if coalesce((q ->> 'required')::boolean, false) and coalesce(btrim(a ->> 'answer'), '') = '' then
      raise exception 'answer_required' using errcode = 'P0001';
    end if;
    norm := norm || jsonb_build_array(jsonb_build_object(
      'id', q ->> 'id', 'question', q ->> 'text', 'answer', left(coalesce(a ->> 'answer', ''), 1000)));
  end loop;
  m := public.job_match(p_job, me);
  begin
    insert into public.applications (job_id, applicant_id, cover_letter, document_id, answers, match_score, match_explanation)
    values (p_job, me, nullif(btrim(coalesce(p_cover, '')), ''), p_document, norm, (m ->> 'score')::int, m)
    returning id into app;
  exception when unique_violation then
    raise exception 'already_applied' using errcode = 'P0001';
  end;
  insert into public.application_events (application_id, actor_id, kind, to_status) values (app, me, 'status_change', 'applied');
  update public.jobs set application_count = application_count + 1 where id = p_job;
  select coalesce(full_name, '') into applicant_name from public.profiles where id = me;
  for rec in select user_id from public.organization_members
              where org_id = j.org_id and role in ('owner','admin','recruiter') and accepted_at is not null loop
    perform public.notify_user(rec, 'application.received',
      jsonb_build_object('en', 'New application', 'fr', 'Nouvelle candidature'),
      jsonb_build_object('en', coalesce(nullif(applicant_name, ''), 'A candidate') || ' applied to ' || j.title,
                         'fr', coalesce(nullif(applicant_name, ''), 'Un candidat') || ' a postulé à ' || j.title),
      '/org/' || (select slug::text from public.organizations where id = j.org_id) || '/jobs/' || p_job::text || '/ats',
      jsonb_build_object('application_id', app, 'job_id', p_job));
  end loop;
  perform public.notify_user(me, 'application.sent',
    jsonb_build_object('en', 'Application sent', 'fr', 'Candidature envoyée'),
    jsonb_build_object('en', 'Your application for ' || j.title || ' was sent.', 'fr', 'Votre candidature pour ' || j.title || ' a été envoyée.'),
    '/applications/' || app::text, jsonb_build_object('application_id', app));
  perform public.emit_event('application.created', jsonb_build_object('application_id', app, 'job_id', p_job, 'applicant_id', me));
  return app;
end;
$$;
grant execute on function public.apply_to_job(uuid, text, uuid, jsonb) to authenticated;

create or replace function public.withdraw_application(p_app uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare ap public.applications;
begin
  select * into ap from public.applications where id = p_app and applicant_id = auth.uid() for update;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  if ap.status in ('hired','rejected','withdrawn') then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  update public.applications set status = 'withdrawn' where id = p_app;
  insert into public.application_events (application_id, actor_id, kind, from_status, to_status)
  values (p_app, auth.uid(), 'status_change', ap.status, 'withdrawn');
end;
$$;
grant execute on function public.withdraw_application(uuid) to authenticated;

-- internal: one status transition with timeline event + notification
create or replace function public.apply_status_change(p_app uuid, p_status public.application_status, p_body text)
returns void language plpgsql security definer set search_path = '' as $$
declare ap public.applications; j public.jobs; lbl jsonb;
begin
  select * into ap from public.applications where id = p_app for update;
  select * into j from public.jobs where id = ap.job_id;
  if ap.status in ('withdrawn') or ap.status = p_status then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  update public.applications set status = p_status where id = p_app;
  insert into public.application_events (application_id, actor_id, kind, from_status, to_status, body)
  values (p_app, auth.uid(), 'status_change', ap.status, p_status, nullif(btrim(coalesce(p_body, '')), ''));
  lbl := public.application_status_label(p_status);
  perform public.notify_user(ap.applicant_id, 'application.status',
    jsonb_build_object('en', 'Application update', 'fr', 'Mise à jour de candidature'),
    jsonb_build_object('en', j.title || ': ' || (lbl ->> 'en') || coalesce(' — ' || nullif(btrim(p_body), ''), ''),
                       'fr', j.title || ' : ' || (lbl ->> 'fr') || coalesce(' — ' || nullif(btrim(p_body), ''), '')),
    '/applications/' || p_app::text, jsonb_build_object('application_id', p_app, 'status', p_status));
  perform public.emit_event('application.status_changed',
    jsonb_build_object('application_id', p_app, 'applicant_id', ap.applicant_id, 'job_id', ap.job_id, 'status', p_status,
                       'message', nullif(btrim(coalesce(p_body, '')), '')));
end;
$$;
revoke all on function public.apply_status_change(uuid, public.application_status, text) from public, anon, authenticated;

create or replace function public.move_application(p_app uuid, p_status public.application_status, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_manage_application(p_app) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_status = 'withdrawn' then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  perform public.apply_status_change(p_app, p_status, p_note);
end;
$$;
grant execute on function public.move_application(uuid, public.application_status, text) to authenticated;

create or replace function public.bulk_reject(p_apps uuid[], p_message text)
returns int language plpgsql security definer set search_path = '' as $$
declare aid uuid; n int := 0; st public.application_status;
begin
  if cardinality(p_apps) > 100 then raise exception 'invalid_input' using errcode = 'P0001'; end if;
  foreach aid in array p_apps loop
    if not public.can_manage_application(aid) then raise exception 'forbidden' using errcode = '42501'; end if;
    select a.status into st from public.applications a where a.id = aid;
    if st not in ('rejected','withdrawn','hired') then
      perform public.apply_status_change(aid, 'rejected', p_message);
      n := n + 1;
    end if;
  end loop;
  return n;
end;
$$;
grant execute on function public.bulk_reject(uuid[], text) to authenticated;

create or replace function public.rate_application(p_app uuid, p_rating int)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_manage_application(p_app) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_rating is not null and p_rating not between 1 and 5 then raise exception 'invalid_input' using errcode = 'P0001'; end if;
  insert into public.application_reviews (application_id, rating, updated_by) values (p_app, p_rating, auth.uid())
  on conflict (application_id) do update set rating = excluded.rating, updated_by = excluded.updated_by, updated_at = now();
end;
$$;
grant execute on function public.rate_application(uuid, int) to authenticated;

create or replace function public.add_application_note(p_app uuid, p_body text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_manage_application(p_app) then raise exception 'forbidden' using errcode = '42501'; end if;
  if coalesce(btrim(p_body), '') = '' or char_length(p_body) > 4000 then raise exception 'invalid_input' using errcode = 'P0001'; end if;
  insert into public.application_events (application_id, actor_id, kind, body) values (p_app, auth.uid(), 'note', btrim(p_body));
end;
$$;
grant execute on function public.add_application_note(uuid, text) to authenticated;

create or replace function public.schedule_interview(
  p_app uuid, p_at timestamptz, p_duration int, p_mode text, p_location text, p_interviewers uuid[])
returns uuid language plpgsql security definer set search_path = '' as $$
declare ap public.applications; j public.jobs; iv uuid; who uuid;
begin
  if not public.can_manage_application(p_app) then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into ap from public.applications where id = p_app for update;
  select * into j from public.jobs where id = ap.job_id;
  if ap.status in ('rejected','withdrawn','hired') then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  if p_at < now() then raise exception 'invalid_date' using errcode = 'P0001'; end if;
  foreach who in array coalesce(p_interviewers, '{}') loop
    if not exists (select 1 from public.organization_members where org_id = j.org_id and user_id = who and accepted_at is not null) then
      raise exception 'invalid_input' using errcode = 'P0001';
    end if;
  end loop;
  insert into public.interviews (application_id, scheduled_at, duration_min, mode, location_or_link, interviewer_ids, created_by)
  values (p_app, p_at, p_duration, p_mode, nullif(btrim(coalesce(p_location, '')), ''), coalesce(p_interviewers, '{}'), auth.uid())
  returning id into iv;
  insert into public.application_events (application_id, actor_id, kind, body)
  values (p_app, auth.uid(), 'interview', to_char(p_at at time zone 'Africa/Douala', 'YYYY-MM-DD HH24:MI') || ' · ' || p_mode);
  if ap.status in ('applied','screening') then
    perform public.apply_status_change(p_app, 'interview', null);
  end if;
  perform public.notify_user(ap.applicant_id, 'interview.scheduled',
    jsonb_build_object('en', 'Interview scheduled', 'fr', 'Entretien programmé'),
    jsonb_build_object('en', j.title || ' — ' || to_char(p_at at time zone 'Africa/Douala', 'DD Mon YYYY HH24:MI') || ' (Douala time)',
                       'fr', j.title || ' — ' || to_char(p_at at time zone 'Africa/Douala', 'DD/MM/YYYY HH24:MI') || ' (heure de Douala)'),
    '/applications/' || p_app::text, jsonb_build_object('application_id', p_app, 'interview_id', iv));
  perform public.emit_event('interview.scheduled', jsonb_build_object('interview_id', iv, 'application_id', p_app, 'applicant_id', ap.applicant_id));
  return iv;
end;
$$;
grant execute on function public.schedule_interview(uuid, timestamptz, int, text, text, uuid[]) to authenticated;

create or replace function public.cancel_interview(p_interview uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare iv public.interviews; ap public.applications;
begin
  select * into iv from public.interviews where id = p_interview;
  if not found or not public.can_manage_application(iv.application_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.interviews set status = 'cancelled' where id = p_interview;
  select * into ap from public.applications where id = iv.application_id;
  perform public.notify_user(ap.applicant_id, 'interview.cancelled',
    jsonb_build_object('en', 'Interview cancelled', 'fr', 'Entretien annulé'),
    jsonb_build_object('en', 'Your interview was cancelled.', 'fr', 'Votre entretien a été annulé.'),
    '/applications/' || ap.id::text, jsonb_build_object('application_id', ap.id));
end;
$$;
grant execute on function public.cancel_interview(uuid) to authenticated;

-- ATS read models (names/skills of applicants are only exposed to recruiters of that job)
create or replace function public.job_applications(p_job uuid)
returns table (id uuid, status public.application_status, applicant_id uuid, full_name text, headline text, city text,
               match_score int, rating smallint, created_at timestamptz, updated_at timestamptz, next_interview timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_manage_job(p_job) then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
    select a.id, a.status, a.applicant_id, p.full_name, p.headline, p.city, a.match_score, r.rating, a.created_at, a.updated_at,
           (select min(i.scheduled_at) from public.interviews i where i.application_id = a.id and i.status = 'scheduled' and i.scheduled_at > now())
      from public.applications a
      join public.profiles p on p.id = a.applicant_id
      left join public.application_reviews r on r.application_id = a.id
     where a.job_id = p_job
     order by a.created_at desc;
end;
$$;
grant execute on function public.job_applications(uuid) to authenticated;

create or replace function public.get_candidate(p_app uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare ap public.applications; res jsonb;
begin
  if not public.can_manage_application(p_app) then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into ap from public.applications where id = p_app;
  select jsonb_build_object(
    'application', jsonb_build_object('id', ap.id, 'job_id', ap.job_id, 'status', ap.status, 'cover_letter', ap.cover_letter,
       'answers', ap.answers, 'match_score', ap.match_score, 'match_explanation', ap.match_explanation, 'created_at', ap.created_at,
       'document_id', ap.document_id,
       'document_name', (select original_name from public.documents where id = ap.document_id),
       'rating', (select rating from public.application_reviews where application_id = ap.id)),
    'profile', (select jsonb_build_object('id', p.id, 'full_name', p.full_name, 'headline', p.headline, 'bio', p.bio, 'city', p.city,
                  'region', p.region, 'phone', p.phone, 'handle', case when p.visibility ->> 'profile' = 'public' then p.handle end)
                  from public.profiles p where p.id = ap.applicant_id),
    'skills', coalesce((select jsonb_agg(jsonb_build_object('name', s.name, 'level', us.level, 'source', us.source,
                  'endorsements', us.endorsement_count) order by us.level desc)
                  from public.user_skills us join public.skills s on s.id = us.skill_id where us.user_id = ap.applicant_id), '[]'::jsonb),
    'experiences', coalesce((select jsonb_agg(jsonb_build_object('title', e.title, 'company', e.company, 'start_date', e.start_date,
                  'end_date', e.end_date) order by e.start_date desc)
                  from public.experiences e where e.user_id = ap.applicant_id), '[]'::jsonb),
    'educations', coalesce((select jsonb_agg(jsonb_build_object('institution', d.institution, 'degree', d.degree, 'field', d.field,
                  'end_year', d.end_year) order by d.start_year desc)
                  from public.educations d where d.user_id = ap.applicant_id), '[]'::jsonb),
    'credentials', coalesce((select jsonb_agg(jsonb_build_object('title', c.title, 'issuer', c.issuer_name, 'code', c.verification_code,
                  'issued_at', c.issued_at) order by c.issued_at desc)
                  from public.credentials c where c.user_id = ap.applicant_id and c.status = 'active' and c.is_public), '[]'::jsonb),
    'events', coalesce((select jsonb_agg(jsonb_build_object('id', ev.id, 'kind', ev.kind, 'from', ev.from_status, 'to', ev.to_status,
                  'body', ev.body, 'actor', (select full_name from public.profiles where id = ev.actor_id), 'created_at', ev.created_at)
                  order by ev.created_at)
                  from public.application_events ev where ev.application_id = ap.id), '[]'::jsonb),
    'interviews', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'scheduled_at', i.scheduled_at, 'duration_min', i.duration_min,
                  'mode', i.mode, 'location', i.location_or_link, 'status', i.status) order by i.scheduled_at)
                  from public.interviews i where i.application_id = ap.id), '[]'::jsonb)
  ) into res;
  return res;
end;
$$;
grant execute on function public.get_candidate(uuid) to authenticated;

-- authorisation for CV download: returns the storage path only to recruiters of the job
create or replace function public.application_document_path(p_app uuid)
returns text language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_manage_application(p_app) then raise exception 'forbidden' using errcode = '42501'; end if;
  return (select d.storage_path from public.applications a join public.documents d on d.id = a.document_id where a.id = p_app);
end;
$$;
grant execute on function public.application_document_path(uuid) to authenticated;

-- ===================================================================== talent
create table public.talent_invites (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations on delete cascade,
  job_id uuid not null references public.jobs on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  invited_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now(),
  unique (job_id, user_id)
);
alter table public.talent_invites enable row level security;
revoke all on public.talent_invites from anon, authenticated;
grant select on public.talent_invites to authenticated;
create policy talent_invites_select on public.talent_invites for select to authenticated
  using (public.has_org_role(org_id, '{owner,admin,recruiter}'));

create or replace function public.search_talent(
  p_org uuid, p_query text default null, p_skill_ids uuid[] default null, p_city text default null,
  p_limit int default 12, p_offset int default 0)
returns table (user_id uuid, full_name text, headline text, city text, region text, handle text, skills jsonb, total bigint)
language plpgsql stable security definer set search_path = '' as $$
declare q text := nullif(public.immutable_unaccent(lower(btrim(coalesce(p_query, '')))), '');
begin
  if not public.has_org_role(p_org, '{owner,admin,recruiter}') then raise exception 'forbidden' using errcode = '42501'; end if;
  if not exists (select 1 from public.organizations where id = p_org and verification = 'verified') then
    raise exception 'verification_required' using errcode = 'P0001';
  end if;
  return query
    with cand as (
      select p.id, p.full_name, p.headline, p.city, p.region,
             case when p.visibility ->> 'profile' = 'public' then p.handle::text end as handle
        from public.profiles p
       where p.open_to_work and p.deleted_at is null and p.onboarding_step >= 6
         and not exists (select 1 from public.organization_members m where m.org_id = p_org and m.user_id = p.id)
         and (coalesce(p_city, '') = '' or public.immutable_unaccent(lower(p.city)) = public.immutable_unaccent(lower(p_city)))
         and (p_skill_ids is null or cardinality(p_skill_ids) = 0 or
              (select count(*) from public.user_skills us where us.user_id = p.id and us.skill_id = any (p_skill_ids)) = cardinality(p_skill_ids))
         and (q is null
              or public.immutable_unaccent(lower(coalesce(p.headline, '') || ' ' || coalesce(p.bio, ''))) like '%' || q || '%'
              or exists (select 1 from public.user_skills us join public.skills s on s.id = us.skill_id
                          where us.user_id = p.id and s.search_text like '%' || q || '%'))
    )
    select c.id, c.full_name, c.headline, c.city, c.region, c.handle,
           coalesce((select jsonb_agg(jsonb_build_object('name', s.name, 'level', us.level, 'source', us.source) order by us.level desc)
                       from (select * from public.user_skills u where u.user_id = c.id order by u.level desc limit 6) us
                       join public.skills s on s.id = us.skill_id), '[]'::jsonb),
           count(*) over ()
      from cand c
     order by c.full_name nulls last
     limit least(coalesce(p_limit, 12), 50) offset greatest(coalesce(p_offset, 0), 0);
end;
$$;
grant execute on function public.search_talent(uuid, text, uuid[], text, int, int) to authenticated;

create or replace function public.match_candidates_for_job(p_job uuid, p_limit int default 10)
returns table (user_id uuid, full_name text, headline text, city text, score int, matched int, total int)
language plpgsql stable security definer set search_path = '' as $$
declare j public.jobs;
begin
  select * into j from public.jobs where id = p_job;
  if not found or not public.can_manage_job(p_job) then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
    select p.id, p.full_name, p.headline, p.city, (mm.m ->> 'score')::int,
           jsonb_array_length(mm.m -> 'matched'), (mm.m ->> 'total')::int
      from (
        select us.user_id, count(*) as overlap
          from public.user_skills us join public.job_skills js on js.skill_id = us.skill_id and js.job_id = p_job
         group by us.user_id order by overlap desc limit 100
      ) cand
      join public.profiles p on p.id = cand.user_id
      cross join lateral (select public.job_match(p_job, p.id) as m) mm
     where p.open_to_work and p.deleted_at is null
       and not exists (select 1 from public.organization_members om where om.org_id = j.org_id and om.user_id = p.id)
       and not exists (select 1 from public.applications a where a.job_id = p_job and a.applicant_id = p.id)
     order by (mm.m ->> 'score')::int desc
     limit least(coalesce(p_limit, 10), 30);
end;
$$;
grant execute on function public.match_candidates_for_job(uuid, int) to authenticated;

create or replace function public.invite_candidate(p_job uuid, p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare j public.jobs; todays int;
begin
  select * into j from public.jobs where id = p_job;
  if not found or not public.can_manage_job(p_job) then raise exception 'forbidden' using errcode = '42501'; end if;
  if j.status <> 'published' then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.organizations where id = j.org_id and verification = 'verified') then
    raise exception 'verification_required' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.profiles where id = p_user and open_to_work and deleted_at is null) then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  select count(*) into todays from public.talent_invites where org_id = j.org_id and created_at > now() - interval '1 day';
  if todays >= 20 then raise exception 'invite_limit' using errcode = 'P0001'; end if;
  begin
    insert into public.talent_invites (org_id, job_id, user_id, invited_by) values (j.org_id, p_job, p_user, auth.uid());
  exception when unique_violation then
    raise exception 'already_invited' using errcode = 'P0001';
  end;
  perform public.notify_user(p_user, 'job.invite',
    jsonb_build_object('en', 'A company invited you to apply', 'fr', 'Une entreprise vous invite à postuler'),
    jsonb_build_object('en', (select name from public.organizations where id = j.org_id) || ' invited you to apply to ' || j.title,
                       'fr', (select name from public.organizations where id = j.org_id) || ' vous invite à postuler : ' || j.title),
    '/j/' || p_job::text, jsonb_build_object('job_id', p_job));
end;
$$;
grant execute on function public.invite_candidate(uuid, uuid) to authenticated;

-- ===================================================================== reports
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users on delete cascade,
  target_type text not null check (target_type in ('job','user','org','course','message','review')),
  target_id uuid not null,
  reason text not null check (reason in ('scam','payment_request','discrimination','spam','inappropriate','other')),
  details text check (char_length(details) <= 2000),
  status text not null default 'open' check (status in ('open','resolved','dismissed')),
  resolver_id uuid references auth.users on delete set null,
  resolution text check (char_length(resolution) <= 2000),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  unique (reporter_id, target_type, target_id)
);
alter table public.reports enable row level security;
create index reports_open_idx on public.reports (status, created_at) where status = 'open';
create index reports_target_idx on public.reports (target_type, target_id);
revoke all on public.reports from anon, authenticated;
grant select on public.reports to authenticated;
create policy reports_select_own on public.reports for select to authenticated using (reporter_id = (select auth.uid()));
create policy reports_select_staff on public.reports for select to authenticated using (public.is_staff());

create or replace function public.report_target(p_type text, p_id uuid, p_reason text, p_details text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); recent int; open_count int; j public.jobs; exists_ boolean;
begin
  if me is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  exists_ := case p_type
    when 'job' then exists (select 1 from public.jobs where id = p_id and status in ('published','paused'))
    when 'course' then exists (select 1 from public.courses where id = p_id and status = 'published')
    when 'org' then exists (select 1 from public.organizations where id = p_id)
    when 'user' then exists (select 1 from public.profiles where id = p_id) and p_id <> me
    else false end;
  if not coalesce(exists_, false) then raise exception 'not_found' using errcode = 'P0001'; end if;
  select count(*) into recent from public.reports where reporter_id = me and created_at > now() - interval '1 day';
  if recent >= 10 then raise exception 'report_limit' using errcode = 'P0001'; end if;
  begin
    insert into public.reports (reporter_id, target_type, target_id, reason, details)
    values (me, p_type, p_id, p_reason, nullif(btrim(coalesce(p_details, '')), ''));
  exception when unique_violation then
    raise exception 'already_reported' using errcode = 'P0001';
  end;
  if p_type = 'job' then
    select count(*) into open_count from public.reports where target_type = 'job' and target_id = p_id and status = 'open';
    select * into j from public.jobs where id = p_id;
    if open_count >= 3 and j.status = 'published' then
      update public.jobs set status = 'pending_review' where id = p_id;
      perform public.write_audit_log('job.auto_paused', 'job', p_id, jsonb_build_object('status', 'published'),
        jsonb_build_object('status', 'pending_review', 'open_reports', open_count));
    end if;
  end if;
end;
$$;
grant execute on function public.report_target(text, uuid, text, text) to authenticated;

create or replace function public.open_reports()
returns table (id uuid, target_type text, target_id uuid, reason text, details text, created_at timestamptz,
               target_label text, reports_on_target bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_staff() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
    select r.id, r.target_type, r.target_id, r.reason, r.details, r.created_at,
           case r.target_type when 'job' then (select title from public.jobs where id = r.target_id)
                              when 'course' then (select title from public.courses where id = r.target_id)
                              when 'org' then (select name from public.organizations where id = r.target_id)
                              else r.target_id::text end,
           (select count(*) from public.reports x where x.target_type = r.target_type and x.target_id = r.target_id and x.status = 'open')
      from public.reports r where r.status = 'open' order by r.created_at;
end;
$$;
grant execute on function public.open_reports() to authenticated;

create or replace function public.resolve_report(p_report uuid, p_dismiss boolean, p_resolution text, p_takedown boolean default false)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.reports; j public.jobs;
begin
  if not public.is_staff() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into r from public.reports where id = p_report for update;
  if not found or r.status <> 'open' then raise exception 'request_not_pending' using errcode = 'P0001'; end if;
  if coalesce(btrim(p_resolution), '') = '' then raise exception 'notes_required' using errcode = 'P0001'; end if;
  update public.reports set status = case when p_dismiss then 'dismissed' else 'resolved' end, resolver_id = auth.uid(),
         resolution = btrim(p_resolution), resolved_at = now() where id = p_report;
  if p_takedown and not p_dismiss then
    if r.target_type = 'job' then
      select * into j from public.jobs where id = r.target_id;
      update public.jobs set status = 'rejected', review_notes = btrim(p_resolution) where id = r.target_id;
      if j.posted_by is not null then
        perform public.notify_user(j.posted_by, 'job.removed',
          jsonb_build_object('en', 'Your job was removed', 'fr', 'Votre offre a été retirée'),
          jsonb_build_object('en', j.title || ' — ' || btrim(p_resolution), 'fr', j.title || ' — ' || btrim(p_resolution)),
          null, jsonb_build_object('job_id', j.id));
      end if;
    end if;
    -- other target types: moderation actions arrive with their own admin screens (Phase 9)
    update public.reports set status = 'resolved', resolver_id = auth.uid(), resolution = btrim(p_resolution), resolved_at = now()
     where target_type = r.target_type and target_id = r.target_id and status = 'open';
  end if;
  perform public.write_audit_log('report.resolved', r.target_type, r.target_id, jsonb_build_object('status', 'open'),
    jsonb_build_object('dismissed', p_dismiss, 'takedown', p_takedown, 'resolution', p_resolution));
end;
$$;
grant execute on function public.resolve_report(uuid, boolean, text, boolean) to authenticated;

-- ============================================================ public job page
create or replace function public.get_public_job(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare j public.jobs; me uuid := auth.uid(); manage boolean; staff boolean; res jsonb;
begin
  select * into j from public.jobs where id = p_id;
  if not found then return null; end if;
  manage := public.has_org_role(j.org_id, '{owner,admin,recruiter}');
  staff := public.is_staff();
  if not ((j.status = 'published' and (j.expires_at is null or j.expires_at > now())) or manage or staff) then return null; end if;
  select jsonb_build_object(
    'job', to_jsonb(j) - 'embedding' - 'search' - case when staff then '' else 'risk_score' end - case when staff then '' else 'risk_flags' end,
    'org', (select jsonb_build_object('id', o.id, 'name', o.name, 'slug', o.slug, 'verified', o.verification = 'verified',
              'city', o.city, 'website', o.website, 'industry', o.industry, 'size_range', o.size_range) from public.organizations o where o.id = j.org_id),
    'skills', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'required', js.required, 'min_level', js.min_level)
                 order by js.required desc, s.slug) from public.job_skills js join public.skills s on s.id = js.skill_id where js.job_id = j.id), '[]'::jsonb),
    'match', case when me is null then null else public.job_match(j.id, me) end,
    'saved', me is not null and exists (select 1 from public.saved_jobs where user_id = me and job_id = j.id),
    'application', case when me is null then null else (select jsonb_build_object('id', a.id, 'status', a.status) from public.applications a where a.job_id = j.id and a.applicant_id = me) end,
    'can_manage', manage,
    'member', me is not null and public.is_org_member(j.org_id)
  ) into res;
  return res;
end;
$$;
grant execute on function public.get_public_job(uuid) to anon, authenticated;
