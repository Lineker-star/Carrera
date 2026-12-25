-- 0051 "Who viewed your profile": signed-in visitors of a public profile are logged once per day.
-- Viewers can browse privately (visibility.views = 'private'); the owner then only sees a count.
-- Rows older than 90 days are purged. No table access for clients: everything goes through RPCs.
create table public.profile_views (
  viewer_id uuid not null references auth.users on delete cascade,
  profile_id uuid not null references auth.users on delete cascade,
  day date not null default ((now() at time zone 'utc')::date),
  created_at timestamptz not null default now(),
  primary key (viewer_id, profile_id, day),
  check (viewer_id <> profile_id)
);
create index profile_views_profile_idx on public.profile_views (profile_id, day desc);
create index profile_views_day_idx on public.profile_views (day);
alter table public.profile_views enable row level security;
revoke all on public.profile_views from anon, authenticated;
-- no policies on purpose: only the security definer functions below touch this table.

create or replace function public.record_profile_view(p_profile uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null or me = p_profile then return; end if;
  if exists (select 1 from public.profiles where id = me and (suspended_at is not null or deleted_at is not null)) then return; end if;
  if not exists (select 1 from public.profiles where id = p_profile and deleted_at is null and suspended_at is null
                  and coalesce(visibility ->> 'profile', 'private') = 'public') then return; end if;
  if public.is_blocked_between(me, p_profile) then return; end if;
  insert into public.profile_views (viewer_id, profile_id) values (me, p_profile) on conflict do nothing;
  if random() < 0.02 then
    delete from public.profile_views where day < ((now() at time zone 'utc')::date - 90);
  end if;
end;
$$;
revoke all on function public.record_profile_view(uuid) from public, anon;
grant execute on function public.record_profile_view(uuid) to authenticated;

create or replace function public.my_profile_views(p_days int default 30)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := public.require_user(); d int := greatest(1, least(coalesce(p_days, 30), 90));
begin
  return jsonb_build_object(
    'days', d,
    'total', (select count(distinct v.viewer_id) from public.profile_views v
               where v.profile_id = me and v.day >= (now() at time zone 'utc')::date - d),
    'viewers', coalesce((
      select jsonb_agg(public.person_json(t.viewer_id) || jsonb_build_object('last_viewed', t.last_day) order by t.last_day desc)
        from (select v.viewer_id, max(v.day) as last_day
                from public.profile_views v
                join public.profiles p on p.id = v.viewer_id and p.deleted_at is null and p.suspended_at is null
               where v.profile_id = me and v.day >= (now() at time zone 'utc')::date - d
                 and coalesce(p.visibility ->> 'views', 'public') <> 'private'
                 and not public.is_blocked_between(me, v.viewer_id)
               group by v.viewer_id order by max(v.day) desc limit 30) t), '[]'::jsonb));
end;
$$;
revoke all on function public.my_profile_views(int) from public, anon;
grant execute on function public.my_profile_views(int) to authenticated;
