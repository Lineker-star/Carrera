-- 0060: edit posts, events and groups; delete a group; photos in posts; tell attendees about event changes.

alter table public.posts add column edited_at timestamptz;
alter table public.events add column edited_at timestamptz;

-- ------------------------------------------------------------------ post photos
create table public.post_photos (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts on delete cascade,
  path text not null unique,
  alt text not null default '' check (char_length(alt) <= 300),
  width int not null check (width between 1 and 10000),
  height int not null check (height between 1 and 10000),
  position int not null check (position between 1 and 4),
  created_at timestamptz not null default now(),
  unique (post_id, position)
);
alter table public.post_photos enable row level security;
revoke all on public.post_photos from anon, authenticated;
grant select on public.post_photos to authenticated;
-- a photo is visible exactly when its post is (the subquery runs under the caller's own post policy)
create policy post_photos_select on public.post_photos for select to authenticated
  using (exists (select 1 from public.posts p where p.id = post_id));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('post-media', 'post-media', true, 819200, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

-- 20 posts a day with 4 photos each fits well inside this ceiling
create or replace function public.can_upload_post_photo()
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null
     and exists (select 1 from public.profiles p
                  where p.id = auth.uid() and p.suspended_at is null and p.deleted_at is null)
     and (select count(*) from storage.objects o
           where o.bucket_id = 'post-media' and o.name like auth.uid()::text || '/%'
             and o.created_at > now() - interval '1 day') < 100;
$$;
revoke all on function public.can_upload_post_photo() from public, anon;
grant execute on function public.can_upload_post_photo() to authenticated;

create policy post_media_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'post-media' and (storage.foldername(name))[1] = (select auth.uid())::text
              and public.can_upload_post_photo());
create policy post_media_select on storage.objects for select to authenticated
  using (bucket_id = 'post-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy post_media_delete on storage.objects for delete to authenticated
  using (bucket_id = 'post-media' and (storage.foldername(name))[1] = (select auth.uid())::text);

create or replace function public.post_photos_json(p_post uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('path', f.path, 'alt', f.alt, 'width', f.width, 'height', f.height)
                            order by f.position), '[]'::jsonb)
    from public.post_photos f where f.post_id = p_post;
$$;
revoke all on function public.post_photos_json(uuid) from public, anon, authenticated;

-- Replaces a post's photos. Every file must exist and sit in the author's own folder.
create or replace function public.save_post_photos(p_post uuid, p_author uuid, p_photos jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare list jsonb := coalesce(p_photos, '[]'::jsonb); f record;
begin
  if jsonb_typeof(list) <> 'array' or jsonb_array_length(list) > 4 then
    raise exception 'invalid_input' using errcode = 'P0001'; end if;
  delete from public.post_photos where post_id = p_post;
  for f in select x.value as v, x.ordinality as n from jsonb_array_elements(list) with ordinality x loop
    if coalesce(f.v ->> 'path', '') !~ ('^' || p_author::text || '/[0-9a-f-]{36}\.(jpg|png|webp)$') then
      raise exception 'forbidden' using errcode = '42501'; end if;
    if not exists (select 1 from storage.objects o where o.bucket_id = 'post-media' and o.name = f.v ->> 'path') then
      raise exception 'photo_missing' using errcode = 'P0001'; end if;
    insert into public.post_photos (post_id, path, alt, width, height, position)
    values (p_post, f.v ->> 'path', btrim(coalesce(f.v ->> 'alt', '')),
            (f.v ->> 'width')::int, (f.v ->> 'height')::int, f.n);
  end loop;
end;
$$;
revoke all on function public.save_post_photos(uuid, uuid, jsonb) from public, anon, authenticated;

-- Files to delete from storage: those of removed posts, and uploads no post has used for a day.
-- Covers takedowns, deleted groups, purged accounts and abandoned drafts in one place.
create or replace function public.unused_post_photos(p_limit int default 100)
returns setof text language sql stable security definer set search_path = '' as $$
  select o.name from storage.objects o
    left join public.post_photos f on f.path = o.name
    left join public.posts p on p.id = f.post_id
   where o.bucket_id = 'post-media'
     and (p.deleted_at is not null or (f.id is null and o.created_at < now() - interval '1 day'))
   order by o.created_at limit least(greatest(p_limit, 1), 500);
$$;
revoke all on function public.unused_post_photos(int) from public, anon, authenticated;
grant execute on function public.unused_post_photos(int) to service_role;

-- ------------------------------------------------------------------------ posts
-- the two-argument version would make named calls ambiguous
drop function public.create_post(text, uuid);
create function public.create_post(p_body text, p_group uuid default null, p_photos jsonb default '[]'::jsonb)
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
  perform public.save_post_photos(v, me, p_photos);
  return v;
end;
$$;
revoke all on function public.create_post(text, uuid, jsonb) from public, anon;
grant execute on function public.create_post(text, uuid, jsonb) to authenticated;

-- Author only. Returns the paths of photos that are no longer used so the server can delete the files.
create or replace function public.update_post(p_post uuid, p_body text, p_photos jsonb default '[]'::jsonb)
returns text[] language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user(); old_body text; old_photos jsonb; gone text[];
begin
  if char_length(btrim(coalesce(p_body, ''))) not between 1 and 3000 then
    raise exception 'invalid_input' using errcode = 'P0001'; end if;
  select body into old_body from public.posts
   where id = p_post and author_id = me and deleted_at is null for update;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  old_photos := public.post_photos_json(p_post);
  perform public.save_post_photos(p_post, me, p_photos);
  if old_body is distinct from btrim(p_body) or old_photos is distinct from public.post_photos_json(p_post) then
    update public.posts set body = btrim(p_body), edited_at = now() where id = p_post;
  end if;
  select coalesce(array_agg(o ->> 'path'), '{}') into gone from jsonb_array_elements(old_photos) o
   where not exists (select 1 from public.post_photos f where f.post_id = p_post and f.path = o ->> 'path');
  return gone;
end;
$$;
revoke all on function public.update_post(uuid, text, jsonb) from public, anon;
grant execute on function public.update_post(uuid, text, jsonb) to authenticated;

create or replace function public.get_feed(p_scope text default 'all', p_group uuid default null, p_before timestamptz default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := public.require_user();
begin
  return coalesce((select jsonb_agg(row_to_json(t)::jsonb order by t.created_at desc) from (
    select p.id, p.body, p.created_at, p.edited_at, p.author_id, public.person_json(p.author_id) as author,
           p.group_id, g.name as group_name, g.slug as group_slug, public.post_photos_json(p.id) as photos,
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
    select p.id, p.body, p.created_at, p.edited_at, p.author_id, public.person_json(p.author_id) as author,
           p.group_id, g.name as group_name, g.slug as group_slug, public.post_photos_json(p.id) as photos,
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

-- ----------------------------------------------------------------------- groups
create or replace function public.list_groups()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := public.require_user();
begin
  return coalesce((select jsonb_agg(row_to_json(t)::jsonb order by t.members desc, t.name) from (
    select g.id, g.slug, g.name, g.description,
           (select count(*) from public.group_members m where m.group_id = g.id) as members,
           exists (select 1 from public.group_members m where m.group_id = g.id and m.user_id = me) as joined,
           exists (select 1 from public.group_members m
                    where m.group_id = g.id and m.user_id = me and m.role = 'owner') as owned
      from public.groups g order by g.created_at desc limit 100) t), '[]'::jsonb);
end;
$$;

-- The address (slug) never changes, so shared links keep working.
create or replace function public.update_group(p_group uuid, p_name text, p_description text)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user();
begin
  if not exists (select 1 from public.group_members where group_id = p_group and user_id = me and role = 'owner') then
    raise exception 'forbidden' using errcode = '42501'; end if;
  update public.groups set name = btrim(p_name), description = coalesce(btrim(p_description), '') where id = p_group;
end;
$$;
revoke all on function public.update_group(uuid, text, text) from public, anon;
grant execute on function public.update_group(uuid, text, text) to authenticated;

-- Deletes the group with its posts; its events stay, without a group. Members get an in-app notice.
create or replace function public.delete_group(p_group uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user(); nm text; posts_n int; m record;
begin
  if not exists (select 1 from public.group_members where group_id = p_group and user_id = me and role = 'owner') then
    raise exception 'forbidden' using errcode = '42501'; end if;
  select name into nm from public.groups where id = p_group for update;
  select count(*) into posts_n from public.posts where group_id = p_group and deleted_at is null;
  for m in select user_id from public.group_members where group_id = p_group and user_id <> me loop
    perform public.notify_user_channels(m.user_id, 'network.group_deleted',
      jsonb_build_object('en', 'A group was deleted', 'fr', 'Un groupe a été supprimé'),
      jsonb_build_object('en', nm || ' was deleted by its owner.', 'fr', nm || ' a été supprimé par son propriétaire.'),
      '/network/groups', jsonb_build_object('group', p_group), array['in_app']);
  end loop;
  delete from public.groups where id = p_group;
  perform public.write_audit_log('group.deleted', 'group', p_group, jsonb_build_object('name', nm, 'posts', posts_n), null);
end;
$$;
revoke all on function public.delete_group(uuid) from public, anon;
grant execute on function public.delete_group(uuid) to authenticated;

-- ----------------------------------------------------------------------- events
create or replace function public.list_events(p_past boolean default false)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := public.require_user();
begin
  return coalesce((select jsonb_agg(row_to_json(t)::jsonb order by t.starts_at) from (
    select e.id, e.title, e.description, e.mode, e.location, e.url, e.starts_at, e.ends_at, e.capacity, e.host_id,
           e.edited_at, public.person_json(e.host_id) as host, g.name as group_name,
           (select count(*) from public.event_rsvps r where r.event_id = e.id and r.status = 'going') as going,
           (select r.status from public.event_rsvps r where r.event_id = e.id and r.user_id = me) as my_status
      from public.events e left join public.groups g on g.id = e.group_id
     where e.cancelled_at is null and not public.is_blocked_between(me, e.host_id)
       and case when p_past then e.starts_at < now()
                else coalesce(e.ends_at, e.starts_at + interval '3 hours') >= now() end
     order by e.starts_at limit 50) t), '[]'::jsonb);
end;
$$;

create or replace function public.update_event(
  p_event uuid, p_title text, p_description text, p_mode text, p_location text, p_url text,
  p_starts timestamptz, p_ends timestamptz, p_capacity int)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user(); e public.events; n public.events;
begin
  select * into e from public.events where id = p_event and host_id = me and cancelled_at is null for update;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  if coalesce(e.ends_at, e.starts_at + interval '3 hours') < now() then
    raise exception 'event_ended' using errcode = 'P0001'; end if;
  -- a running event keeps its start; any new start must be in the future
  if p_starts is null or (p_starts <= now() and date_trunc('minute', p_starts) <> date_trunc('minute', e.starts_at)) then
    raise exception 'invalid_date' using errcode = 'P0001'; end if;
  if p_ends is not null and (p_ends <= p_starts or p_ends <= now()) then
    raise exception 'invalid_date' using errcode = 'P0001'; end if;
  if p_capacity is not null and p_capacity < (
      select count(*) from public.event_rsvps where event_id = p_event and status = 'going') then
    raise exception 'capacity_below_going' using errcode = 'P0001'; end if;
  n := e;
  n.title := btrim(p_title);
  n.description := coalesce(btrim(p_description), '');
  n.mode := p_mode;
  n.location := case when p_mode = 'offline' then nullif(btrim(p_location), '') end;
  n.url := case when p_mode = 'online' then nullif(btrim(p_url), '') end;
  n.starts_at := case when date_trunc('minute', p_starts) = date_trunc('minute', e.starts_at) then e.starts_at else p_starts end;
  n.ends_at := p_ends;
  n.capacity := p_capacity;
  if n is not distinct from e then return; end if;
  update public.events set title = n.title, description = n.description, mode = n.mode, location = n.location,
         url = n.url, starts_at = n.starts_at, ends_at = n.ends_at, capacity = n.capacity, edited_at = now()
   where id = p_event;
end;
$$;
revoke all on function public.update_event(uuid, text, text, text, text, text, timestamptz, timestamptz, int) from public, anon;
grant execute on function public.update_event(uuid, text, text, text, text, text, timestamptz, timestamptz, int) to authenticated;

-- Everyone who answered hears about a new time or place, or a cancellation (by the host or a moderator).
-- Wording or capacity changes stay silent. More than 5 such changes a day are refused to stop spam.
create or replace function public.event_change_notice()
returns trigger language plpgsql security definer set search_path = '' as $$
declare r record; k text; title jsonb; body jsonb; at_time text;
begin
  if coalesce(old.ends_at, old.starts_at + interval '3 hours') < now() then return null; end if;
  at_time := to_char(new.starts_at at time zone 'Africa/Douala', 'DD/MM/YYYY HH24:MI');
  if old.cancelled_at is null and new.cancelled_at is not null then
    k := 'network.event_cancelled';
    title := jsonb_build_object('en', 'Event cancelled', 'fr', 'Événement annulé');
    body := jsonb_build_object('en', new.title || ' (' || at_time || ') will not take place.',
                               'fr', new.title || ' (' || at_time || ') n''aura pas lieu.');
  elsif new.cancelled_at is null and (old.starts_at, old.mode, old.location, old.url)
        is distinct from (new.starts_at, new.mode, new.location, new.url) then
    k := 'network.event_updated';
    title := jsonb_build_object('en', 'Event details changed', 'fr', 'Événement modifié');
    body := jsonb_build_object(
      'en', new.title || ': ' || at_time || ' (Cameroon time), ' || coalesce(new.location, 'online') || '.',
      'fr', new.title || ' : ' || at_time || ' (heure du Cameroun), ' || coalesce(new.location, 'en ligne') || '.');
  else
    return null;
  end if;
  for r in select user_id from public.event_rsvps where event_id = new.id and user_id <> new.host_id loop
    if k = 'network.event_updated' and (
        select count(*) from public.notifications x
         where x.user_id = r.user_id and x.kind = k and x.data ->> 'event' = new.id::text
           and x.created_at > now() - interval '1 day') >= 5 then
      raise exception 'rate_limited' using errcode = 'P0001'; end if;
    perform public.notify_user(r.user_id, k, title, body, '/network/events', jsonb_build_object('event', new.id));
  end loop;
  return null;
end;
$$;
revoke all on function public.event_change_notice() from public, anon, authenticated;
create trigger events_change_notice after update on public.events
  for each row execute function public.event_change_notice();

-- ------------------------------------------------------------------ data export
-- What a member wrote in the network was missing from the personal data download.
alter function public.export_my_data() rename to export_my_data_core;
revoke all on function public.export_my_data_core() from public, anon, authenticated;
create function public.export_my_data()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); r jsonb;
begin
  r := public.export_my_data_core();
  return r || jsonb_build_object(
    'posts', (select coalesce(jsonb_agg(to_jsonb(x) || jsonb_build_object('photos', public.post_photos_json(x.id))), '[]')
                from public.posts x where x.author_id = me),
    'post_comments', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.post_comments x where x.author_id = me),
    'events_hosted', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.events x where x.host_id = me));
end;
$$;
revoke all on function public.export_my_data() from public, anon;
grant execute on function public.export_my_data() to authenticated;
