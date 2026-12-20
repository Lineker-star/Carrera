-- 0011 Skill Academy: courses, modules, lessons, quizzes, assignments, enrollments,
-- progress, reviews, cohorts, search, review workflow.

-- ---------------------------------------------------------------- flags
create table public.feature_flags (
  key text primary key,
  enabled boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.feature_flags enable row level security;
revoke all on public.feature_flags from anon, authenticated;
grant select on public.feature_flags to anon, authenticated;
grant insert, update on public.feature_flags to authenticated;
create policy feature_flags_read on public.feature_flags for select to anon, authenticated using (true);
create policy feature_flags_admin on public.feature_flags for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
insert into public.feature_flags (key, enabled) values ('payments_live', false);

-- ---------------------------------------------------------------- courses
create table public.courses (
  id uuid primary key default gen_random_uuid(),
  owner_org_id uuid references public.organizations on delete set null,
  instructor_id uuid not null references auth.users on delete cascade,
  instructor_name text,
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{2,79}$'),
  title text not null check (char_length(title) between 3 and 140),
  subtitle text check (char_length(subtitle) <= 200),
  description text not null default '' check (char_length(description) <= 8000),
  language text not null default 'fr' check (language in ('fr','en')),
  level text not null default 'beginner' check (level in ('beginner','intermediate','advanced')),
  category_id uuid references public.skill_categories on delete set null,
  cover_path text,
  price_minor bigint not null default 0 check (price_minor >= 0),
  currency char(3) not null default 'XAF',
  status public.content_status not null default 'draft',
  review_notes text,
  est_minutes int not null default 0 check (est_minutes >= 0),
  est_data_mb int not null default 0 check (est_data_mb >= 0),
  certificate_enabled boolean not null default true,
  search tsvector generated always as (
    to_tsvector('simple', public.immutable_unaccent(coalesce(title,'') || ' ' || coalesce(subtitle,'') || ' ' || coalesce(description,'')))
  ) stored,
  rating_avg numeric(3,2) not null default 0,
  rating_count int not null default 0,
  enrollment_count int not null default 0,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.courses enable row level security;
create index courses_search_idx on public.courses using gin (search);
create index courses_status_idx on public.courses (status, published_at desc);
create index courses_instructor_idx on public.courses (instructor_id);
create index courses_org_idx on public.courses (owner_org_id);
create trigger courses_touch before update on public.courses for each row execute function public.set_updated_at();

create table public.course_skills (
  course_id uuid not null references public.courses on delete cascade,
  skill_id uuid not null references public.skills on delete cascade,
  level_gained smallint not null default 3 check (level_gained between 1 and 5),
  primary key (course_id, skill_id)
);
alter table public.course_skills enable row level security;

create table public.course_modules (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses on delete cascade,
  position int not null default 0,
  title text not null check (char_length(title) between 1 and 140)
);
alter table public.course_modules enable row level security;
create index course_modules_course_idx on public.course_modules (course_id, position);

create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.course_modules on delete cascade,
  course_id uuid not null references public.courses on delete cascade,
  position int not null default 0,
  type public.lesson_type not null,
  title text not null check (char_length(title) between 1 and 140),
  content jsonb not null default '{}'::jsonb,
  media_path text,
  media_url text check (media_url is null or media_url ~* '^https://[^\s]+$'),
  duration_sec int not null default 0 check (duration_sec >= 0),
  size_mb numeric(6,1) not null default 0,
  is_preview boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.lessons enable row level security;
create index lessons_module_idx on public.lessons (module_id, position);
create index lessons_course_idx on public.lessons (course_id);

create or replace function public.lesson_course_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.course_id := (select m.course_id from public.course_modules m where m.id = new.module_id);
  if new.course_id is null then raise exception 'module_not_found' using errcode = 'P0001'; end if;
  return new;
end;
$$;
create trigger lessons_course_guard before insert or update of module_id on public.lessons
  for each row execute function public.lesson_course_guard();

create table public.quizzes (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null unique references public.lessons on delete cascade,
  pass_mark int not null default 70 check (pass_mark between 1 and 100),
  max_attempts int not null default 3 check (max_attempts between 1 and 20),
  shuffle boolean not null default true
);
alter table public.quizzes enable row level security;

create table public.quiz_questions (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes on delete cascade,
  position int not null default 0,
  kind text not null check (kind in ('single','multi','true_false','short')),
  prompt text not null check (char_length(prompt) between 1 and 1000),
  options jsonb not null default '[]'::jsonb,
  explanation text check (char_length(explanation) <= 1000),
  points int not null default 1 check (points between 1 and 100)
);
alter table public.quiz_questions enable row level security;
create index quiz_questions_quiz_idx on public.quiz_questions (quiz_id, position);

-- Answer keys live in their own table so learners can never select them.
create table public.quiz_answer_keys (
  question_id uuid primary key references public.quiz_questions on delete cascade,
  answer jsonb not null
);
alter table public.quiz_answer_keys enable row level security;

create table public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  answers jsonb not null,
  score int not null,
  passed boolean not null,
  submitted_at timestamptz not null default now()
);
alter table public.quiz_attempts enable row level security;
create index quiz_attempts_idx on public.quiz_attempts (quiz_id, user_id);

create table public.assignments (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null unique references public.lessons on delete cascade,
  instructions text not null default '' check (char_length(instructions) <= 4000),
  rubric jsonb not null default '[]'::jsonb,
  max_points int not null default 100 check (max_points between 1 and 1000),
  pass_percent int not null default 50 check (pass_percent between 1 and 100)
);
alter table public.assignments enable row level security;

create table public.submissions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.assignments on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  body text check (char_length(body) <= 8000),
  file_path text,
  status text not null default 'submitted' check (status in ('submitted','graded')),
  grade int,
  feedback text check (char_length(feedback) <= 4000),
  grader_id uuid references auth.users on delete set null,
  submitted_at timestamptz not null default now(),
  graded_at timestamptz,
  unique (assignment_id, user_id)
);
alter table public.submissions enable row level security;

