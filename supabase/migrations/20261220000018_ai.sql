-- Phase 7: AI Career Assistant — usage/quotas, call log, conversations, CV analyses, interview coach,
-- embedding queue + semantic search, vector part of job matching, admin usage summary.
set check_function_bodies = off;

-- ---------------------------------------------------------------- conversations (assistant chat)
create table public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  title text not null default '' check (char_length(title) <= 120),
  messages jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index ai_conversations_user_idx on public.ai_conversations (user_id, updated_at desc);
alter table public.ai_conversations enable row level security;
create policy ai_conversations_own on public.ai_conversations for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, delete on public.ai_conversations to authenticated;
grant insert (user_id, title, messages) on public.ai_conversations to authenticated;
grant update (title, messages, updated_at) on public.ai_conversations to authenticated;

-- ---------------------------------------------------------------- call log (written by the server only)
create table public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  conversation_id uuid references public.ai_conversations on delete set null,
  feature text not null check (feature in ('chat','cv','path','coach','letter','embed')),
  model text not null default '',
  input_tokens int not null default 0,
  output_tokens int not null default 0,
  cost_micro_usd bigint not null default 0,
  latency_ms int not null default 0,
  status text not null default 'ok' check (status in ('ok','error','blocked')),
  error text,
  created_at timestamptz not null default now()
);
create index ai_messages_created_idx on public.ai_messages (created_at desc);
create index ai_messages_user_idx on public.ai_messages (user_id, created_at desc);
alter table public.ai_messages enable row level security;
create policy ai_messages_select_own on public.ai_messages for select to authenticated
  using (user_id = (select auth.uid()));
grant select on public.ai_messages to authenticated;

create table public.ai_usage_daily (
  user_id uuid not null references auth.users on delete cascade,
  day date not null default ((now() at time zone 'utc')::date),
  messages int not null default 0,
  input_tokens bigint not null default 0,
  output_tokens bigint not null default 0,
  cost_micro_usd bigint not null default 0,
  primary key (user_id, day)
);
alter table public.ai_usage_daily enable row level security;
create policy ai_usage_daily_select_own on public.ai_usage_daily for select to authenticated
  using (user_id = (select auth.uid()));
grant select on public.ai_usage_daily to authenticated;

-- free plan: 30 requests/day. Phase 8 replaces this with a subscription-aware version (Plus: 300).
create or replace function public.ai_daily_limit(p_user uuid)
returns int language sql stable security definer set search_path = '' as $$
  select 30;
$$;
revoke all on function public.ai_daily_limit(uuid) from public, anon, authenticated;

