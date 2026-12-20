-- Same reason as 0013: lesson_visible(id) cannot see a lesson inserted by the same statement,
-- so INSERT ... RETURNING failed. Staff get a direct policy on the row's own course_id.
create policy lessons_read_staff on public.lessons for select to authenticated
  using (public.is_course_staff(course_id));
