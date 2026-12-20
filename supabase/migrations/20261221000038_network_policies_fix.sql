-- 0038: policies cannot call the revoked is_blocked_between helper; use a caller-scoped wrapper.
create or replace function public.hidden_from_me(author uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_blocked_between(auth.uid(), author);
$$;
revoke all on function public.hidden_from_me(uuid) from public, anon;
grant execute on function public.hidden_from_me(uuid) to authenticated;

drop policy posts_select on public.posts;
create policy posts_select on public.posts for select to authenticated
  using (deleted_at is null and not public.hidden_from_me(author_id));
drop policy post_comments_select on public.post_comments;
create policy post_comments_select on public.post_comments for select to authenticated
  using (deleted_at is null and not public.hidden_from_me(author_id));
drop policy questions_select on public.questions;
create policy questions_select on public.questions for select to authenticated
  using (deleted_at is null and not public.hidden_from_me(author_id));
drop policy answers_select on public.answers;
create policy answers_select on public.answers for select to authenticated
  using (deleted_at is null and not public.hidden_from_me(author_id));
