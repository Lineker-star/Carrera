-- 0047 "People you may know": suggestions from mutual connections and shared skills.
-- Only public, active profiles; never the caller, existing/pending connections or blocked users.
create or replace function public.people_you_may_know(p_limit int default 8)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := public.require_user();
begin
  return coalesce((
    select jsonb_agg(public.person_json(t.id) || jsonb_build_object('mutual', t.mutual, 'shared_skills', t.shared)
                     order by t.mutual desc, t.shared desc, t.id)
      from (
        select p.id,
               (select count(*)::int
                  from public.connections c1
                  join public.connections c2
                    on c2.status = 'accepted'
                   and (c2.requester_id = p.id or c2.addressee_id = p.id)
                   and case when c2.requester_id = p.id then c2.addressee_id else c2.requester_id end
                     = case when c1.requester_id = me then c1.addressee_id else c1.requester_id end
                 where c1.status = 'accepted' and (c1.requester_id = me or c1.addressee_id = me)) as mutual,
               (select count(*)::int
                  from public.user_skills a
                  join public.user_skills b on b.skill_id = a.skill_id and b.user_id = p.id
                 where a.user_id = me) as shared
          from public.profiles p
         where p.id <> me and p.deleted_at is null and p.suspended_at is null
           and coalesce(p.visibility ->> 'profile', 'private') = 'public'
           and not public.is_blocked_between(me, p.id)
           and not exists (
             select 1 from public.connections c
              where least(c.requester_id, c.addressee_id) = least(me, p.id)
                and greatest(c.requester_id, c.addressee_id) = greatest(me, p.id))
      ) t
     where t.mutual > 0 or t.shared > 0
     limit greatest(1, least(coalesce(p_limit, 8), 20))), '[]'::jsonb);
end;
$$;
revoke all on function public.people_you_may_know(int) from public, anon;
grant execute on function public.people_you_may_know(int) to authenticated;
