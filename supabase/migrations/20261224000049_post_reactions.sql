-- 0049 Post reactions (like, celebrate, insightful, support) on top of post_likes.
alter table public.post_likes
  add column reaction text not null default 'like'
  check (reaction in ('like','celebrate','insightful','support'));

-- Set, switch or remove (same reaction again) the caller's reaction. Returns the new reaction or null.
create or replace function public.react_post(p_post uuid, p_reaction text default 'like')
returns text language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user(); cur text;
begin
  if p_reaction not in ('like','celebrate','insightful','support') then
    raise exception 'invalid_input' using errcode = '23514';
  end if;
  if not exists (select 1 from public.posts where id = p_post and deleted_at is null
                  and not public.is_blocked_between(me, author_id)) then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  select reaction into cur from public.post_likes where post_id = p_post and user_id = me;
  if cur = p_reaction then
    delete from public.post_likes where post_id = p_post and user_id = me;
    return null;
  end if;
  insert into public.post_likes (post_id, user_id, reaction) values (p_post, me, p_reaction)
  on conflict (post_id, user_id) do update set reaction = excluded.reaction, created_at = now();
  return p_reaction;
end;
$$;
revoke all on function public.react_post(uuid, text) from public, anon;
grant execute on function public.react_post(uuid, text) to authenticated;

-- Reaction counts per post and the caller's own reaction, for a page of posts.
create or replace function public.post_reactions(p_posts uuid[])
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := public.require_user();
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object('post_id', pid, 'counts', coalesce(c.counts, '{}'::jsonb), 'mine', m.reaction))
      from unnest(p_posts[1:50]) as pid
      join public.posts p on p.id = pid and p.deleted_at is null
      left join lateral (select jsonb_object_agg(reaction, n) as counts
                           from (select reaction, count(*) as n from public.post_likes where post_id = pid group by reaction) x) c on true
      left join lateral (select reaction from public.post_likes where post_id = pid and user_id = me) m on true
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.post_reactions(uuid[]) from public, anon;
grant execute on function public.post_reactions(uuid[]) to authenticated;