-- ---------------------------------------------------------------- cohorts
create table public.cohorts (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations on delete cascade,
  course_id uuid not null references public.courses on delete cascade,
  name text not null check (char_length(name) between 2 and 120),
  starts_on date,
  ends_on date,
  seat_limit int check (seat_limit is null or seat_limit between 1 and 5000),
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now(),
  check (ends_on is null or starts_on is null or ends_on >= starts_on)
);
alter table public.cohorts enable row level security;
create index cohorts_org_idx on public.cohorts (org_id);

create table public.cohort_members (
  cohort_id uuid not null references public.cohorts on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (cohort_id, user_id)
);
alter table public.cohort_members enable row level security;

create table public.cohort_invites (
  id uuid primary key default gen_random_uuid(),
  cohort_id uuid not null references public.cohorts on delete cascade,
  email extensions.citext,
  phone text,
  token text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  check ((email is not null) <> (phone is not null))
);
alter table public.cohort_invites enable row level security;
create index cohort_invites_cohort_idx on public.cohort_invites (cohort_id);

-- ------------------------------------------------------------ enrollments
create table public.enrollments (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  source text not null default 'free' check (source in ('free','purchase','cohort','subscription')),
  progress_pct int not null default 0 check (progress_pct between 0 and 100),
  last_lesson_id uuid references public.lessons on delete set null,
  cohort_id uuid references public.cohorts on delete set null,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (course_id, user_id)
);
alter table public.enrollments enable row level security;
create index enrollments_user_idx on public.enrollments (user_id);

create table public.lesson_progress (
  enrollment_id uuid not null references public.enrollments on delete cascade,
  lesson_id uuid not null references public.lessons on delete cascade,
  completed_at timestamptz,
  position_sec int not null default 0 check (position_sec >= 0),
  primary key (enrollment_id, lesson_id)
);
alter table public.lesson_progress enable row level security;

create table public.course_reviews (
  course_id uuid not null references public.courses on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  comment text check (char_length(comment) <= 1000),
  created_at timestamptz not null default now(),
  primary key (course_id, user_id)
);
alter table public.course_reviews enable row level security;

-- ---------------------------------------------------------------- helpers
create or replace function public.is_course_staff(p_course uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.courses c
     where c.id = p_course
       and (c.instructor_id = auth.uid()
            or (c.owner_org_id is not null and public.has_org_role(c.owner_org_id, '{owner,admin,instructor}'))
            or public.is_platform('admin') or public.is_platform('moderator'))
  );
$$;
create or replace function public.is_enrolled(p_course uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.enrollments where course_id = p_course and user_id = auth.uid());
$$;
create or replace function public.course_is_published(p_course uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.courses where id = p_course and status = 'published');
$$;
create or replace function public.lesson_visible(p_lesson uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.lessons l
     where l.id = p_lesson
       and (public.is_course_staff(l.course_id) or public.is_enrolled(l.course_id)
            or (l.is_preview and public.course_is_published(l.course_id)))
  );
