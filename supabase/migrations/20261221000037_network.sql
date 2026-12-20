-- 0037: Workforce Network (Phase 11): connections, follows, feed, groups, events, Q&A, mentorship.
-- All writes go through RPCs (rate limited, block aware). Reads use RPCs so profile data is exposed
-- only as name/handle/headline of people who took part in the shown content.

-- ------------------------------------------------------------------ helpers
create or replace function public.person_json(u uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when p.id is null or p.deleted_at is not null
    then jsonb_build_object('id', u, 'name', null, 'handle', null, 'headline', null)
    else jsonb_build_object('id', p.id,
      'name', coalesce(nullif(btrim(p.full_name), ''), p.handle::text),
      'handle', p.handle, 'headline', p.headline) end
  from (select u as id) x left join public.profiles p on p.id = x.id;
$$;
revoke all on function public.person_json(uuid) from public, anon, authenticated;

create or replace function public.require_user() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  if exists (select 1 from public.profiles where id = me and (suspended_at is not null or deleted_at is not null)) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return me;
end;
$$;
revoke all on function public.require_user() from public, anon, authenticated;

-- ------------------------------------------------------------------ tables
create table public.connections (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references auth.users on delete cascade,
  addressee_id uuid not null references auth.users on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  check (requester_id <> addressee_id)
);
create unique index connections_pair_idx on public.connections (least(requester_id, addressee_id), greatest(requester_id, addressee_id));
create index connections_addressee_idx on public.connections (addressee_id, status);
create index connections_requester_idx on public.connections (requester_id, status);
alter table public.connections enable row level security;

create table public.follows (
  follower_id uuid not null references auth.users on delete cascade,
  followee_id uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);
create index follows_followee_idx on public.follows (followee_id);
alter table public.follows enable row level security;

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,60}$'),
  name text not null check (char_length(btrim(name)) between 3 and 80),
  description text not null default '' check (char_length(description) <= 1000),
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now()
);
alter table public.groups enable row level security;

create table public.group_members (
  group_id uuid not null references public.groups on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  role text not null default 'member' check (role in ('owner','member')),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index group_members_user_idx on public.group_members (user_id);
alter table public.group_members enable row level security;

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references auth.users on delete cascade,
  group_id uuid references public.groups on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 3000),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index posts_feed_idx on public.posts (created_at desc) where deleted_at is null;
create index posts_group_idx on public.posts (group_id, created_at desc) where deleted_at is null;
create index posts_author_idx on public.posts (author_id, created_at desc);
alter table public.posts enable row level security;

create table public.post_likes (
  post_id uuid not null references public.posts on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
alter table public.post_likes enable row level security;

create table public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts on delete cascade,
  author_id uuid not null references auth.users on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 1500),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index post_comments_post_idx on public.post_comments (post_id, created_at);
alter table public.post_comments enable row level security;

create table public.events (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references auth.users on delete cascade,
  group_id uuid references public.groups on delete set null,
  title text not null check (char_length(btrim(title)) between 3 and 140),
  description text not null default '' check (char_length(description) <= 4000),
  mode text not null check (mode in ('online','offline')),
  location text check (char_length(location) <= 200),
  url text check (url ~ '^https://'),
  starts_at timestamptz not null,
  ends_at timestamptz,
  capacity int check (capacity is null or capacity between 1 and 100000),
  created_at timestamptz not null default now(),
  cancelled_at timestamptz,
  check (ends_at is null or ends_at > starts_at),
  check ((mode = 'offline' and location is not null) or (mode = 'online' and url is not null))
);
create index events_start_idx on public.events (starts_at) where cancelled_at is null;
alter table public.events enable row level security;

create table public.event_rsvps (
  event_id uuid not null references public.events on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  status text not null check (status in ('going','interested')),
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);
alter table public.event_rsvps enable row level security;

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references auth.users on delete cascade,
  title text not null check (char_length(btrim(title)) between 8 and 160),
  body text not null default '' check (char_length(body) <= 4000),
  accepted_answer_id uuid,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index questions_created_idx on public.questions (created_at desc) where deleted_at is null;
alter table public.questions enable row level security;

create table public.answers (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions on delete cascade,
  author_id uuid not null references auth.users on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 4000),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index answers_question_idx on public.answers (question_id, created_at);
alter table public.answers enable row level security;
alter table public.questions add constraint questions_accepted_fk
  foreign key (accepted_answer_id) references public.answers on delete set null;

