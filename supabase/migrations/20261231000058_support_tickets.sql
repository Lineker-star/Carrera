-- 0058: help centre inbox. Visitors and members write to the team; staff answer from the admin console.
create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users on delete set null,
  sender_key text not null check (char_length(sender_key) between 16 and 128),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  email extensions.citext not null check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email::text) <= 254),
  topic text not null check (topic in ('account','jobs','courses','payments','employer','safety','privacy','other')),
  message text not null check (char_length(btrim(message)) between 10 and 3000),
  locale text not null default 'fr' check (locale in ('fr','en')),
  status text not null default 'open' check (status in ('open','answered','closed')),
  reply text check (char_length(reply) <= 5000),
  replied_by uuid references auth.users on delete set null,
  replied_at timestamptz,
  created_at timestamptz not null default now()
);
create index support_tickets_open_idx on public.support_tickets (status, created_at);
create index support_tickets_user_idx on public.support_tickets (user_id, created_at desc);
create index support_tickets_sender_idx on public.support_tickets (sender_key, created_at desc);
alter table public.support_tickets enable row level security;
revoke all on public.support_tickets from anon, authenticated;
-- sender_key (a salted hash used only for rate limiting) is never readable by clients
grant select (id, user_id, name, email, topic, message, locale, status, reply, replied_at, created_at)
  on public.support_tickets to authenticated;

create or replace function public.can_support()
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_staff() or public.is_platform('support');
$$;
revoke all on function public.can_support() from public, anon;
grant execute on function public.can_support() to authenticated;

create policy support_tickets_own on public.support_tickets for select to authenticated
  using (user_id = (select auth.uid()));
create policy support_tickets_staff on public.support_tickets for select to authenticated
  using (public.can_support());

-- Called by the server only (service role), so the sender key and user id cannot be forged by a client.
create or replace function public.create_support_ticket(
  p_user uuid, p_key text, p_name text, p_email text, p_topic text, p_message text, p_locale text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform pg_advisory_xact_lock(hashtext('support:' || p_key));
  if (select count(*) from public.support_tickets
       where created_at > now() - interval '1 day' and (sender_key = p_key or email = p_email::extensions.citext)) >= 5 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  insert into public.support_tickets (user_id, sender_key, name, email, topic, message, locale)
  values (p_user, p_key, btrim(p_name), lower(btrim(p_email)), p_topic, btrim(p_message), p_locale) returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.create_support_ticket(uuid, text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.create_support_ticket(uuid, text, text, text, text, text, text) to service_role;

create or replace function public.answer_support_ticket(p_id uuid, p_reply text)
returns void language plpgsql security definer set search_path = '' as $$
declare t public.support_tickets; v_reply text := btrim(coalesce(p_reply, ''));
begin
  if not public.can_support() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into t from public.support_tickets where id = p_id for update;
  if not found or t.status <> 'open' then raise exception 'request_not_pending' using errcode = 'P0001'; end if;
  -- an empty reply closes the request without answering (spam, duplicates)
  update public.support_tickets set status = case when v_reply = '' then 'closed' else 'answered' end,
         reply = nullif(v_reply, ''), replied_by = auth.uid(), replied_at = now() where id = p_id;
  -- the reply itself is emailed by the server; members also see it in the app
  if t.user_id is not null and v_reply <> '' then
    perform public.notify_user_channels(t.user_id, 'support.answered',
      jsonb_build_object('en', 'We answered your request', 'fr', 'Nous avons répondu à votre demande'),
      jsonb_build_object('en', left(v_reply, 300), 'fr', left(v_reply, 300)), '/help', '{}'::jsonb, array['in_app','push']);
  end if;
  perform public.write_audit_log('support.' || case when v_reply = '' then 'closed' else 'answered' end, 'support_ticket', p_id, null, null);
end;
$$;
revoke all on function public.answer_support_ticket(uuid, text) from public, anon;
grant execute on function public.answer_support_ticket(uuid, text) to authenticated;
