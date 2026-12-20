-- 0012: optional file path for assignment submissions.
drop function if exists public.submit_assignment(uuid, text, text);
create or replace function public.submit_assignment(p_assignment uuid, p_body text, p_file_path text default null)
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


revoke all on function public.submit_assignment(uuid, text, text) from public, anon;
grant execute on function public.submit_assignment(uuid, text, text) to authenticated;