-- atomically counts one request; refuses when the daily limit is reached
create or replace function public.ai_consume_quota(p_user uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare lim int := public.ai_daily_limit(p_user); used int;
begin
  insert into public.ai_usage_daily (user_id) values (p_user) on conflict (user_id, day) do nothing;
  update public.ai_usage_daily set messages = messages + 1
   where user_id = p_user and day = (now() at time zone 'utc')::date and messages < lim
   returning messages into used;
  if used is null then
    select messages into used from public.ai_usage_daily where user_id = p_user and day = (now() at time zone 'utc')::date;
    return jsonb_build_object('ok', false, 'used', used, 'limit', lim);
  end if;
  return jsonb_build_object('ok', true, 'used', used, 'limit', lim);
end;
$$;
revoke all on function public.ai_consume_quota(uuid) from public, anon, authenticated;
grant execute on function public.ai_consume_quota(uuid) to service_role;

create or replace function public.ai_record_call(
  p_user uuid, p_feature text, p_model text, p_in int, p_out int, p_cost bigint, p_latency int,
  p_status text default 'ok', p_error text default null, p_conversation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.ai_messages (user_id, conversation_id, feature, model, input_tokens, output_tokens, cost_micro_usd, latency_ms, status, error)
  values (p_user, p_conversation, p_feature, p_model, greatest(p_in, 0), greatest(p_out, 0), greatest(p_cost, 0), greatest(p_latency, 0),
          p_status, left(p_error, 500));
  insert into public.ai_usage_daily (user_id, input_tokens, output_tokens, cost_micro_usd)
  values (p_user, greatest(p_in, 0), greatest(p_out, 0), greatest(p_cost, 0))
  on conflict (user_id, day) do update
    set input_tokens = public.ai_usage_daily.input_tokens + excluded.input_tokens,
        output_tokens = public.ai_usage_daily.output_tokens + excluded.output_tokens,
        cost_micro_usd = public.ai_usage_daily.cost_micro_usd + excluded.cost_micro_usd;
end;
$$;
revoke all on function public.ai_record_call(uuid, text, text, int, int, bigint, int, text, text, uuid) from public, anon, authenticated;
grant execute on function public.ai_record_call(uuid, text, text, int, int, bigint, int, text, text, uuid) to service_role;

create or replace function public.ai_month_cost_micro()
returns bigint language sql stable security definer set search_path = '' as $$
  select coalesce(sum(cost_micro_usd), 0)::bigint from public.ai_usage_daily
   where day >= date_trunc('month', now() at time zone 'utc')::date;
$$;
revoke all on function public.ai_month_cost_micro() from public, anon, authenticated;
grant execute on function public.ai_month_cost_micro() to service_role;

create or replace function public.my_ai_quota()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'used', coalesce((select messages from public.ai_usage_daily where user_id = auth.uid() and day = (now() at time zone 'utc')::date), 0),
    'limit', public.ai_daily_limit(auth.uid()));
$$;
revoke all on function public.my_ai_quota() from public, anon;
grant execute on function public.my_ai_quota() to authenticated;

create or replace function public.ai_usage_summary(p_days int default 30)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare since date := (now() at time zone 'utc')::date - greatest(least(p_days, 365), 1) + 1; res jsonb;
begin
  if not (public.is_admin() or public.is_platform('finance')) then raise exception 'forbidden' using errcode = '42501'; end if;
  select jsonb_build_object(
    'totals', (select jsonb_build_object('calls', count(*), 'input_tokens', coalesce(sum(input_tokens), 0),
                'output_tokens', coalesce(sum(output_tokens), 0), 'cost_micro_usd', coalesce(sum(cost_micro_usd), 0),
                'errors', count(*) filter (where status <> 'ok'), 'avg_latency_ms', coalesce(round(avg(latency_ms)), 0),
                'users', count(distinct user_id))
               from public.ai_messages where created_at >= since),
    'by_day', coalesce((select jsonb_agg(d order by d.day) from (
                select (created_at at time zone 'utc')::date as day, count(*) as calls,
                       sum(cost_micro_usd) as cost_micro_usd, sum(input_tokens + output_tokens) as tokens
                  from public.ai_messages where created_at >= since group by 1) d), '[]'::jsonb),
    'by_feature', coalesce((select jsonb_agg(f order by f.cost_micro_usd desc) from (
                select feature, count(*) as calls, sum(cost_micro_usd) as cost_micro_usd, sum(input_tokens + output_tokens) as tokens
                  from public.ai_messages where created_at >= since group by 1) f), '[]'::jsonb),
    'by_model', coalesce((select jsonb_agg(m order by m.cost_micro_usd desc) from (
                select model, count(*) as calls, sum(cost_micro_usd) as cost_micro_usd, sum(input_tokens + output_tokens) as tokens
                  from public.ai_messages where created_at >= since group by 1) m), '[]'::jsonb),
    'month_cost_micro_usd', public.ai_month_cost_micro()
  ) into res;
  return res;
end;
$$;
revoke all on function public.ai_usage_summary(int) from public, anon;
grant execute on function public.ai_usage_summary(int) to authenticated;

-- ---------------------------------------------------------------- CV analyses
create table public.cv_analyses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  file_name text not null check (char_length(file_name) <= 200),
  language text not null default 'en' check (language in ('en','fr')),
  parsed jsonb not null,
  scores jsonb not null,
  feedback jsonb not null,
  applied_at timestamptz,
  created_at timestamptz not null default now()
);
create index cv_analyses_user_idx on public.cv_analyses (user_id, created_at desc);
alter table public.cv_analyses enable row level security;
create policy cv_analyses_own on public.cv_analyses for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, delete on public.cv_analyses to authenticated;
grant insert (user_id, file_name, language, parsed, scores, feedback) on public.cv_analyses to authenticated;
grant update (applied_at) on public.cv_analyses to authenticated;

