-- INSERT ... RETURNING needs the new row to be visible to the SELECT policy; is_course_staff() (security definer)
-- cannot see a row inserted by the same statement, so owners get a direct, function-free policy.
create policy courses_select_own on public.courses for select to authenticated
  using (instructor_id = (select auth.uid()));
