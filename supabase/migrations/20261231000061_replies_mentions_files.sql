-- 0061: replies to comments, @mentions, notices for comments, and files in messages.

-- ------------------------------------------------------------------- mentions
-- Handles written as @name in a text (not e-mail addresses), lower case, at most 10.
create or replace function public.mentioned_handles(p_text text)
returns text[] language sql immutable set search_path = '' as $$
  select coalesce(array_agg(h), '{}') from (
    select distinct lower(m[1]) as h
      from regexp_matches(coalesce(p_text, ''), '(?:^|[^A-Za-z0-9_@./-])@([A-Za-z0-9][A-Za-z0-9_-]{2,29})(?![A-Za-z0-9_@-])', 'g') m
     limit 10) t;
$$;
revoke all on function public.mentioned_handles(text) from public, anon, authenticated;

-- Which of these handles open a public profile for the caller; only those become links.
create or replace function public.linkable_handles(p_handles text[])
returns text[] language plpgsql stable security definer set search_path = '' as $$
declare me uuid := public.require_user();
begin
  return coalesce((select array_agg(lower(p.handle::text)) from public.profiles p
    where p.handle::text = any (select lower(x) from unnest(p_handles[1:200]) x)
      and p.deleted_at is null and p.suspended_at is null
      and coalesce(p.visibility ->> 'profile', 'private') = 'public'
      and not public.is_blocked_between(me, p.id)), '{}');
end;
$$;
revoke all on function public.linkable_handles(text[]) from public, anon;
grant execute on function public.linkable_handles(text[]) to authenticated;

-- One network notice about a post. Skipped for the actor, blocked or closed accounts, and while an
-- earlier notice of the same kind about the same post is still unread (p_once: ever sent).
create or replace function public.notify_about_post(
  p_to uuid, p_actor uuid, p_post uuid, p_kind text, p_title jsonb, p_text text, p_link text, p_once boolean default false)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_to is null or p_to = p_actor or public.is_blocked_between(p_to, p_actor)
     or not exists (select 1 from public.profiles where id = p_to and deleted_at is null and suspended_at is null)
     or exists (select 1 from public.notifications n
                 where n.user_id = p_to and n.kind = p_kind and n.data ->> 'post' = p_post::text
                   and (p_once or n.read_at is null)) then
    return;
  end if;
  perform public.notify_user(p_to, p_kind, p_title, jsonb_build_object('en', left(p_text, 140), 'fr', left(p_text, 140)),
                             p_link, jsonb_build_object('post', p_post, 'from', p_actor));
end;
$$;
revoke all on function public.notify_about_post(uuid, uuid, uuid, text, jsonb, text, text, boolean) from public, anon, authenticated;

-- People a member may mention: public profiles and their own connections. At most 5 are notified per text.
create or replace function public.mention_targets(p_actor uuid, p_text text, p_before text default null)
returns setof uuid language sql stable security definer set search_path = '' as $$
  select p.id from public.profiles p
   where p.handle::text = any (public.mentioned_handles(p_text))
     and not (p.handle::text = any (public.mentioned_handles(p_before)))
     and p.id <> p_actor
     and (coalesce(p.visibility ->> 'profile', 'private') = 'public'
          or exists (select 1 from public.connections c where c.status = 'accepted'
                      and ((c.requester_id = p_actor and c.addressee_id = p.id)
                        or (c.requester_id = p.id and c.addressee_id = p_actor))))
   order by p.id limit 5;
$$;
revoke all on function public.mention_targets(uuid, text, text) from public, anon, authenticated;

create or replace function public.display_name(p_user uuid)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce((select coalesce(nullif(btrim(full_name), ''), handle::text) from public.profiles where id = p_user), 'Carreraa');
$$;
revoke all on function public.display_name(uuid) from public, anon, authenticated;

create or replace function public.post_mention_notice()
returns trigger language plpgsql security definer set search_path = '' as $$
declare u uuid; nm text;
begin
  if new.deleted_at is not null or position('@' in new.body) = 0 then return null; end if;
  nm := public.display_name(new.author_id);
  for u in select public.mention_targets(new.author_id, new.body, case when tg_op = 'UPDATE' then old.body end) loop
    perform public.notify_about_post(u, new.author_id, new.id, 'network.mention',
      jsonb_build_object('en', nm || ' mentioned you in a post', 'fr', nm || ' vous a mentionné dans une publication'),
      new.body, '/network/posts/' || new.id, true);
  end loop;
  return null;
