-- 0008 org roster: members can see each other's display name; contact only for owners/admins.
create or replace function public.org_roster(p_org uuid)
returns table (user_id uuid, role public.org_member_role, display_name text, contact text, joined_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare
  v_can_see_contact boolean;
begin
  if not public.is_org_member(p_org) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  v_can_see_contact := public.has_org_role(p_org, '{owner,admin}');
  return query
    select m.user_id,
           m.role,
           coalesce(nullif(trim(p.full_name), ''), nullif(split_part(u.email, '@', 1), ''), 'Member'),
           case when v_can_see_contact then coalesce(u.email::text, public.to_e164(u.phone::text)) end,
           m.created_at
      from public.organization_members m
      join auth.users u on u.id = m.user_id
      left join public.profiles p on p.id = m.user_id
     where m.org_id = p_org and m.accepted_at is not null
     order by m.created_at;
end;
$$;
revoke all on function public.org_roster(uuid) from public, anon;
grant execute on function public.org_roster(uuid) to authenticated;
