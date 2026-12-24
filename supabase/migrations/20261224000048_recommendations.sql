-- 0048 Written recommendations (LinkedIn-style). A connection writes one for you; it only appears on
-- your public profile after you accept it. Writes go through RPCs; direct table writes are closed.
create table public.recommendations (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references auth.users on delete cascade,
  recipient_id uuid not null references auth.users on delete cascade,
  relationship text not null check (relationship in ('colleague','manager','mentor','classmate','client','other')),
  body text not null check (char_length(btrim(body)) between 30 and 1200),
  status text not null default 'pending' check (status in ('pending','visible','hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (author_id <> recipient_id),
  unique (author_id, recipient_id)
);
create index recommendations_recipient_idx on public.recommendations (recipient_id, status, created_at desc);
alter table public.recommendations enable row level security;
revoke all on public.recommendations from anon, authenticated;
grant select, delete on public.recommendations to authenticated;
create policy recommendations_select on public.recommendations for select to authenticated
  using (author_id = (select auth.uid()) or recipient_id = (select auth.uid()) or public.is_admin());
create policy recommendations_delete on public.recommendations for delete to authenticated
  using (author_id = (select auth.uid()) or recipient_id = (select auth.uid()));

-- Write or rewrite a recommendation (a rewrite goes back to pending). Needs an accepted connection.
create or replace function public.write_recommendation(p_recipient uuid, p_relationship text, p_body text)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user(); nm text;
begin
  if me = p_recipient then raise exception 'cannot_endorse_self' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.profiles where id = me and onboarding_step >= 6 and deleted_at is null) then
    raise exception 'onboarding_required' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.profiles where id = p_recipient and deleted_at is null and suspended_at is null) then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  if public.is_blocked_between(me, p_recipient) then raise exception 'blocked' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.connections c where c.status = 'accepted'
                  and least(c.requester_id, c.addressee_id) = least(me, p_recipient)
                  and greatest(c.requester_id, c.addressee_id) = greatest(me, p_recipient)) then
    raise exception 'not_connected' using errcode = 'P0001';
  end if;
  if (select count(*) from public.recommendations where author_id = me and updated_at > now() - interval '1 day') >= 5 then
    raise exception 'recommendation_limit' using errcode = 'P0001';
  end if;
  insert into public.recommendations (author_id, recipient_id, relationship, body)
  values (me, p_recipient, p_relationship, btrim(p_body))
  on conflict (author_id, recipient_id) do update
    set relationship = excluded.relationship, body = excluded.body, status = 'pending', updated_at = now();
  select coalesce(nullif(btrim(full_name), ''), handle::text, 'Carreraa') into nm from public.profiles where id = me;
  perform public.notify_user(p_recipient, 'network.recommendation',
    jsonb_build_object('en', 'New recommendation to review', 'fr', 'Nouvelle recommandation à examiner'),
    jsonb_build_object('en', nm || ' wrote you a recommendation. Accept it to show it on your profile.',
                       'fr', nm || ' vous a écrit une recommandation. Acceptez-la pour l''afficher sur votre profil.'),
    '/passport', jsonb_build_object('from', me));
end;
$$;
revoke all on function public.write_recommendation(uuid, text, text) from public, anon;
grant execute on function public.write_recommendation(uuid, text, text) to authenticated;

-- The recipient decides whether it shows on their public profile.
create or replace function public.respond_recommendation(p_id uuid, p_visible boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user();
begin
  update public.recommendations set status = case when p_visible then 'visible' else 'hidden' end
   where id = p_id and recipient_id = me;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
end;
$$;
revoke all on function public.respond_recommendation(uuid, boolean) from public, anon;
grant execute on function public.respond_recommendation(uuid, boolean) to authenticated;

create or replace function public.my_recommendations()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := public.require_user();
begin
  return jsonb_build_object(
    'received', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'person', public.person_json(r.author_id),
        'relationship', r.relationship, 'body', r.body, 'status', r.status, 'created_at', r.created_at)
        order by (r.status = 'pending') desc, r.created_at desc)
      from public.recommendations r where r.recipient_id = me), '[]'::jsonb),
    'given', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'person', public.person_json(r.recipient_id),
        'relationship', r.relationship, 'body', r.body, 'status', r.status, 'created_at', r.created_at)
        order by r.created_at desc)
      from public.recommendations r where r.author_id = me), '[]'::jsonb));
end;
$$;
revoke all on function public.my_recommendations() from public, anon;
grant execute on function public.my_recommendations() to authenticated;

-- Accepted recommendations on a public, active profile.
create or replace function public.public_recommendations(p_user uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'person', public.person_json(r.author_id),
           'relationship', r.relationship, 'body', r.body, 'created_at', r.created_at) order by r.created_at desc), '[]'::jsonb)
    from public.recommendations r
    join public.profiles rp on rp.id = r.recipient_id and rp.deleted_at is null and rp.suspended_at is null
     and coalesce(rp.visibility ->> 'profile', 'private') = 'public'
    join public.profiles ap on ap.id = r.author_id and ap.deleted_at is null and ap.suspended_at is null
   where r.recipient_id = p_user and r.status = 'visible';
$$;
grant execute on function public.public_recommendations(uuid) to anon, authenticated;