$$;
create or replace function public.quiz_course(p_quiz uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select l.course_id from public.quizzes q join public.lessons l on l.id = q.lesson_id where q.id = p_quiz;
$$;
create or replace function public.assignment_course(p_assignment uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select l.course_id from public.assignments a join public.lessons l on l.id = a.lesson_id where a.id = p_assignment;
$$;
create or replace function public.lesson_course(p_lesson uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select course_id from public.lessons where id = p_lesson;
$$;
create or replace function public.question_course(p_question uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select public.quiz_course(quiz_id) from public.quiz_questions where id = p_question;
$$;
create or replace function public.module_course(p_module uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select course_id from public.course_modules where id = p_module;
$$;

-- ---------------------------------------------------------------- grants + RLS
revoke all on public.courses, public.course_skills, public.course_modules, public.lessons,
  public.quizzes, public.quiz_questions, public.quiz_answer_keys, public.quiz_attempts,
  public.assignments, public.submissions, public.cohorts, public.cohort_members, public.cohort_invites,
  public.enrollments, public.lesson_progress, public.course_reviews from anon, authenticated;

-- courses
grant select on public.courses to anon, authenticated;
grant insert (instructor_id, instructor_name, owner_org_id, slug, title, subtitle, description, language, level,
              category_id, price_minor, est_minutes, est_data_mb, certificate_enabled) on public.courses to authenticated;
grant update (slug, title, subtitle, description, language, level, category_id, price_minor,
              est_minutes, est_data_mb, certificate_enabled) on public.courses to authenticated;
grant delete on public.courses to authenticated;
create policy courses_select_published on public.courses for select to anon, authenticated using (status = 'published');
create policy courses_select_staff on public.courses for select to authenticated using (public.is_course_staff(id));
create policy courses_insert on public.courses for insert to authenticated
  with check (instructor_id = (select auth.uid()) and status = 'draft'
    and (owner_org_id is null or public.has_org_role(owner_org_id, '{owner,admin,instructor}')));
create policy courses_update on public.courses for update to authenticated
  using (public.is_course_staff(id)) with check (public.is_course_staff(id));
create policy courses_delete on public.courses for delete to authenticated
  using (instructor_id = (select auth.uid()) and status in ('draft','rejected') and enrollment_count = 0);

-- course_skills
grant select on public.course_skills to anon, authenticated;
grant insert, update, delete on public.course_skills to authenticated;
create policy course_skills_read on public.course_skills for select to anon, authenticated
  using (public.course_is_published(course_id) or public.is_course_staff(course_id));
create policy course_skills_write on public.course_skills for all to authenticated
  using (public.is_course_staff(course_id)) with check (public.is_course_staff(course_id));

-- modules / lessons
grant select on public.course_modules to authenticated;
grant insert (course_id, position, title), update (position, title), delete on public.course_modules to authenticated;
create policy modules_read on public.course_modules for select to authenticated
  using (public.is_course_staff(course_id) or public.is_enrolled(course_id));
create policy modules_write on public.course_modules for all to authenticated
  using (public.is_course_staff(course_id)) with check (public.is_course_staff(course_id));

grant select on public.lessons to authenticated;
grant insert (module_id, position, type, title, content, media_path, media_url, duration_sec, size_mb, is_preview) on public.lessons to authenticated;
grant update (module_id, position, type, title, content, media_path, media_url, duration_sec, size_mb, is_preview) on public.lessons to authenticated;
grant delete on public.lessons to authenticated;
create policy lessons_read on public.lessons for select to authenticated using (public.lesson_visible(id));
create policy lessons_insert on public.lessons for insert to authenticated
  with check (public.is_course_staff(public.module_course(module_id)));
create policy lessons_update on public.lessons for update to authenticated
  using (public.is_course_staff(course_id)) with check (public.is_course_staff(public.module_course(module_id)));
create policy lessons_delete on public.lessons for delete to authenticated using (public.is_course_staff(course_id));

-- quizzes / questions / keys / assignments
grant select on public.quizzes, public.quiz_questions, public.assignments to authenticated;
grant insert (lesson_id, pass_mark, max_attempts, shuffle), update (pass_mark, max_attempts, shuffle), delete on public.quizzes to authenticated;
grant insert (quiz_id, position, kind, prompt, options, explanation, points), update (position, kind, prompt, options, explanation, points), delete on public.quiz_questions to authenticated;
grant insert (lesson_id, instructions, rubric, max_points, pass_percent), update (instructions, rubric, max_points, pass_percent), delete on public.assignments to authenticated;
create policy quizzes_read on public.quizzes for select to authenticated using (public.lesson_visible(lesson_id));
create policy quizzes_write on public.quizzes for all to authenticated
  using (public.is_course_staff(public.lesson_course(lesson_id))) with check (public.is_course_staff(public.lesson_course(lesson_id)));
create policy questions_read on public.quiz_questions for select to authenticated
  using (public.lesson_visible((select q.lesson_id from public.quizzes q where q.id = quiz_id)));
create policy questions_write on public.quiz_questions for all to authenticated
  using (public.is_course_staff(public.quiz_course(quiz_id))) with check (public.is_course_staff(public.quiz_course(quiz_id)));
grant select, insert, update, delete on public.quiz_answer_keys to authenticated;
create policy answer_keys_staff on public.quiz_answer_keys for all to authenticated
  using (public.is_course_staff(public.question_course(question_id)))
  with check (public.is_course_staff(public.question_course(question_id)));
create policy assignments_read on public.assignments for select to authenticated using (public.lesson_visible(lesson_id));
create policy assignments_write on public.assignments for all to authenticated
  using (public.is_course_staff(public.lesson_course(lesson_id))) with check (public.is_course_staff(public.lesson_course(lesson_id)));

-- attempts / submissions: written only through RPCs
grant select on public.quiz_attempts, public.submissions to authenticated;
create policy attempts_read on public.quiz_attempts for select to authenticated
  using (user_id = (select auth.uid()) or public.is_course_staff(public.quiz_course(quiz_id)));
create policy submissions_read on public.submissions for select to authenticated
  using (user_id = (select auth.uid()) or public.is_course_staff(public.assignment_course(assignment_id)));

-- enrollments & progress: read-only for clients
grant select on public.enrollments, public.lesson_progress to authenticated;
create policy enrollments_read on public.enrollments for select to authenticated
  using (user_id = (select auth.uid()) or public.is_course_staff(course_id));
create policy progress_read on public.lesson_progress for select to authenticated
  using (exists (select 1 from public.enrollments e where e.id = enrollment_id
                  and (e.user_id = (select auth.uid()) or public.is_course_staff(e.course_id))));

-- reviews
grant select on public.course_reviews to anon, authenticated;
grant insert (course_id, user_id, rating, comment), update (rating, comment), delete on public.course_reviews to authenticated;
create policy reviews_read on public.course_reviews for select to anon, authenticated
  using (public.course_is_published(course_id));
create policy reviews_insert on public.course_reviews for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_enrolled(course_id));
create policy reviews_update on public.course_reviews for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and public.is_enrolled(course_id));
create policy reviews_delete on public.course_reviews for delete to authenticated using (user_id = (select auth.uid()));

-- cohorts
grant select, insert (org_id, course_id, name, starts_on, ends_on, seat_limit, created_by), update (name, starts_on, ends_on, seat_limit), delete
  on public.cohorts to authenticated;
create policy cohorts_read on public.cohorts for select to authenticated
  using (public.has_org_role(org_id, '{owner,admin,instructor}')
         or exists (select 1 from public.cohort_members m where m.cohort_id = id and m.user_id = (select auth.uid())));
create policy cohorts_write on public.cohorts for all to authenticated
  using (public.has_org_role(org_id, '{owner,admin,instructor}'))
  with check (public.has_org_role(org_id, '{owner,admin,instructor}') and public.course_is_published(course_id));
grant select on public.cohort_members to authenticated;
create policy cohort_members_read on public.cohort_members for select to authenticated
  using (user_id = (select auth.uid())
         or public.has_org_role((select c.org_id from public.cohorts c where c.id = cohort_id), '{owner,admin,instructor}'));
grant select, insert (cohort_id, email, phone), delete on public.cohort_invites to authenticated;
create policy cohort_invites_staff on public.cohort_invites for all to authenticated
  using (public.has_org_role((select c.org_id from public.cohorts c where c.id = cohort_id), '{owner,admin,instructor}'))
  with check (public.has_org_role((select c.org_id from public.cohorts c where c.id = cohort_id), '{owner,admin,instructor}'));

-- ------------------------------------------------------------- triggers
create or replace function public.sync_course_rating()
returns trigger language plpgsql security definer set search_path = '' as $$
declare c uuid := coalesce(new.course_id, old.course_id);
begin
  update public.courses set
    rating_avg = coalesce((select round(avg(rating)::numeric, 2) from public.course_reviews where course_id = c), 0),
    rating_count = (select count(*) from public.course_reviews where course_id = c)
  where id = c;
  return null;
end;
$$;
create trigger reviews_sync after insert or update or delete on public.course_reviews
  for each row execute function public.sync_course_rating();

create or replace function public.sync_enrollment_count()
returns trigger language plpgsql security definer set search_path = '' as $$
declare c uuid := coalesce(new.course_id, old.course_id);
begin
  update public.courses set enrollment_count = (select count(*) from public.enrollments where course_id = c) where id = c;
  return null;
end;
$$;
create trigger enrollments_sync after insert or delete on public.enrollments
  for each row execute function public.sync_enrollment_count();

-- --------------------------------------------------------------- RPCs
create or replace function public.course_outline(p_course uuid)
returns table (module_id uuid, module_title text, module_position int, lesson_id uuid, lesson_title text,
               lesson_position int, type public.lesson_type, duration_sec int, size_mb numeric, is_preview boolean)
language sql stable security definer set search_path = '' as $$
  select m.id, m.title, m.position, l.id, l.title, l.position, l.type, l.duration_sec, l.size_mb, l.is_preview
    from public.course_modules m
    left join public.lessons l on l.module_id = m.id
   where m.course_id = p_course
     and (public.course_is_published(p_course) or public.is_course_staff(p_course) or public.is_enrolled(p_course))
   order by m.position, m.id, l.position, l.id;
$$;
revoke all on function public.course_outline(uuid) from public;
grant execute on function public.course_outline(uuid) to anon, authenticated;

create or replace function public.search_courses(
  p_query text default null, p_language text default null, p_level text default null,
  p_category text default null, p_price text default null, p_sort text default 'popular',
  p_limit int default 12, p_offset int default 0)
returns setof public.courses language sql stable set search_path = '' as $$
  select c.* from public.courses c
   where c.status = 'published'
     and (p_language is null or c.language = p_language)
     and (p_level is null or c.level = p_level)
     and (p_category is null or c.category_id = (select id from public.skill_categories where slug = p_category))
     and (p_price is null or (p_price = 'free' and c.price_minor = 0) or (p_price = 'paid' and c.price_minor > 0))
     and (coalesce(btrim(p_query), '') = ''
          or c.search @@ to_tsquery('simple', (
               select string_agg(w || ':*', ' & ')
                 from unnest(regexp_split_to_array(public.immutable_unaccent(lower(btrim(p_query))), '[^[:alnum:]]+')) w
                where w <> '')))
   order by case p_sort when 'new' then extract(epoch from c.published_at) * -1
                        when 'rating' then c.rating_avg * -1
                        else c.enrollment_count * -1 end,
            c.published_at desc
   limit least(coalesce(p_limit, 12), 50) offset greatest(coalesce(p_offset, 0), 0);
$$;
grant execute on function public.search_courses(text, text, text, text, text, text, int, int) to anon, authenticated;

create or replace function public.enroll_in_course(p_course uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare c public.courses; v uuid;
begin
  if auth.uid() is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  select * into c from public.courses where id = p_course and status = 'published';
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  if c.price_minor > 0 then raise exception 'payment_required' using errcode = 'P0001'; end if;
  insert into public.enrollments (course_id, user_id, source) values (p_course, auth.uid(), 'free')
  on conflict (course_id, user_id) do nothing returning id into v;
  if v is null then select id into v from public.enrollments where course_id = p_course and user_id = auth.uid(); end if;
  return v;
end;
$$;

-- internal: mark a lesson done for a user and recompute progress. Returns course state.
create or replace function public.mark_lesson_done(p_user uuid, p_lesson uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare l public.lessons; e public.enrollments; total int; done int; pct int; now_done boolean := false;
begin
  select * into l from public.lessons where id = p_lesson;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  select * into e from public.enrollments where course_id = l.course_id and user_id = p_user;
  if not found then raise exception 'not_enrolled' using errcode = '42501'; end if;
  insert into public.lesson_progress (enrollment_id, lesson_id, completed_at) values (e.id, p_lesson, now())
  on conflict (enrollment_id, lesson_id) do update set completed_at = coalesce(public.lesson_progress.completed_at, now());
  select count(*) into total from public.lessons where course_id = l.course_id;
  select count(*) into done from public.lesson_progress lp join public.lessons x on x.id = lp.lesson_id
    where lp.enrollment_id = e.id and lp.completed_at is not null and x.course_id = l.course_id;
  pct := case when total = 0 then 0 else (done * 100) / total end;
  if pct >= 100 and e.completed_at is null then now_done := true; end if;
  update public.enrollments set progress_pct = pct, last_lesson_id = p_lesson,
         completed_at = case when pct >= 100 then coalesce(completed_at, now()) else completed_at end
   where id = e.id;
  return jsonb_build_object('course_id', l.course_id, 'user_id', p_user, 'progress_pct', pct, 'completed_now', now_done);
end;
$$;
revoke all on function public.mark_lesson_done(uuid, uuid) from public, anon, authenticated;

create or replace function public.complete_lesson(p_lesson uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare t public.lesson_type;
begin
  if auth.uid() is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  select type into t from public.lessons where id = p_lesson;
  if t in ('quiz','assignment') then raise exception 'lesson_requires_submission' using errcode = 'P0001'; end if;
  return public.mark_lesson_done(auth.uid(), p_lesson);
end;
$$;

create or replace function public.save_lesson_position(p_lesson uuid, p_sec int)
returns void language plpgsql security definer set search_path = '' as $$
declare l public.lessons; e public.enrollments;
begin
  select * into l from public.lessons where id = p_lesson;
  select * into e from public.enrollments where course_id = l.course_id and user_id = auth.uid();
  if not found then return; end if;
  insert into public.lesson_progress (enrollment_id, lesson_id, position_sec) values (e.id, p_lesson, greatest(p_sec, 0))
  on conflict (enrollment_id, lesson_id) do update set position_sec = greatest(p_sec, 0);
  update public.enrollments set last_lesson_id = p_lesson where id = e.id;
end;
$$;

create or replace function public.submit_quiz_attempt(p_quiz uuid, p_answers jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare q public.quizzes; l public.lessons; used int; total int := 0; earned int := 0; pct int; ok boolean;
  r record; given jsonb; correct boolean; results jsonb := '[]'::jsonb; prog jsonb := null;
begin
  if auth.uid() is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  select * into q from public.quizzes where id = p_quiz;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  select * into l from public.lessons where id = q.lesson_id;
  if not public.is_enrolled(l.course_id) then raise exception 'not_enrolled' using errcode = '42501'; end if;
  select count(*) into used from public.quiz_attempts where quiz_id = p_quiz and user_id = auth.uid();
  if used >= q.max_attempts then raise exception 'attempts_exhausted' using errcode = 'P0001'; end if;
  for r in select qq.id, qq.kind, qq.points, qq.explanation, k.answer
             from public.quiz_questions qq join public.quiz_answer_keys k on k.question_id = qq.id
            where qq.quiz_id = p_quiz order by qq.position loop
    total := total + r.points;
    given := p_answers -> r.id::text;
    if given is null then
      correct := false;
    elsif r.kind in ('single', 'true_false') then
      correct := given = r.answer;
    elsif r.kind = 'multi' then
      correct := jsonb_typeof(given) = 'array' and given @> r.answer and r.answer @> given;
    else
      correct := jsonb_typeof(given) = 'string' and exists (
        select 1 from jsonb_array_elements_text(r.answer) a
         where public.immutable_unaccent(lower(btrim(a))) = public.immutable_unaccent(lower(btrim(given #>> '{}'))));
    end if;
    correct := coalesce(correct, false);
    if correct then earned := earned + r.points; end if;
    results := results || jsonb_build_object('question_id', r.id, 'correct', correct, 'explanation', r.explanation);
  end loop;
  if total = 0 then raise exception 'quiz_empty' using errcode = 'P0001'; end if;
  pct := (earned * 100) / total;
  ok := pct >= q.pass_mark;
  insert into public.quiz_attempts (quiz_id, user_id, answers, score, passed) values (p_quiz, auth.uid(), p_answers, pct, ok);
  if ok then prog := public.mark_lesson_done(auth.uid(), l.id); end if;
  return jsonb_build_object('score', pct, 'passed', ok, 'attempts_left', q.max_attempts - used - 1,
    'results', results, 'progress', prog);
end;
$$;

create or replace function public.submit_assignment(p_assignment uuid, p_body text, p_file_path text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare a public.assignments; l public.lessons; s public.submissions; v uuid;
begin
  if auth.uid() is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  select * into a from public.assignments where id = p_assignment;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  select * into l from public.lessons where id = a.lesson_id;
  if not public.is_enrolled(l.course_id) then raise exception 'not_enrolled' using errcode = '42501'; end if;
  if coalesce(btrim(p_body), '') = '' and p_file_path is null then raise exception 'empty_submission' using errcode = 'P0001'; end if;
  if p_file_path is not null and p_file_path not like auth.uid()::text || '/%' then
    raise exception 'invalid_document_path' using errcode = 'P0001';
  end if;
  select * into s from public.submissions where assignment_id = p_assignment and user_id = auth.uid();
  if found and s.status = 'graded' then raise exception 'already_graded' using errcode = 'P0001'; end if;
  insert into public.submissions (assignment_id, user_id, body, file_path)
  values (p_assignment, auth.uid(), nullif(btrim(p_body), ''), p_file_path)
  on conflict (assignment_id, user_id) do update
    set body = excluded.body, file_path = coalesce(excluded.file_path, public.submissions.file_path), submitted_at = now()
  returning id into v;
  return v;
end;
$$;

create or replace function public.grade_submission(p_submission uuid, p_grade int, p_feedback text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare s public.submissions; a public.assignments; l public.lessons; prog jsonb := null;
begin
  select * into s from public.submissions where id = p_submission;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  select * into a from public.assignments where id = s.assignment_id;
  select * into l from public.lessons where id = a.lesson_id;
  if not public.is_course_staff(l.course_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_grade < 0 or p_grade > a.max_points then raise exception 'invalid_grade' using errcode = 'P0001'; end if;
  update public.submissions set status = 'graded', grade = p_grade, feedback = nullif(btrim(p_feedback), ''),
         grader_id = auth.uid(), graded_at = now() where id = p_submission;
  if (p_grade * 100) / a.max_points >= a.pass_percent then
    prog := public.mark_lesson_done(s.user_id, l.id);
  end if;
  return coalesce(prog, jsonb_build_object('completed_now', false, 'course_id', l.course_id, 'user_id', s.user_id));
end;
$$;

create or replace function public.submit_course_for_review(p_course uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare c public.courses; n int;
begin
  select * into c from public.courses where id = p_course;
  if not found or not public.is_course_staff(p_course) then raise exception 'forbidden' using errcode = '42501'; end if;
  if c.status not in ('draft','rejected') then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  if char_length(btrim(c.description)) < 40 then raise exception 'course_incomplete' using errcode = 'P0001'; end if;
  select count(*) into n from public.lessons where course_id = p_course;
  if n = 0 then raise exception 'course_incomplete' using errcode = 'P0001'; end if;
  if exists (select 1 from public.quizzes q join public.lessons l on l.id = q.lesson_id
              where l.course_id = p_course
                and not exists (select 1 from public.quiz_questions x where x.quiz_id = q.id)) then
    raise exception 'course_incomplete' using errcode = 'P0001';
  end if;
  update public.courses set status = 'in_review', review_notes = null where id = p_course;
end;
$$;

create or replace function public.review_course(p_course uuid, p_approve boolean, p_notes text)
returns void language plpgsql security definer set search_path = '' as $$
declare c public.courses; paid_ok boolean;
begin
  if not (public.is_platform('admin') or public.is_platform('moderator')) then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into c from public.courses where id = p_course for update;
  if not found or c.status <> 'in_review' then raise exception 'request_not_pending' using errcode = 'P0001'; end if;
  if p_approve then
    select coalesce((select enabled from public.feature_flags where key = 'payments_live'), false) into paid_ok;
    if c.price_minor > 0 and not paid_ok then raise exception 'payments_not_live' using errcode = 'P0001'; end if;
    update public.courses set status = 'published', published_at = coalesce(published_at, now()), review_notes = nullif(btrim(p_notes), '') where id = p_course;
  else
    if coalesce(btrim(p_notes), '') = '' then raise exception 'notes_required' using errcode = 'P0001'; end if;
    update public.courses set status = 'rejected', review_notes = btrim(p_notes) where id = p_course;
  end if;
  perform public.write_audit_log(case when p_approve then 'course.approved' else 'course.rejected' end, 'course', p_course,
    jsonb_build_object('status', c.status), jsonb_build_object('approved', p_approve, 'notes', p_notes));
end;
$$;

create or replace function public.archive_course(p_course uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_course_staff(p_course) then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.courses set status = 'archived' where id = p_course and status in ('published','draft','rejected');
end;
$$;

create or replace function public.course_analytics(p_course uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare res jsonb;
begin
  if not public.is_course_staff(p_course) then raise exception 'forbidden' using errcode = '42501'; end if;
  select jsonb_build_object(
    'enrollments', (select count(*) from public.enrollments where course_id = p_course),
    'completions', (select count(*) from public.enrollments where course_id = p_course and completed_at is not null),
    'avg_progress', coalesce((select round(avg(progress_pct)) from public.enrollments where course_id = p_course), 0),
    'lessons', coalesce((
      select jsonb_agg(jsonb_build_object('lesson_id', l.id, 'title', l.title, 'position', l.position,
               'completed', (select count(*) from public.lesson_progress lp where lp.lesson_id = l.id and lp.completed_at is not null))
               order by m.position, l.position)
        from public.lessons l join public.course_modules m on m.id = l.module_id where l.course_id = p_course), '[]'::jsonb))
  into res;
  return res;
end;
$$;

-- cohorts ---------------------------------------------------------------
create or replace function public.accept_cohort_invite(p_token text)
returns text language plpgsql security definer set search_path = '' as $$
declare i public.cohort_invites; c public.cohorts; u auth.users; seats int; v_slug text;
begin
  if auth.uid() is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  select * into i from public.cohort_invites where token = p_token for update;
  if not found then raise exception 'invite_not_found' using errcode = 'P0001'; end if;
  if i.accepted_at is not null then raise exception 'invite_used' using errcode = 'P0001'; end if;
  select * into u from auth.users where id = auth.uid();
  if not ((i.email is not null and u.email is not null and lower(u.email) = lower(i.email::text))
       or (i.phone is not null and public.to_e164(u.phone) = public.to_e164(i.phone))) then
    raise exception 'invite_mismatch' using errcode = 'P0001';
  end if;
  select * into c from public.cohorts where id = i.cohort_id;
  select count(*) into seats from public.cohort_members where cohort_id = c.id;
  if c.seat_limit is not null and seats >= c.seat_limit then raise exception 'cohort_full' using errcode = 'P0001'; end if;
  if not public.course_is_published(c.course_id) then raise exception 'not_found' using errcode = 'P0001'; end if;
  insert into public.cohort_members (cohort_id, user_id) values (c.id, auth.uid()) on conflict do nothing;
  insert into public.enrollments (course_id, user_id, source, cohort_id) values (c.course_id, auth.uid(), 'cohort', c.id)
  on conflict (course_id, user_id) do update set cohort_id = coalesce(public.enrollments.cohort_id, excluded.cohort_id);
  update public.cohort_invites set accepted_at = now() where id = i.id;
  select co.slug into v_slug from public.courses co where co.id = c.course_id;
  return v_slug;
end;
$$;

create or replace function public.cohort_progress(p_cohort uuid)
returns table (user_id uuid, full_name text, progress_pct int, completed_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare c public.cohorts;
begin
  select * into c from public.cohorts where id = p_cohort;
  if not found or not public.has_org_role(c.org_id, '{owner,admin,instructor}') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
    select m.user_id, p.full_name::text, coalesce(e.progress_pct, 0), e.completed_at
      from public.cohort_members m
      join public.profiles p on p.id = m.user_id
      left join public.enrollments e on e.user_id = m.user_id and e.course_id = c.course_id
     where m.cohort_id = p_cohort
     order by p.full_name nulls last;
end;
$$;

revoke all on function public.enroll_in_course(uuid), public.complete_lesson(uuid), public.save_lesson_position(uuid, int),
  public.submit_quiz_attempt(uuid, jsonb), public.submit_assignment(uuid, text, text), public.grade_submission(uuid, int, text),
  public.submit_course_for_review(uuid), public.review_course(uuid, boolean, text), public.archive_course(uuid),
  public.course_analytics(uuid), public.accept_cohort_invite(text), public.cohort_progress(uuid) from public, anon;
grant execute on function public.enroll_in_course(uuid), public.complete_lesson(uuid), public.save_lesson_position(uuid, int),
  public.submit_quiz_attempt(uuid, jsonb), public.submit_assignment(uuid, text, text), public.grade_submission(uuid, int, text),
  public.submit_course_for_review(uuid), public.review_course(uuid, boolean, text), public.archive_course(uuid),
  public.course_analytics(uuid), public.accept_cohort_invite(text), public.cohort_progress(uuid) to authenticated;

-- ---------------------------------------------------------------- storage
create or replace function public.storage_course_id(p_name text)
returns uuid language sql immutable set search_path = '' as $$
  select case when (storage.foldername(p_name))[1] ~ '^[0-9a-f-]{36}$' then ((storage.foldername(p_name))[1])::uuid end;
$$;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('course-media', 'course-media', false, 52428800,
    array['video/mp4','video/webm','audio/mpeg','audio/mp4','audio/ogg','audio/webm','application/pdf','image/jpeg','image/png','image/webp']),
  ('submissions', 'submissions', false, 10485760,
    array['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document','image/jpeg','image/png'])
on conflict (id) do nothing;
create policy course_media_write on storage.objects for insert to authenticated
  with check (bucket_id = 'course-media' and public.is_course_staff(public.storage_course_id(name)));
create policy course_media_read on storage.objects for select to authenticated
  using (bucket_id = 'course-media' and public.is_course_staff(public.storage_course_id(name)));
create policy course_media_delete on storage.objects for delete to authenticated
  using (bucket_id = 'course-media' and public.is_course_staff(public.storage_course_id(name)));
create policy submissions_bucket_write on storage.objects for insert to authenticated
  with check (bucket_id = 'submissions' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy submissions_bucket_read on storage.objects for select to authenticated
  using (bucket_id = 'submissions' and (storage.foldername(name))[1] = (select auth.uid())::text);
