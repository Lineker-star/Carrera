-- 0053: "new course" notifications. A published Carreraa course or a new ACADEXXA course is announced to members
-- whose skills or learning goal match, at most one such notification per member per day, with its own preference category.

alter table public.notification_preferences drop constraint notification_preferences_category_check;
alter table public.notification_preferences add constraint notification_preferences_category_check
  check (category in ('applications','interviews','alerts','jobs','payments','messages','account','courses'));

create or replace function public.notification_category(p_kind text)
returns text language sql immutable set search_path = '' as $$
  select case
    when p_kind like 'application.%' then 'applications'
    when p_kind like 'interview.%' then 'interviews'
    when p_kind = 'job.alert' then 'alerts'
    when p_kind like 'job.%' then 'jobs'
    when p_kind like 'payment.%' or p_kind like 'payout.%' or p_kind = 'course.sale' then 'payments'
    when p_kind like 'course.%' then 'courses'
    when p_kind like 'message.%' then 'messages'
    else 'account'
  end;
$$;

-- existing catalogue is not announced: only courses that appear from now on
alter table public.courses add column notified_at timestamptz;
alter table public.partner_courses add column notified_at timestamptz;
update public.courses set notified_at = now();
update public.partner_courses set notified_at = now();

create or replace function public.notify_new_courses()
returns int language plpgsql security definer set search_path = '' as $$
declare c record; p record; total int := 0; n int;
begin
  -- Carreraa courses that are published and not yet announced
  for c in select id, slug, title, language from public.courses
            where status = 'published' and notified_at is null order by published_at limit 20 loop
    with targets as (
      select pr.id from public.profiles pr
       where pr.deleted_at is null and pr.suspended_at is null
         and (
           exists (select 1 from public.course_skills cs join public.user_skills us on us.skill_id = cs.skill_id
                    where cs.course_id = c.id and us.user_id = pr.id)
           or ('learn' = any (pr.goals) and pr.locale = c.language)
         )
         and not exists (select 1 from public.notifications x
                          where x.user_id = pr.id and x.kind = 'course.new' and x.created_at > now() - interval '1 day')
         and not exists (select 1 from public.enrollments e where e.course_id = c.id and e.user_id = pr.id)
    )
    select count(*) into n from (select public.notify_user(t.id, 'course.new',
        jsonb_build_object('en', 'New course: ' || c.title, 'fr', 'Nouveau cours : ' || c.title),
        jsonb_build_object('en', 'A new course that fits your skills and goals is available.', 'fr', 'Un nouveau cours adapté à vos compétences et objectifs est disponible.'),
        '/courses/' || c.slug, jsonb_build_object('course_id', c.id)) from targets t) s;
    update public.courses set notified_at = now() where id = c.id;
    total := total + n;
  end loop;

  -- ACADEXXA courses that appeared since the last run
  for p in select id, title, domain from public.partner_courses
            where active and notified_at is null order by created_at limit 20 loop
    with targets as (
      select pr.id from public.profiles pr
       where pr.deleted_at is null and pr.suspended_at is null
         and (
           exists (select 1 from public.user_skills us join public.skills s on s.id = us.skill_id
                    where us.user_id = pr.id
                      and ((char_length(s.name ->> 'en') >= 4 and (p.title ilike '%' || (s.name ->> 'en') || '%' or p.domain ilike '%' || (s.name ->> 'en') || '%'))
                        or (char_length(s.name ->> 'fr') >= 4 and (p.title ilike '%' || (s.name ->> 'fr') || '%' or p.domain ilike '%' || (s.name ->> 'fr') || '%'))))
           or 'learn' = any (pr.goals)
         )
         and not exists (select 1 from public.notifications x
                          where x.user_id = pr.id and x.kind = 'course.new' and x.created_at > now() - interval '1 day')
    )
    select count(*) into n from (select public.notify_user(t.id, 'course.new',
        jsonb_build_object('en', 'New on ACADEXXA: ' || p.title, 'fr', 'Nouveau sur ACADEXXA : ' || p.title),
        jsonb_build_object('en', 'Open Courses to see it and others that may help you.', 'fr', 'Ouvrez Cours pour le voir ainsi que d''autres qui peuvent vous aider.'),
        '/courses', jsonb_build_object('partner_course_id', p.id)) from targets t) s;
    update public.partner_courses set notified_at = now() where id = p.id;
    total := total + n;
  end loop;
  return total;
end;
$$;
revoke all on function public.notify_new_courses() from public, anon, authenticated;
grant execute on function public.notify_new_courses() to service_role;