end;
$$;
revoke all on function public.post_mention_notice() from public, anon, authenticated;
create trigger posts_mention_notice after insert or update of body on public.posts
  for each row execute function public.post_mention_notice();

-- -------------------------------------------------------------------- replies
alter table public.post_comments add column parent_id uuid references public.post_comments on delete cascade;
create index post_comments_parent_idx on public.post_comments (parent_id) where parent_id is not null;

-- replaced by a version with a parent; two versions would make named calls ambiguous
drop function public.add_comment(uuid, text);
create function public.add_comment(p_post uuid, p_body text, p_parent uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user(); v uuid; owner uuid; par public.post_comments; txt text := btrim(coalesce(p_body, ''));
        nm text; link text; u uuid; told uuid[] := '{}';
begin
  if char_length(txt) not between 1 and 1500 then raise exception 'invalid_input' using errcode = 'P0001'; end if;
  select author_id into owner from public.posts where id = p_post and deleted_at is null;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  if public.is_blocked_between(me, owner) then raise exception 'blocked' using errcode = 'P0001'; end if;
  if p_parent is not null then
    select * into par from public.post_comments where id = p_parent and post_id = p_post and deleted_at is null;
    if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
    if public.is_blocked_between(me, par.author_id) then raise exception 'blocked' using errcode = 'P0001'; end if;
  end if;
  if (select count(*) from public.post_comments where author_id = me and created_at > now() - interval '1 hour') >= 60 then
    raise exception 'rate_limited' using errcode = 'P0001'; end if;
  -- one level deep: answering a reply joins the same thread
  insert into public.post_comments (post_id, author_id, body, parent_id)
  values (p_post, me, txt, coalesce(par.parent_id, par.id)) returning id into v;

  -- each person hears once per comment, with the most personal reason first
  nm := public.display_name(me);
  link := '/network/posts/' || p_post || '#c-' || v;
  if par.id is not null then
    perform public.notify_about_post(par.author_id, me, p_post, 'network.reply',
      jsonb_build_object('en', nm || ' replied to your comment', 'fr', nm || ' a répondu à votre commentaire'), txt, link);
    told := told || par.author_id;
  end if;
  for u in select public.mention_targets(me, txt) loop
    if not (u = any (told)) then
      perform public.notify_about_post(u, me, p_post, 'network.comment_mention',
        jsonb_build_object('en', nm || ' mentioned you in a comment', 'fr', nm || ' vous a mentionné dans un commentaire'), txt, link);
      told := told || u;
    end if;
  end loop;
  if not (owner = any (told)) then
    perform public.notify_about_post(owner, me, p_post, 'network.comment',
      jsonb_build_object('en', nm || ' commented on your post', 'fr', nm || ' a commenté votre publication'), txt, link);
  end if;
  return v;
end;
$$;
revoke all on function public.add_comment(uuid, text, uuid) from public, anon;
grant execute on function public.add_comment(uuid, text, uuid) to authenticated;

-- A removed (or blocked) comment that still has visible replies comes back as an empty shell: no text, no author.
create or replace function public.get_post(p_post uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := public.require_user(); res jsonb;
begin
  select row_to_json(t)::jsonb into res from (
    select p.id, p.body, p.created_at, p.edited_at, p.author_id, public.person_json(p.author_id) as author,
           p.group_id, g.name as group_name, g.slug as group_slug, public.post_photos_json(p.id) as photos,
           (select count(*) from public.post_likes l where l.post_id = p.id) as likes,
           exists (select 1 from public.post_likes l where l.post_id = p.id and l.user_id = me) as liked,
           coalesce((
             with c as (
               select x.*, x.deleted_at is null and not public.is_blocked_between(me, x.author_id) as visible
                 from public.post_comments x where x.post_id = p.id)
             select jsonb_agg(case when c.visible
                      then jsonb_build_object('id', c.id, 'parent_id', c.parent_id, 'body', c.body, 'created_at', c.created_at,
                                              'author_id', c.author_id, 'author', public.person_json(c.author_id))
                      else jsonb_build_object('id', c.id, 'parent_id', null, 'created_at', c.created_at, 'removed', true) end
                    order by c.created_at)
               from c
              where c.visible or exists (select 1 from c r where r.parent_id = c.id and r.visible)), '[]'::jsonb) as comment_list
      from public.posts p left join public.groups g on g.id = p.group_id
     where p.id = p_post and p.deleted_at is null and not public.is_blocked_between(me, p.author_id)) t;
  return res;
end;
$$;

-- ----------------------------------------------------------- files in messages
alter table public.messages
  add column file_path text unique,
  add column file_name text check (char_length(file_name) between 1 and 120),
  add column file_mime text,
  add column file_size int,
  drop constraint messages_body_check,
  add constraint messages_body_check check (
    char_length(body) <= 4000 and (char_length(btrim(body)) >= 1 or file_path is not null)),
  add constraint messages_file_complete check (
    (file_path is null) = (file_name is null) and (file_path is null) = (file_mime is null) and (file_path is null) = (file_size is null));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('message-files', 'message-files', false, 10485760,
  array['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

-- files live at <conversation>/<sender>/<random name>
create or replace function public.can_upload_message_file(p_name text)
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null
     and split_part(p_name, '/', 2) = auth.uid()::text
     and coalesce(public.can_access_conversation(public.storage_org_id(p_name)), false)
     and exists (select 1 from public.profiles p
                  where p.id = auth.uid() and p.suspended_at is null and p.deleted_at is null)
     and (select count(*) from storage.objects o
           where o.bucket_id = 'message-files' and split_part(o.name, '/', 2) = auth.uid()::text
             and o.created_at > now() - interval '1 day') < 100;
$$;
revoke all on function public.can_upload_message_file(text) from public, anon;
grant execute on function public.can_upload_message_file(text) to authenticated;

create policy message_files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'message-files' and public.can_upload_message_file(name));
create policy message_files_select on storage.objects for select to authenticated
  using (bucket_id = 'message-files' and public.can_access_conversation(public.storage_org_id(name)));
-- no update or delete policy: a file cannot be swapped after it was checked and sent

drop function public.send_message(uuid, text);
create function public.send_message(p_conv uuid, p_body text, p_file_path text default null, p_file_name text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); c public.conversations; v uuid; body text := btrim(coalesce(p_body, ''));
        recent int; r record; sender_name text; ap public.applications; j public.jobs; f jsonb;
begin
  if me is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  if char_length(body) > 4000 or (char_length(body) < 1 and p_file_path is null) then
    raise exception 'invalid_input' using errcode = 'P0001'; end if;
  select * into c from public.conversations where id = p_conv;
  if not found or not public.can_access_conversation(p_conv) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_file_path is not null then
    if p_file_path !~ ('^' || p_conv::text || '/' || me::text || '/[0-9a-f-]{36}\.(pdf|docx|jpg|png|webp)$') then
      raise exception 'forbidden' using errcode = '42501'; end if;
    -- size and type come from storage, not from the sender
    select o.metadata into f from storage.objects o where o.bucket_id = 'message-files' and o.name = p_file_path;
    if not found then raise exception 'file_missing' using errcode = 'P0001'; end if;
  end if;
  select count(*) into recent from public.messages where sender_id = me and created_at > now() - interval '1 minute';
  if recent >= 60 then raise exception 'rate_limited' using errcode = 'P0001'; end if;

  -- staff who manage an application thread become participants when they first write
  insert into public.conversation_members (conversation_id, user_id) values (p_conv, me) on conflict do nothing;
  if exists (select 1 from public.conversation_members m
              where m.conversation_id = p_conv and m.user_id <> me and public.is_blocked_between(me, m.user_id)) then
    raise exception 'blocked' using errcode = 'P0001';
  end if;

  insert into public.messages (conversation_id, sender_id, body, file_path, file_name, file_mime, file_size)
  values (p_conv, me, body, p_file_path,
          case when p_file_path is not null then left(coalesce(nullif(btrim(p_file_name), ''), 'file'), 120) end,
          case when p_file_path is not null then coalesce(f ->> 'mimetype', 'application/octet-stream') end,
          case when p_file_path is not null then coalesce((f ->> 'size')::int, 0) end)
  returning id into v;
  update public.conversations set last_message_at = now() where id = p_conv;
  update public.conversation_members set last_read_at = now() where conversation_id = p_conv and user_id = me;

  select coalesce(nullif(btrim(full_name), ''), nullif(handle::text, ''), 'Carrera') into sender_name from public.profiles where id = me;
  for r in
    select user_id from public.conversation_members
     where conversation_id = p_conv and user_id <> me and not muted
  loop
    if not exists (select 1 from public.notifications n
                    where n.user_id = r.user_id and n.kind = 'message.new' and n.read_at is null
                      and n.data ->> 'conversation_id' = p_conv::text) then
      perform public.notify_user(r.user_id, 'message.new',
        jsonb_build_object('en', 'New message from ' || sender_name, 'fr', 'Nouveau message de ' || sender_name),
        jsonb_build_object('en', 'Open the conversation to read and reply.', 'fr', 'Ouvrez la conversation pour lire et répondre.'),
        '/messages/' || p_conv::text, jsonb_build_object('conversation_id', p_conv));
    end if;
  end loop;
  -- first message from the applicant: tell the people who manage the job
  if c.kind = 'application' then
    select * into ap from public.applications where id = c.application_id;
    if ap.applicant_id = me and not exists (select 1 from public.conversation_members where conversation_id = p_conv and user_id <> me) then
      select * into j from public.jobs where id = ap.job_id;
      for r in select m.user_id from public.organization_members m
                where m.org_id = j.org_id and m.accepted_at is not null and m.role in ('owner','admin','recruiter') loop
        perform public.notify_user(r.user_id, 'message.new',
          jsonb_build_object('en', 'New message from ' || sender_name, 'fr', 'Nouveau message de ' || sender_name),
          jsonb_build_object('en', j.title, 'fr', j.title),
          '/messages/' || p_conv::text, jsonb_build_object('conversation_id', p_conv));
      end loop;
    end if;
  end if;
  return v;
end;
$$;
revoke all on function public.send_message(uuid, text, text, text) from public, anon;
grant execute on function public.send_message(uuid, text, text, text) to authenticated;

create or replace function public.my_conversations()
returns table (id uuid, kind text, title text, counterpart text, last_message_at timestamptz,
               last_preview text, unread int, application_id uuid)
language sql stable security definer set search_path = '' as $$
  select c.id, c.kind,
         case when c.kind = 'application' then j.title else null end,
         case
           when c.kind = 'application' and ap.applicant_id = auth.uid() then o.name
           when c.kind = 'application' then coalesce(nullif(btrim(ap_p.full_name), ''), ap_p.handle::text, '—')
           else (select coalesce(nullif(btrim(p.full_name), ''), p.handle::text, '—')
                   from public.conversation_members m2 join public.profiles p on p.id = m2.user_id
                  where m2.conversation_id = c.id and m2.user_id <> auth.uid() limit 1)
         end,
         c.last_message_at,
         (select left(coalesce(nullif(m.body, ''), m.file_name), 90) from public.messages m
           where m.conversation_id = c.id order by m.created_at desc limit 1),
         (select count(*)::int from public.messages m
           where m.conversation_id = c.id and m.sender_id <> auth.uid()
             and m.created_at > coalesce((select cm.last_read_at from public.conversation_members cm
                                           where cm.conversation_id = c.id and cm.user_id = auth.uid()), 'epoch')),
         c.application_id
    from public.conversations c
    left join public.applications ap on ap.id = c.application_id
    left join public.jobs j on j.id = ap.job_id
    left join public.organizations o on o.id = j.org_id
    left join public.profiles ap_p on ap_p.id = ap.applicant_id
   where public.can_access_conversation(c.id) and c.last_message_at is not null
   order by c.last_message_at desc
   limit 100;
$$;

create or replace function public.report_message(p_message uuid, p_reason text, p_details text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); m public.messages; recent int;
begin
  if me is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  select * into m from public.messages where id = p_message;
  if not found or not public.can_access_conversation(m.conversation_id) or m.sender_id = me then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  select count(*) into recent from public.reports where reporter_id = me and created_at > now() - interval '1 day';
  if recent >= 10 then raise exception 'report_limit' using errcode = 'P0001'; end if;
  begin
    -- the message text and file name are copied into the report so moderators see what was reported
    insert into public.reports (reporter_id, target_type, target_id, reason, details)
    values (me, 'message', p_message, p_reason,
            left(coalesce(nullif(btrim(p_details), '') || E'\n---\n', '') || left(m.body, 1200)
                 || coalesce(E'\n[' || m.file_name || ']', ''), 2000));
  exception when unique_violation then
    raise exception 'already_reported' using errcode = 'P0001';
  end;
end;
$$;

-- files of deleted conversations or accounts, and uploads that were never sent
create or replace function public.unused_message_files(p_limit int default 100)
returns setof text language sql stable security definer set search_path = '' as $$
  select o.name from storage.objects o
   where o.bucket_id = 'message-files' and o.created_at < now() - interval '1 day'
     and not exists (select 1 from public.messages m where m.file_path = o.name)
   order by o.created_at limit least(greatest(p_limit, 1), 500);
$$;
revoke all on function public.unused_message_files(int) from public, anon, authenticated;
grant execute on function public.unused_message_files(int) to service_role;
