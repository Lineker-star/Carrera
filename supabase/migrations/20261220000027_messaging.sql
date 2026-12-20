-- 0027: messaging (Phase 9b): application threads and direct conversations with Realtime,
-- read receipts, blocking and reporting. Messages are written only through send_message.

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('direct','application')),
  application_id uuid unique references public.applications on delete cascade,
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now(),
  last_message_at timestamptz,
  check ((kind = 'application') = (application_id is not null))
);
alter table public.conversations enable row level security;

create table public.conversation_members (
  conversation_id uuid not null references public.conversations on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  last_read_at timestamptz not null default now(),
  muted boolean not null default false,
  joined_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);
alter table public.conversation_members enable row level security;
create index conversation_members_user_idx on public.conversation_members (user_id);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations on delete cascade,
  sender_id uuid not null references auth.users on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 4000),
  created_at timestamptz not null default now()
);
alter table public.messages enable row level security;
create index messages_conversation_idx on public.messages (conversation_id, created_at desc);
create index messages_sender_idx on public.messages (sender_id, created_at desc);

create table public.user_blocks (
  blocker_id uuid not null references auth.users on delete cascade,
  blocked_id uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
alter table public.user_blocks enable row level security;

-- ------------------------------------------------------------------ helpers
create or replace function public.is_blocked_between(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_blocks
                  where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a));
$$;
revoke all on function public.is_blocked_between(uuid, uuid) from public, anon, authenticated;

-- true when the signed-in user may read and write the conversation
create or replace function public.can_access_conversation(p_conv uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and (
    exists (select 1 from public.conversation_members where conversation_id = p_conv and user_id = auth.uid())
    or exists (select 1 from public.conversations c
                where c.id = p_conv and c.kind = 'application' and public.can_manage_application(c.application_id))
  );
$$;
revoke all on function public.can_access_conversation(uuid) from public, anon;
grant execute on function public.can_access_conversation(uuid) to authenticated;

-- direct messages need a working relationship: an application to the other party's organisation or a talent invite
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
  );