create table public.mentor_profiles (
  user_id uuid primary key references auth.users on delete cascade,
  headline text not null check (char_length(btrim(headline)) between 3 and 140),
  bio text not null default '' check (char_length(bio) <= 2000),
  expertise text[] not null default '{}' check (cardinality(expertise) <= 10),
  languages text[] not null default '{fr}' check (languages <@ array['fr','en']),
  active boolean not null default true,
  updated_at timestamptz not null default now()
);
create index mentor_profiles_active_idx on public.mentor_profiles (active);
alter table public.mentor_profiles enable row level security;

create table public.mentorship_sessions (
  id uuid primary key default gen_random_uuid(),
  mentor_id uuid not null references auth.users on delete cascade,
  mentee_id uuid not null references auth.users on delete cascade,
  starts_at timestamptz not null,
  minutes int not null check (minutes in (15,30,45,60)),
  topic text not null check (char_length(btrim(topic)) between 3 and 500),
  status text not null default 'requested' check (status in ('requested','confirmed','declined','cancelled','completed')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  check (mentor_id <> mentee_id)
);
create index mentorship_mentor_idx on public.mentorship_sessions (mentor_id, starts_at);
create index mentorship_mentee_idx on public.mentorship_sessions (mentee_id, starts_at);
alter table public.mentorship_sessions enable row level security;

-- ---------------------------------------------------------------------- RLS
revoke all on public.connections, public.follows, public.groups, public.group_members, public.posts,
  public.post_likes, public.post_comments, public.events, public.event_rsvps, public.questions,
  public.answers, public.mentor_profiles, public.mentorship_sessions from anon, authenticated;
grant select on public.connections, public.follows, public.groups, public.group_members, public.posts,
  public.post_comments, public.events, public.event_rsvps, public.questions, public.answers,
  public.mentor_profiles, public.mentorship_sessions, public.post_likes to authenticated;

create policy connections_select on public.connections for select to authenticated
  using (requester_id = (select auth.uid()) or addressee_id = (select auth.uid()));
create policy follows_select on public.follows for select to authenticated
  using (follower_id = (select auth.uid()) or followee_id = (select auth.uid()));
create policy groups_select on public.groups for select to authenticated using (true);
create policy group_members_select on public.group_members for select to authenticated using (true);
create policy posts_select on public.posts for select to authenticated
  using (deleted_at is null and not public.is_blocked_between((select auth.uid()), author_id));
create policy post_likes_select on public.post_likes for select to authenticated
  using (user_id = (select auth.uid()));
create policy post_comments_select on public.post_comments for select to authenticated
  using (deleted_at is null and not public.is_blocked_between((select auth.uid()), author_id));
create policy events_select on public.events for select to authenticated using (cancelled_at is null);
create policy event_rsvps_select on public.event_rsvps for select to authenticated
  using (user_id = (select auth.uid()));
create policy questions_select on public.questions for select to authenticated
  using (deleted_at is null and not public.is_blocked_between((select auth.uid()), author_id));
create policy answers_select on public.answers for select to authenticated
  using (deleted_at is null and not public.is_blocked_between((select auth.uid()), author_id));
create policy mentor_profiles_select on public.mentor_profiles for select to authenticated
  using (active or user_id = (select auth.uid()));
create policy mentorship_select on public.mentorship_sessions for select to authenticated
  using (mentor_id = (select auth.uid()) or mentee_id = (select auth.uid()));

-- reports may now target network content
alter table public.reports drop constraint reports_target_type_check;
alter table public.reports add constraint reports_target_type_check
  check (target_type in ('job','user','org','course','message','review','post','comment','question','answer'));

-- ------------------------------------------------------------ connections
create or replace function public.request_connection(p_user uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user(); c public.connections; pending int; nm text;
begin
  if p_user = me or not exists (select 1 from public.profiles where id = p_user and deleted_at is null) then
    raise exception 'not_found' using errcode = 'P0001'; end if;
  if public.is_blocked_between(me, p_user) then raise exception 'blocked' using errcode = 'P0001'; end if;
  select * into c from public.connections
   where least(requester_id, addressee_id) = least(me, p_user) and greatest(requester_id, addressee_id) = greatest(me, p_user);
  if found then
    if c.status = 'accepted' then return 'accepted'; end if;
    if c.requester_id = p_user then
      update public.connections set status = 'accepted', responded_at = now() where id = c.id;
      return 'accepted';
    end if;
    return 'pending';
  end if;
  select count(*) into pending from public.connections where requester_id = me and status = 'pending';
  if pending >= 50 then raise exception 'rate_limited' using errcode = 'P0001'; end if;
  insert into public.connections (requester_id, addressee_id) values (me, p_user);
  select coalesce(nullif(btrim(full_name), ''), handle::text, 'Carrera') into nm from public.profiles where id = me;
  perform public.notify_user(p_user, 'network.connection_request',
    jsonb_build_object('en', 'New connection request', 'fr', 'Nouvelle demande de connexion'),
    jsonb_build_object('en', nm || ' wants to connect with you.', 'fr', nm || ' souhaite se connecter avec vous.'),
    '/network', jsonb_build_object('from', me));
  return 'pending';
end;
$$;

create or replace function public.respond_connection(p_user uuid, p_accept boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user(); n int;
begin
  if p_accept then
    update public.connections set status = 'accepted', responded_at = now()
     where requester_id = p_user and addressee_id = me and status = 'pending';
  else
    delete from public.connections where requester_id = p_user and addressee_id = me and status = 'pending';
  end if;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'not_found' using errcode = 'P0001'; end if;
end;
$$;

create or replace function public.remove_connection(p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user();
begin
  delete from public.connections
   where (requester_id = me and addressee_id = p_user) or (requester_id = p_user and addressee_id = me);
end;
$$;

create or replace function public.set_follow(p_user uuid, p_follow boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user();
begin
  if p_user = me then raise exception 'invalid_input' using errcode = 'P0001'; end if;
  if p_follow then
    if public.is_blocked_between(me, p_user) then raise exception 'blocked' using errcode = 'P0001'; end if;
    if not exists (select 1 from public.profiles where id = p_user and deleted_at is null) then
      raise exception 'not_found' using errcode = 'P0001'; end if;
    insert into public.follows (follower_id, followee_id) values (me, p_user) on conflict do nothing;
  else
    delete from public.follows where follower_id = me and followee_id = p_user;
  end if;
end;
$$;

-- people with a public profile, plus relationship state toward the caller
create or replace function public.search_people(p_q text default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := public.require_user(); q text := nullif(btrim(coalesce(p_q, '')), '');
begin
  return coalesce((
    select jsonb_agg(row_to_json(t)::jsonb order by t.name) from (
      select p.id, coalesce(nullif(btrim(p.full_name), ''), p.handle::text) as name, p.handle, p.headline,
             case when c.id is null then 'none' when c.status = 'accepted' then 'connected'
                  when c.requester_id = me then 'sent' else 'received' end as relation,
             exists (select 1 from public.follows f where f.follower_id = me and f.followee_id = p.id) as following
        from public.profiles p
        left join public.connections c on least(c.requester_id, c.addressee_id) = least(me, p.id)
                                      and greatest(c.requester_id, c.addressee_id) = greatest(me, p.id)
       where p.id <> me and p.deleted_at is null and p.suspended_at is null
         and coalesce(p.visibility ->> 'profile', 'private') = 'public'
         and not public.is_blocked_between(me, p.id)
         and (q is null or p.full_name ilike '%' || q || '%' or p.handle::text ilike '%' || q || '%'
              or p.headline ilike '%' || q || '%')
       order by p.full_name nulls last limit 30) t), '[]'::jsonb);
end;
$$;

create or replace function public.my_network()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := public.require_user();
begin
  return jsonb_build_object(
    'connections', coalesce((select jsonb_agg(public.person_json(case when requester_id = me then addressee_id else requester_id end)
                                              order by responded_at desc)
       from public.connections where status = 'accepted' and (requester_id = me or addressee_id = me)), '[]'::jsonb),
    'incoming', coalesce((select jsonb_agg(public.person_json(requester_id) order by created_at desc)
       from public.connections where status = 'pending' and addressee_id = me), '[]'::jsonb),
    'outgoing', coalesce((select jsonb_agg(public.person_json(addressee_id) order by created_at desc)
       from public.connections where status = 'pending' and requester_id = me), '[]'::jsonb),
    'following', coalesce((select jsonb_agg(public.person_json(followee_id) order by created_at desc)
       from public.follows where follower_id = me), '[]'::jsonb));
end;
$$;

-- connections and mentorship partners may message each other
create or replace function public.can_message(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select a <> b and not public.is_blocked_between(a, b) and (
    exists (
      select 1 from public.applications ap
        join public.jobs j on j.id = ap.job_id
        join public.organization_members m on m.org_id = j.org_id and m.accepted_at is not null
                                           and m.role in ('owner','admin','recruiter')
       where (ap.applicant_id = a and m.user_id = b) or (ap.applicant_id = b and m.user_id = a))
    or exists (
      select 1 from public.talent_invites ti
        join public.organization_members m on m.org_id = ti.org_id and m.accepted_at is not null
                                           and m.role in ('owner','admin','recruiter')
       where (ti.user_id = a and m.user_id = b) or (ti.user_id = b and m.user_id = a))
    or exists (
      select 1 from public.connections c
       where c.status = 'accepted'
         and ((c.requester_id = a and c.addressee_id = b) or (c.requester_id = b and c.addressee_id = a)))
    or exists (
      select 1 from public.mentorship_sessions s
       where s.status in ('confirmed','completed')
         and ((s.mentor_id = a and s.mentee_id = b) or (s.mentor_id = b and s.mentee_id = a)))
  );
$$;

-- ------------------------------------------------------------ groups
create or replace function public.create_group(p_name text, p_description text)
returns text language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user(); base text; s text; g uuid; n int := 0;
begin
  if (select count(*) from public.groups where created_by = me) >= 3 then
    raise exception 'rate_limited' using errcode = 'P0001'; end if;
  base := regexp_replace(lower(extensions.unaccent(btrim(coalesce(p_name, '')))), '[^a-z0-9]+', '-', 'g');
  base := trim(both '-' from base);
  if char_length(base) < 2 then base := 'group'; end if;
  s := left(base, 50);
  while exists (select 1 from public.groups where slug = s) loop
    n := n + 1; s := left(base, 50) || '-' || n;
  end loop;
  insert into public.groups (slug, name, description, created_by)
  values (s, btrim(p_name), coalesce(btrim(p_description), ''), me) returning id into g;
  insert into public.group_members (group_id, user_id, role) values (g, me, 'owner');
  return s;
end;
$$;

create or replace function public.set_group_membership(p_group uuid, p_join boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user();
begin
  if not exists (select 1 from public.groups where id = p_group) then
    raise exception 'not_found' using errcode = 'P0001'; end if;
  if p_join then
    insert into public.group_members (group_id, user_id) values (p_group, me) on conflict do nothing;
  else
    if exists (select 1 from public.group_members where group_id = p_group and user_id = me and role = 'owner') then
      raise exception 'last_owner' using errcode = 'P0001'; end if;
    delete from public.group_members where group_id = p_group and user_id = me;
  end if;
end;
$$;

create or replace function public.list_groups()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := public.require_user();
begin
  return coalesce((select jsonb_agg(row_to_json(t)::jsonb order by t.members desc, t.name) from (
    select g.id, g.slug, g.name, g.description,
           (select count(*) from public.group_members m where m.group_id = g.id) as members,
           exists (select 1 from public.group_members m where m.group_id = g.id and m.user_id = me) as joined
      from public.groups g order by g.created_at desc limit 100) t), '[]'::jsonb);
end;
$$;

-- ------------------------------------------------------------ posts
create or replace function public.create_post(p_body text, p_group uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user(); v uuid;
begin
  if char_length(btrim(coalesce(p_body, ''))) not between 1 and 3000 then
    raise exception 'invalid_input' using errcode = 'P0001'; end if;
  if (select count(*) from public.posts where author_id = me and created_at > now() - interval '1 day') >= 20 then
    raise exception 'rate_limited' using errcode = 'P0001'; end if;
  if p_group is not null and not exists (select 1 from public.group_members where group_id = p_group and user_id = me) then
    raise exception 'forbidden' using errcode = '42501'; end if;
  insert into public.posts (author_id, group_id, body) values (me, p_group, btrim(p_body)) returning id into v;
  return v;
end;
$$;

create or replace function public.delete_post(p_post uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user();
begin
  update public.posts set deleted_at = now()
   where id = p_post and deleted_at is null
     and (author_id = me or public.is_platform('moderator') or public.is_platform('admin'));
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
end;
$$;

create or replace function public.toggle_like(p_post uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user();
begin
  if not exists (select 1 from public.posts where id = p_post and deleted_at is null) then
    raise exception 'not_found' using errcode = 'P0001'; end if;
  if exists (select 1 from public.post_likes where post_id = p_post and user_id = me) then
    delete from public.post_likes where post_id = p_post and user_id = me; return false;
  end if;
  insert into public.post_likes (post_id, user_id) values (p_post, me);
  return true;
end;
$$;

create or replace function public.add_comment(p_post uuid, p_body text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user(); v uuid; owner uuid;
begin
  if char_length(btrim(coalesce(p_body, ''))) not between 1 and 1500 then
    raise exception 'invalid_input' using errcode = 'P0001'; end if;
  select author_id into owner from public.posts where id = p_post and deleted_at is null;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  if public.is_blocked_between(me, owner) then raise exception 'blocked' using errcode = 'P0001'; end if;
  if (select count(*) from public.post_comments where author_id = me and created_at > now() - interval '1 hour') >= 60 then
    raise exception 'rate_limited' using errcode = 'P0001'; end if;
  insert into public.post_comments (post_id, author_id, body) values (p_post, me, btrim(p_body)) returning id into v;
  return v;
end;
$$;

create or replace function public.delete_comment(p_comment uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user();
begin
  update public.post_comments set deleted_at = now()
   where id = p_comment and deleted_at is null
     and (author_id = me or public.is_platform('moderator') or public.is_platform('admin'));
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
end;
$$;

-- scope: all | following (people you follow or are connected to, and yourself) | group
create or replace function public.get_feed(p_scope text default 'all', p_group uuid default null, p_before timestamptz default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := public.require_user();
begin
  return coalesce((select jsonb_agg(row_to_json(t)::jsonb order by t.created_at desc) from (
    select p.id, p.body, p.created_at, p.author_id, public.person_json(p.author_id) as author,
           p.group_id, g.name as group_name, g.slug as group_slug,
           (select count(*) from public.post_likes l where l.post_id = p.id) as likes,
           (select count(*) from public.post_comments c where c.post_id = p.id and c.deleted_at is null) as comments,
           exists (select 1 from public.post_likes l where l.post_id = p.id and l.user_id = me) as liked
      from public.posts p left join public.groups g on g.id = p.group_id
     where p.deleted_at is null and not public.is_blocked_between(me, p.author_id)
       and (p_before is null or p.created_at < p_before)
       and case p_scope
             when 'group' then p.group_id = p_group
             when 'following' then p.author_id = me
               or exists (select 1 from public.follows f where f.follower_id = me and f.followee_id = p.author_id)
               or exists (select 1 from public.connections c where c.status = 'accepted'
                           and ((c.requester_id = me and c.addressee_id = p.author_id)
                             or (c.requester_id = p.author_id and c.addressee_id = me)))
             else true end
     order by p.created_at desc limit 20) t), '[]'::jsonb);
end;
$$;

create or replace function public.get_post(p_post uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := public.require_user(); res jsonb;
begin
  select row_to_json(t)::jsonb into res from (
    select p.id, p.body, p.created_at, p.author_id, public.person_json(p.author_id) as author,
           p.group_id, g.name as group_name, g.slug as group_slug,
           (select count(*) from public.post_likes l where l.post_id = p.id) as likes,
           exists (select 1 from public.post_likes l where l.post_id = p.id and l.user_id = me) as liked,
           coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'body', c.body, 'created_at', c.created_at,
                     'author_id', c.author_id, 'author', public.person_json(c.author_id)) order by c.created_at)
              from public.post_comments c where c.post_id = p.id and c.deleted_at is null
               and not public.is_blocked_between(me, c.author_id)), '[]'::jsonb) as comment_list
      from public.posts p left join public.groups g on g.id = p.group_id
     where p.id = p_post and p.deleted_at is null and not public.is_blocked_between(me, p.author_id)) t;
  return res;
end;
$$;

-- ------------------------------------------------------------ events
create or replace function public.create_event(
  p_title text, p_description text, p_mode text, p_location text, p_url text,
  p_starts timestamptz, p_ends timestamptz, p_capacity int, p_group uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user(); v uuid;
begin
  if p_starts <= now() then raise exception 'invalid_date' using errcode = 'P0001'; end if;
  if (select count(*) from public.events where host_id = me and created_at > now() - interval '1 day') >= 5 then
    raise exception 'rate_limited' using errcode = 'P0001'; end if;
  if p_group is not null and not exists (select 1 from public.group_members where group_id = p_group and user_id = me) then
    raise exception 'forbidden' using errcode = '42501'; end if;
  insert into public.events (host_id, group_id, title, description, mode, location, url, starts_at, ends_at, capacity)
  values (me, p_group, btrim(p_title), coalesce(btrim(p_description), ''), p_mode,
          case when p_mode = 'offline' then nullif(btrim(p_location), '') end,
          case when p_mode = 'online' then nullif(btrim(p_url), '') end, p_starts, p_ends, p_capacity)
  returning id into v;
  insert into public.event_rsvps (event_id, user_id, status) values (v, me, 'going');
  return v;
end;
$$;

create or replace function public.cancel_event(p_event uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user();
begin
  update public.events set cancelled_at = now()
   where id = p_event and cancelled_at is null
     and (host_id = me or public.is_platform('moderator') or public.is_platform('admin'));
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
end;
$$;

-- p_status: going | interested | none
create or replace function public.rsvp_event(p_event uuid, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user(); e public.events; going int;
begin
  select * into e from public.events where id = p_event and cancelled_at is null;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  if p_status = 'none' then
    delete from public.event_rsvps where event_id = p_event and user_id = me; return;
  end if;
  if p_status not in ('going','interested') then raise exception 'invalid_input' using errcode = 'P0001'; end if;
  if e.starts_at < now() then raise exception 'invalid_date' using errcode = 'P0001'; end if;
  if p_status = 'going' and e.capacity is not null then
    select count(*) into going from public.event_rsvps where event_id = p_event and status = 'going' and user_id <> me;
    if going >= e.capacity then raise exception 'cohort_full' using errcode = 'P0001'; end if;
  end if;
  insert into public.event_rsvps (event_id, user_id, status) values (p_event, me, p_status)
  on conflict (event_id, user_id) do update set status = excluded.status;
end;
$$;

create or replace function public.list_events(p_past boolean default false)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := public.require_user();
begin
  return coalesce((select jsonb_agg(row_to_json(t)::jsonb order by t.starts_at) from (
    select e.id, e.title, e.description, e.mode, e.location, e.url, e.starts_at, e.ends_at, e.capacity, e.host_id,
           public.person_json(e.host_id) as host, g.name as group_name,
           (select count(*) from public.event_rsvps r where r.event_id = e.id and r.status = 'going') as going,
           (select r.status from public.event_rsvps r where r.event_id = e.id and r.user_id = me) as my_status
      from public.events e left join public.groups g on g.id = e.group_id
     where e.cancelled_at is null and not public.is_blocked_between(me, e.host_id)
       and case when p_past then e.starts_at < now()
                else coalesce(e.ends_at, e.starts_at + interval '3 hours') >= now() end
     order by e.starts_at limit 50) t), '[]'::jsonb);
end;
$$;

-- ------------------------------------------------------------ Q&A
create or replace function public.ask_question(p_title text, p_body text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user(); v uuid;
begin
  if char_length(btrim(coalesce(p_title, ''))) not between 8 and 160 then
    raise exception 'invalid_input' using errcode = 'P0001'; end if;
  if (select count(*) from public.questions where author_id = me and created_at > now() - interval '1 day') >= 10 then
    raise exception 'rate_limited' using errcode = 'P0001'; end if;
  insert into public.questions (author_id, title, body)
  values (me, btrim(p_title), coalesce(btrim(p_body), '')) returning id into v;
  return v;
end;
$$;

create or replace function public.answer_question(p_question uuid, p_body text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user(); v uuid; q public.questions; nm text;
begin
  if char_length(btrim(coalesce(p_body, ''))) not between 1 and 4000 then
    raise exception 'invalid_input' using errcode = 'P0001'; end if;
  select * into q from public.questions where id = p_question and deleted_at is null;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  if public.is_blocked_between(me, q.author_id) then raise exception 'blocked' using errcode = 'P0001'; end if;
  if (select count(*) from public.answers where author_id = me and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'rate_limited' using errcode = 'P0001'; end if;
  insert into public.answers (question_id, author_id, body) values (p_question, me, btrim(p_body)) returning id into v;
  if q.author_id <> me then
    select coalesce(nullif(btrim(full_name), ''), handle::text, 'Carrera') into nm from public.profiles where id = me;
    perform public.notify_user(q.author_id, 'network.answer',
      jsonb_build_object('en', 'New answer to your question', 'fr', 'Nouvelle réponse à votre question'),
      jsonb_build_object('en', nm || ' answered "' || left(q.title, 80) || '".',
                         'fr', nm || ' a répondu à « ' || left(q.title, 80) || ' ».'),
      '/network/questions/' || q.id, jsonb_build_object('question', q.id));
  end if;
  return v;
end;
$$;

create or replace function public.accept_answer(p_answer uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user(); a public.answers;
begin
  select * into a from public.answers where id = p_answer and deleted_at is null;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  update public.questions set accepted_answer_id = a.id where id = a.question_id and author_id = me and deleted_at is null;
  if not found then raise exception 'forbidden' using errcode = '42501'; end if;
end;
$$;

create or replace function public.delete_question_content(p_kind text, p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user();
        staff boolean := public.is_platform('moderator') or public.is_platform('admin');
begin
  if p_kind = 'question' then
    update public.questions set deleted_at = now() where id = p_id and deleted_at is null and (author_id = me or staff);
  elsif p_kind = 'answer' then
    update public.answers set deleted_at = now() where id = p_id and deleted_at is null and (author_id = me or staff);
  else raise exception 'invalid_input' using errcode = 'P0001'; end if;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
end;
$$;

create or replace function public.list_questions(p_q text default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := public.require_user(); q text := nullif(btrim(coalesce(p_q, '')), '');
begin
  return coalesce((select jsonb_agg(row_to_json(t)::jsonb order by t.created_at desc) from (
    select x.id, x.title, x.created_at, public.person_json(x.author_id) as author,
           (select count(*) from public.answers a where a.question_id = x.id and a.deleted_at is null) as answers,
           x.accepted_answer_id is not null as solved
      from public.questions x
     where x.deleted_at is null and not public.is_blocked_between(me, x.author_id)
       and (q is null or x.title ilike '%' || q || '%' or x.body ilike '%' || q || '%')
     order by x.created_at desc limit 50) t), '[]'::jsonb);
end;
$$;

create or replace function public.get_question(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := public.require_user(); res jsonb;
begin
  select row_to_json(t)::jsonb into res from (
    select x.id, x.title, x.body, x.created_at, x.author_id, public.person_json(x.author_id) as author,
           x.accepted_answer_id,
           coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'body', a.body, 'created_at', a.created_at,
                     'author_id', a.author_id, 'author', public.person_json(a.author_id),
                     'accepted', a.id = x.accepted_answer_id)
                     order by (a.id = x.accepted_answer_id) desc, a.created_at)
              from public.answers a where a.question_id = x.id and a.deleted_at is null
               and not public.is_blocked_between(me, a.author_id)), '[]'::jsonb) as answer_list
      from public.questions x
     where x.id = p_id and x.deleted_at is null and not public.is_blocked_between(me, x.author_id)) t;
  return res;
end;
$$;

-- ------------------------------------------------------------ mentorship
create or replace function public.save_mentor_profile(
  p_headline text, p_bio text, p_expertise text[], p_languages text[], p_active boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user();
begin
  insert into public.mentor_profiles (user_id, headline, bio, expertise, languages, active)
  values (me, btrim(p_headline), coalesce(btrim(p_bio), ''), coalesce(p_expertise, '{}'),
          coalesce(p_languages, '{fr}'), coalesce(p_active, true))
  on conflict (user_id) do update set headline = excluded.headline, bio = excluded.bio,
    expertise = excluded.expertise, languages = excluded.languages, active = excluded.active, updated_at = now();
  insert into public.user_personas (user_id, persona) values (me, 'mentor') on conflict do nothing;
end;
$$;

create or replace function public.list_mentors(p_q text default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := public.require_user(); q text := nullif(btrim(coalesce(p_q, '')), '');
begin
  return coalesce((select jsonb_agg(row_to_json(t)::jsonb order by t.name) from (
    select m.user_id as id, public.person_json(m.user_id) ->> 'name' as name, m.headline, m.bio, m.expertise, m.languages
      from public.mentor_profiles m
     where m.active and m.user_id <> me and not public.is_blocked_between(me, m.user_id)
       and (q is null or m.headline ilike '%' || q || '%' or m.bio ilike '%' || q || '%'
            or exists (select 1 from unnest(m.expertise) e where e ilike '%' || q || '%'))
     limit 50) t), '[]'::jsonb);
end;
$$;

create or replace function public.request_session(p_mentor uuid, p_starts timestamptz, p_minutes int, p_topic text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user(); v uuid; nm text;
begin
  if p_mentor = me then raise exception 'invalid_input' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.mentor_profiles where user_id = p_mentor and active) then
    raise exception 'not_found' using errcode = 'P0001'; end if;
  if public.is_blocked_between(me, p_mentor) then raise exception 'blocked' using errcode = 'P0001'; end if;
  if p_starts <= now() + interval '1 hour' then raise exception 'invalid_date' using errcode = 'P0001'; end if;
  if (select count(*) from public.mentorship_sessions where mentee_id = me and status = 'requested') >= 5 then
    raise exception 'rate_limited' using errcode = 'P0001'; end if;
  insert into public.mentorship_sessions (mentor_id, mentee_id, starts_at, minutes, topic)
  values (p_mentor, me, p_starts, p_minutes, btrim(p_topic)) returning id into v;
  select coalesce(nullif(btrim(full_name), ''), handle::text, 'Carrera') into nm from public.profiles where id = me;
  perform public.notify_user(p_mentor, 'network.session_request',
    jsonb_build_object('en', 'New mentorship request', 'fr', 'Nouvelle demande de mentorat'),
    jsonb_build_object('en', nm || ' asked for a session.', 'fr', nm || ' demande une séance.'),
    '/network/mentors', jsonb_build_object('session', v));
  return v;
end;
$$;

-- actions: confirm | decline (mentor), cancel (either, before it starts), complete (mentor, after start)
create or replace function public.update_session(p_session uuid, p_action text)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user(); s public.mentorship_sessions; other uuid; nm text;
        verb_en text; verb_fr text;
begin
  select * into s from public.mentorship_sessions where id = p_session and (mentor_id = me or mentee_id = me);
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  if p_action in ('confirm','decline') then
    if s.mentor_id <> me or s.status <> 'requested' then raise exception 'invalid_state' using errcode = 'P0001'; end if;
    update public.mentorship_sessions
       set status = case p_action when 'confirm' then 'confirmed' else 'declined' end, responded_at = now()
     where id = s.id;
  elsif p_action = 'cancel' then
    if s.status not in ('requested','confirmed') or s.starts_at < now() then
      raise exception 'invalid_state' using errcode = 'P0001'; end if;
    update public.mentorship_sessions set status = 'cancelled', responded_at = now() where id = s.id;
  elsif p_action = 'complete' then
    if s.mentor_id <> me or s.status <> 'confirmed' or s.starts_at > now() then
      raise exception 'invalid_state' using errcode = 'P0001'; end if;
    update public.mentorship_sessions set status = 'completed', responded_at = now() where id = s.id;
  else raise exception 'invalid_input' using errcode = 'P0001'; end if;
  other := case when s.mentor_id = me then s.mentee_id else s.mentor_id end;
  select coalesce(nullif(btrim(full_name), ''), handle::text, 'Carrera') into nm from public.profiles where id = me;
  verb_en := case p_action when 'confirm' then 'confirmed' when 'decline' then 'declined'
                           when 'cancel' then 'cancelled' else 'completed' end;
  verb_fr := case p_action when 'confirm' then 'confirmé' when 'decline' then 'refusé'
                           when 'cancel' then 'annulé' else 'terminé' end;
  perform public.notify_user(other, 'network.session_update',
    jsonb_build_object('en', 'Mentorship session ' || verb_en, 'fr', 'Séance de mentorat ' || verb_fr),
    jsonb_build_object('en', nm || ' ' || verb_en || ' your session.', 'fr', nm || ' a ' || verb_fr || ' votre séance.'),
    '/network/mentors', jsonb_build_object('session', s.id));
end;
$$;

create or replace function public.my_sessions()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := public.require_user();
begin
  return coalesce((select jsonb_agg(row_to_json(t)::jsonb order by t.starts_at desc) from (
    select s.id, s.starts_at, s.minutes, s.topic, s.status, s.mentor_id, s.mentee_id,
           (s.mentor_id = me) as i_am_mentor,
           public.person_json(case when s.mentor_id = me then s.mentee_id else s.mentor_id end) as other
      from public.mentorship_sessions s where s.mentor_id = me or s.mentee_id = me
     order by s.starts_at desc limit 50) t), '[]'::jsonb);
end;
$$;

create or replace function public.my_mentor_profile()
returns jsonb language sql stable security definer set search_path = '' as $$
  select to_jsonb(m) - 'updated_at' from public.mentor_profiles m where m.user_id = auth.uid();
$$;

-- ------------------------------------------------------------ content reports
create or replace function public.report_content(p_type text, p_id uuid, p_reason text, p_details text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user(); snippet text;
begin
  if p_type not in ('post','comment','question','answer') then
    raise exception 'invalid_input' using errcode = 'P0001'; end if;
  if (select count(*) from public.reports where reporter_id = me and created_at > now() - interval '1 day') >= 10 then
    raise exception 'report_limit' using errcode = 'P0001'; end if;
  snippet := case p_type
    when 'post' then (select left(body, 500) from public.posts where id = p_id)
    when 'comment' then (select left(body, 500) from public.post_comments where id = p_id)
    when 'question' then (select left(title || ' ' || body, 500) from public.questions where id = p_id)
    else (select left(body, 500) from public.answers where id = p_id) end;
  if snippet is null then raise exception 'not_found' using errcode = 'P0001'; end if;
  begin
    insert into public.reports (reporter_id, target_type, target_id, reason, details)
    values (me, p_type, p_id, p_reason,
            left(coalesce(nullif(btrim(p_details), '') || E'\n', '') || 'Content: ' || snippet, 2000));
  exception when unique_violation then
    raise exception 'already_reported' using errcode = 'P0001';
  end;
end;
$$;

-- ------------------------------------------------------------ grants
do $$
declare f text;
begin
  foreach f in array array[
    'request_connection(uuid)','respond_connection(uuid,boolean)','remove_connection(uuid)',
    'set_follow(uuid,boolean)','search_people(text)','my_network()','create_group(text,text)',
    'set_group_membership(uuid,boolean)','list_groups()','create_post(text,uuid)','delete_post(uuid)',
    'toggle_like(uuid)','add_comment(uuid,text)','delete_comment(uuid)',
    'get_feed(text,uuid,timestamptz)','get_post(uuid)',
    'create_event(text,text,text,text,text,timestamptz,timestamptz,int,uuid)','cancel_event(uuid)',
    'rsvp_event(uuid,text)','list_events(boolean)','ask_question(text,text)','answer_question(uuid,text)',
    'accept_answer(uuid)','delete_question_content(text,uuid)','list_questions(text)','get_question(uuid)',
    'save_mentor_profile(text,text,text[],text[],boolean)','list_mentors(text)',
    'request_session(uuid,timestamptz,int,text)','update_session(uuid,text)','my_sessions()',
    'my_mentor_profile()','report_content(text,uuid,text,text)']
  loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