-- ---------------------------------------------------------------- interview coach sessions
create table public.ai_interviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  job_id uuid references public.jobs on delete set null,
  target_role text not null check (char_length(target_role) between 2 and 140),
  language text not null default 'en' check (language in ('en','fr')),
  questions jsonb not null default '[]'::jsonb,
  answers jsonb not null default '[]'::jsonb,
  summary jsonb,
  status text not null default 'in_progress' check (status in ('in_progress','done')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index ai_interviews_user_idx on public.ai_interviews (user_id, created_at desc);
alter table public.ai_interviews enable row level security;
create policy ai_interviews_own on public.ai_interviews for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, delete on public.ai_interviews to authenticated;
grant insert (user_id, job_id, target_role, language, questions) on public.ai_interviews to authenticated;
grant update (answers, summary, status, updated_at) on public.ai_interviews to authenticated;

-- ---------------------------------------------------------------- embeddings
alter table public.courses add column embedding extensions.vector(768);
alter table public.skills add column embedding extensions.vector(768);
create index jobs_embedding_idx on public.jobs using hnsw (embedding extensions.vector_cosine_ops);
create index courses_embedding_idx on public.courses using hnsw (embedding extensions.vector_cosine_ops);
-- embeddings of public catalogue rows (courses, skills) are not secret; profile vectors are only readable by the owner/staff via RLS

create table public.embedding_queue (
  entity_type text not null check (entity_type in ('job','course','skill','profile')),
  entity_id uuid not null,
  queued_at timestamptz not null default now(),
  attempts int not null default 0,
  last_error text,
  primary key (entity_type, entity_id)
);
alter table public.embedding_queue enable row level security;  -- no policies: server/service role only

create or replace function public.embedding_enqueue()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.embedding_queue (entity_type, entity_id) values (tg_argv[0], new.id)
  on conflict (entity_type, entity_id) do update set queued_at = now(), attempts = 0, last_error = null;
  return new;
end;
$$;
revoke all on function public.embedding_enqueue() from public, anon, authenticated;

create trigger jobs_embed_ins after insert on public.jobs for each row
  execute function public.embedding_enqueue('job');
create trigger jobs_embed_upd after update of title, description, responsibilities, requirements on public.jobs for each row
  when (new.status = 'published') execute function public.embedding_enqueue('job');
create trigger courses_embed_ins after insert on public.courses for each row
  execute function public.embedding_enqueue('course');
create trigger courses_embed_upd after update of title, subtitle, description on public.courses for each row
  execute function public.embedding_enqueue('course');
create trigger skills_embed_ins after insert on public.skills for each row
  execute function public.embedding_enqueue('skill');
create trigger profiles_embed_upd after update of headline, bio, city on public.profiles for each row
  when (new.onboarding_step >= 6 and new.deleted_at is null) execute function public.embedding_enqueue('profile');

-- publishing a job or course also queues it (status change does not touch the text columns)
create or replace function public.embedding_enqueue_on_publish()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'published' and old.status is distinct from 'published' then
    insert into public.embedding_queue (entity_type, entity_id) values (tg_argv[0], new.id)
    on conflict (entity_type, entity_id) do update set queued_at = now(), attempts = 0, last_error = null;
  end if;
  return new;
end;
$$;
revoke all on function public.embedding_enqueue_on_publish() from public, anon, authenticated;
create trigger jobs_embed_pub after update of status on public.jobs for each row
  execute function public.embedding_enqueue_on_publish('job');
create trigger courses_embed_pub after update of status on public.courses for each row
  execute function public.embedding_enqueue_on_publish('course');

create or replace function public.claim_embedding_batch(p_limit int default 20)
returns table (entity_type text, entity_id uuid)
language sql stable security definer set search_path = '' as $$
  select q.entity_type, q.entity_id from public.embedding_queue q
   where q.attempts < 5 order by q.queued_at limit greatest(least(p_limit, 100), 1);
$$;
revoke all on function public.claim_embedding_batch(int) from public, anon, authenticated;
grant execute on function public.claim_embedding_batch(int) to service_role;

create or replace function public.set_embedding(p_type text, p_id uuid, p_vec extensions.vector)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_type = 'job' then update public.jobs set embedding = p_vec where id = p_id;
  elsif p_type = 'course' then update public.courses set embedding = p_vec where id = p_id;
  elsif p_type = 'skill' then update public.skills set embedding = p_vec where id = p_id;
  elsif p_type = 'profile' then update public.profiles set embedding = p_vec where id = p_id;
  else raise exception 'invalid_type' using errcode = 'P0001'; end if;
  delete from public.embedding_queue where entity_type = p_type and entity_id = p_id;
end;
$$;
revoke all on function public.set_embedding(text, uuid, extensions.vector) from public, anon, authenticated;
grant execute on function public.set_embedding(text, uuid, extensions.vector) to service_role;

create or replace function public.embedding_failed(p_type text, p_id uuid, p_error text)
returns void language sql security definer set search_path = '' as $$
  update public.embedding_queue set attempts = attempts + 1, last_error = left(p_error, 300)
   where entity_type = p_type and entity_id = p_id;
$$;
revoke all on function public.embedding_failed(text, uuid, text) from public, anon, authenticated;
grant execute on function public.embedding_failed(text, uuid, text) to service_role;

-- source text for an entity (service role only; profiles expose no contact data)
create or replace function public.embedding_source(p_type text, p_id uuid)
returns text language plpgsql stable security definer set search_path = '' as $$
declare t text;
begin
  if p_type = 'job' then
    select concat_ws(E'\n', j.title, j.description, j.responsibilities, j.requirements,
             (select string_agg(s.name ->> 'en', ', ') from public.job_skills js join public.skills s on s.id = js.skill_id where js.job_id = j.id))
      into t from public.jobs j where j.id = p_id;
  elsif p_type = 'course' then
    select concat_ws(E'\n', c.title, c.subtitle, c.description,
             (select string_agg(s.name ->> 'en', ', ') from public.course_skills cs join public.skills s on s.id = cs.skill_id where cs.course_id = c.id))
      into t from public.courses c where c.id = p_id;
  elsif p_type = 'skill' then
    select concat_ws(E'\n', s.name ->> 'en', s.name ->> 'fr', s.description, array_to_string(s.aliases, ', ')) into t from public.skills s where s.id = p_id;
  elsif p_type = 'profile' then
    select concat_ws(E'\n', p.headline, p.bio, p.city,
             (select string_agg(s.name ->> 'en', ', ') from public.user_skills us join public.skills s on s.id = us.skill_id where us.user_id = p.id),
             (select string_agg(e.title, ', ') from public.experiences e where e.user_id = p.id))
      into t from public.profiles p where p.id = p_id;
  end if;
  return coalesce(t, '');
end;
$$;
revoke all on function public.embedding_source(text, uuid) from public, anon, authenticated;
grant execute on function public.embedding_source(text, uuid) to service_role;

-- ---------------------------------------------------------------- semantic search (published data only)
create or replace function public.semantic_jobs(p_embedding extensions.vector, p_limit int default 10)
returns table (id uuid, similarity real)
language sql stable security definer set search_path = '' as $$
  select j.id, (1 - (j.embedding operator(extensions.<=>) p_embedding))::real
    from public.jobs j
   where j.status = 'published' and (j.expires_at is null or j.expires_at > now()) and j.embedding is not null
   order by j.embedding operator(extensions.<=>) p_embedding
   limit greatest(least(p_limit, 25), 1);
$$;
revoke all on function public.semantic_jobs(extensions.vector, int) from public, anon;
grant execute on function public.semantic_jobs(extensions.vector, int) to authenticated;

create or replace function public.semantic_courses(p_embedding extensions.vector, p_limit int default 10)
returns table (id uuid, similarity real)
language sql stable security definer set search_path = '' as $$
  select c.id, (1 - (c.embedding operator(extensions.<=>) p_embedding))::real
    from public.courses c
   where c.status = 'published' and c.embedding is not null
   order by c.embedding operator(extensions.<=>) p_embedding
   limit greatest(least(p_limit, 25), 1);
$$;
revoke all on function public.semantic_courses(extensions.vector, int) from public, anon;
grant execute on function public.semantic_courses(extensions.vector, int) to authenticated;

-- card data for a list of job ids (keeps the assistant tool-only: it can only show rows that exist and are open)
create or replace function public.jobs_by_ids(p_ids uuid[])
returns table (id uuid, title text, type public.job_type, workplace public.workplace_type, city text,
               salary_min_minor bigint, salary_max_minor bigint, currency char(3), salary_period text, salary_visible boolean,
               org_name text, org_verified boolean, match_score int)
language sql stable security definer set search_path = '' as $$
  select j.id, j.title, j.type, j.workplace, j.city, j.salary_min_minor, j.salary_max_minor, j.currency, j.salary_period,
         j.salary_visible, o.name, (o.verification = 'verified'),
         case when auth.uid() is not null then (public.job_match(j.id, auth.uid()) ->> 'score')::int end
    from public.jobs j join public.organizations o on o.id = j.org_id
   where j.id = any (p_ids) and j.status = 'published' and (j.expires_at is null or j.expires_at > now())
   limit 25;
$$;
revoke all on function public.jobs_by_ids(uuid[]) from public, anon;
grant execute on function public.jobs_by_ids(uuid[]) to authenticated;

-- ---------------------------------------------------------------- matching with the vector part
create or replace function public.job_match(p_job uuid, p_user uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  j public.jobs; p public.profiles; r record; tw numeric := 0; sf numeric := 0; w numeric; f numeric;
  overlap numeric; loc numeric := 0; rec numeric; n int := 0; score int; vec numeric;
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
  if j.embedding is not null and p.embedding is not null then
    -- text-embedding cosine similarity of related texts sits around 0.5–0.9: rescale to 0..1
    vec := greatest(0, least(1, ((1 - (j.embedding operator(extensions.<=>) p.embedding)) - 0.5) / 0.4));
    score := round(100 * (0.5 * overlap + 0.3 * vec + 0.1 * loc + 0.1 * rec));
  else
    score := round(100 * (0.7 * overlap + 0.2 * loc + 0.1 * rec));
  end if;
  return jsonb_build_object('score', score, 'matched', matched, 'partial', partial, 'missing', missing,
                            'total', n, 'location', loc, 'semantic', round(coalesce(vec, 0)::numeric, 2),
                            'semantic_used', vec is not null);
end;
$$;

-- delete own AI data with the account is covered by ON DELETE CASCADE; nothing else to do.