$$;
revoke all on function public.can_message(uuid, uuid) from public, anon;
grant execute on function public.can_message(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------- RLS
revoke all on public.conversations, public.conversation_members, public.messages, public.user_blocks from anon, authenticated;
grant select on public.conversations, public.messages to authenticated;
grant select on public.conversation_members to authenticated;
grant update (last_read_at, muted) on public.conversation_members to authenticated;
grant select, delete on public.user_blocks to authenticated;

create policy conversations_select on public.conversations for select to authenticated
  using (public.can_access_conversation(id));
create policy conversation_members_select on public.conversation_members for select to authenticated
  using (public.can_access_conversation(conversation_id));
create policy conversation_members_update on public.conversation_members for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy messages_select on public.messages for select to authenticated
  using (public.can_access_conversation(conversation_id));
create policy user_blocks_select on public.user_blocks for select to authenticated
  using (blocker_id = (select auth.uid()));
create policy user_blocks_delete on public.user_blocks for delete to authenticated
  using (blocker_id = (select auth.uid()));

-- --------------------------------------------------------------- start threads
create or replace function public.start_application_thread(p_app uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare ap public.applications; me uuid := auth.uid(); v uuid;
begin
  if me is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  select * into ap from public.applications where id = p_app;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  if not (ap.applicant_id = me or public.can_manage_application(p_app)) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select id into v from public.conversations where application_id = p_app;
  if v is null then
    insert into public.conversations (kind, application_id, created_by) values ('application', p_app, me)
    on conflict (application_id) do nothing returning id into v;
    if v is null then select id into v from public.conversations where application_id = p_app; end if;
    insert into public.conversation_members (conversation_id, user_id) values (v, ap.applicant_id)
    on conflict do nothing;
  end if;
  insert into public.conversation_members (conversation_id, user_id) values (v, me) on conflict do nothing;
  return v;
end;
$$;
revoke all on function public.start_application_thread(uuid) from public, anon;
grant execute on function public.start_application_thread(uuid) to authenticated;

create or replace function public.start_direct(p_user uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); v uuid;
begin
  if me is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  if public.is_blocked_between(me, p_user) then raise exception 'blocked' using errcode = 'P0001'; end if;
  if not public.can_message(me, p_user) then raise exception 'forbidden' using errcode = '42501'; end if;
  select c.id into v from public.conversations c
   where c.kind = 'direct'
     and exists (select 1 from public.conversation_members m where m.conversation_id = c.id and m.user_id = me)
     and exists (select 1 from public.conversation_members m where m.conversation_id = c.id and m.user_id = p_user)
   limit 1;
  if v is null then
    insert into public.conversations (kind, created_by) values ('direct', me) returning id into v;
    insert into public.conversation_members (conversation_id, user_id) values (v, me), (v, p_user);
  end if;
  return v;
end;
$$;
revoke all on function public.start_direct(uuid) from public, anon;
grant execute on function public.start_direct(uuid) to authenticated;

-- ------------------------------------------------------------------ messaging
create or replace function public.send_message(p_conv uuid, p_body text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); c public.conversations; v uuid; body text := btrim(coalesce(p_body, ''));
        recent int; r record; sender_name text; ap public.applications; j public.jobs;
begin
  if me is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  if char_length(body) < 1 or char_length(body) > 4000 then raise exception 'invalid_input' using errcode = 'P0001'; end if;
  select * into c from public.conversations where id = p_conv;
  if not found or not public.can_access_conversation(p_conv) then raise exception 'forbidden' using errcode = '42501'; end if;
  select count(*) into recent from public.messages where sender_id = me and created_at > now() - interval '1 minute';
  if recent >= 60 then raise exception 'rate_limited' using errcode = 'P0001'; end if;

  -- staff who manage an application thread become participants when they first write
  insert into public.conversation_members (conversation_id, user_id) values (p_conv, me) on conflict do nothing;
  if exists (select 1 from public.conversation_members m
              where m.conversation_id = p_conv and m.user_id <> me and public.is_blocked_between(me, m.user_id)) then
    raise exception 'blocked' using errcode = 'P0001';
  end if;

  insert into public.messages (conversation_id, sender_id, body) values (p_conv, me, body) returning id into v;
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
revoke all on function public.send_message(uuid, text) from public, anon;
grant execute on function public.send_message(uuid, text) to authenticated;

create or replace function public.mark_conversation_read(p_conv uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  if not public.can_access_conversation(p_conv) then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.conversation_members set last_read_at = now() where conversation_id = p_conv and user_id = auth.uid();
  update public.notifications set read_at = now()
   where user_id = auth.uid() and kind = 'message.new' and read_at is null and data ->> 'conversation_id' = p_conv::text;
end;
$$;
revoke all on function public.mark_conversation_read(uuid) from public, anon;
grant execute on function public.mark_conversation_read(uuid) to authenticated;

create or replace function public.block_user(p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  if p_user = auth.uid() or not exists (select 1 from public.profiles where id = p_user) then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  insert into public.user_blocks (blocker_id, blocked_id) values (auth.uid(), p_user) on conflict do nothing;
end;
$$;
revoke all on function public.block_user(uuid) from public, anon;
grant execute on function public.block_user(uuid) to authenticated;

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
    -- the message text is copied into the report so moderators see what was reported
    insert into public.reports (reporter_id, target_type, target_id, reason, details)
    values (me, 'message', p_message, p_reason,
            left(coalesce(nullif(btrim(p_details), '') || E'\n---\n', '') || left(m.body, 1200), 2000));
  exception when unique_violation then
    raise exception 'already_reported' using errcode = 'P0001';
  end;
end;
$$;
revoke all on function public.report_message(uuid, text, text) from public, anon;
grant execute on function public.report_message(uuid, text, text) to authenticated;

-- --------------------------------------------------------------------- reads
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
         (select left(m.body, 90) from public.messages m where m.conversation_id = c.id order by m.created_at desc limit 1),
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
revoke all on function public.my_conversations() from public, anon;
grant execute on function public.my_conversations() to authenticated;

create or replace function public.conversation_info(p_conv uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare c public.conversations; other uuid; r jsonb; me uuid := auth.uid();
begin
  if me is null or not public.can_access_conversation(p_conv) then return null; end if;
  select * into c from public.conversations where id = p_conv;
  if c.kind = 'direct' then
    select user_id into other from public.conversation_members where conversation_id = p_conv and user_id <> me limit 1;
  else
    select case when ap.applicant_id = me then null else ap.applicant_id end into other
      from public.applications ap where ap.id = c.application_id;
  end if;
  select jsonb_build_object(
    'id', c.id, 'kind', c.kind, 'application_id', c.application_id,
    'job_title', (select j.title from public.applications ap join public.jobs j on j.id = ap.job_id where ap.id = c.application_id),
    'org_name', (select o.name from public.applications ap join public.jobs j on j.id = ap.job_id
                   join public.organizations o on o.id = j.org_id where ap.id = c.application_id),
    'applicant_id', (select ap.applicant_id from public.applications ap where ap.id = c.application_id),
    'applicant_name', (select coalesce(nullif(btrim(p.full_name), ''), p.handle::text) from public.applications ap
                         join public.profiles p on p.id = ap.applicant_id where ap.id = c.application_id),
    'other_id', other,
    'other_name', (select coalesce(nullif(btrim(p.full_name), ''), p.handle::text) from public.profiles p where p.id = other),
    'i_blocked', exists (select 1 from public.user_blocks b where b.blocker_id = me and b.blocked_id = other),
    'blocked_me', exists (select 1 from public.user_blocks b where b.blocker_id = other and b.blocked_id = me),
    'others_read_at', (select max(m.last_read_at) from public.conversation_members m where m.conversation_id = p_conv and m.user_id <> me)
  ) into r;
  return r;
end;
$$;
revoke all on function public.conversation_info(uuid) from public, anon;
grant execute on function public.conversation_info(uuid) to authenticated;

create or replace function public.unread_message_count()
returns int language sql stable security definer set search_path = '' as $$
  select coalesce(sum(unread), 0)::int from public.my_conversations();
$$;
revoke all on function public.unread_message_count() from public, anon;
grant execute on function public.unread_message_count() to authenticated;

alter publication supabase_realtime add table public.messages;
