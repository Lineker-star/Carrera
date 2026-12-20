-- 0024: notification categories, per-channel preferences and delivery state (Phase 9).
-- notify_user keeps its signature; every notification now records which channels the user
-- wants so the delivery worker (email, web push) never has to guess.

create table public.notification_preferences (
  user_id uuid not null references auth.users on delete cascade,
  category text not null check (category in ('applications','interviews','alerts','jobs','payments','messages','account')),
  in_app boolean not null default true,
  email boolean not null default true,
  push boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (user_id, category)
);
alter table public.notification_preferences enable row level security;
create trigger notification_preferences_touch before update on public.notification_preferences
  for each row execute function public.set_updated_at();
revoke all on public.notification_preferences from anon, authenticated;
grant select, insert on public.notification_preferences to authenticated;
grant update (in_app, email, push) on public.notification_preferences to authenticated;
create policy notification_preferences_select on public.notification_preferences for select to authenticated
  using (user_id = (select auth.uid()));
create policy notification_preferences_insert on public.notification_preferences for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy notification_preferences_update on public.notification_preferences for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create or replace function public.notification_category(p_kind text)
returns text language sql immutable set search_path = '' as $$
  select case
    when p_kind like 'application.%' then 'applications'
    when p_kind like 'interview.%' then 'interviews'
    when p_kind = 'job.alert' then 'alerts'
    when p_kind like 'job.%' then 'jobs'
    when p_kind like 'payment.%' or p_kind like 'payout.%' or p_kind = 'course.sale' then 'payments'
    when p_kind like 'message.%' then 'messages'
    else 'account'
  end;
$$;

alter table public.notifications add column category text not null default 'account';
alter table public.notifications add column in_app boolean not null default true;
alter table public.notifications add column email_state text not null default 'pending'
  check (email_state in ('pending','sent','skipped','failed'));
alter table public.notifications add column push_state text not null default 'pending'
  check (push_state in ('pending','sent','skipped','failed'));
alter table public.notifications add column delivery_attempts int not null default 0;
update public.notifications set category = public.notification_category(kind), email_state = 'skipped', push_state = 'skipped';
create index notifications_delivery_idx on public.notifications (created_at)
  where email_state = 'pending' or push_state = 'pending';

-- only notifications the user wants in the app are visible there
drop policy notifications_select_own on public.notifications;
create policy notifications_select_own on public.notifications for select to authenticated
  using (user_id = (select auth.uid()) and in_app);

create or replace function public.notify_user_channels(
  p_user uuid, p_kind text, p_title jsonb, p_body jsonb, p_link text, p_data jsonb, p_channels text[])
returns void language plpgsql security definer set search_path = '' as $$
declare cat text := public.notification_category(p_kind); pref public.notification_preferences;
        w_in boolean; w_email boolean; w_push boolean;
begin
  select * into pref from public.notification_preferences where user_id = p_user and category = cat;
  if p_channels is not null then
    w_in := 'in_app' = any (p_channels);
    w_email := 'email' = any (p_channels);
    w_push := 'push' = any (p_channels);
  else
    w_in := coalesce(pref.in_app, true);
    w_email := coalesce(pref.email, true);
    w_push := coalesce(pref.push, true);
  end if;
  insert into public.notifications (user_id, kind, category, title, body, link, data, in_app, email_state, push_state)
  values (p_user, p_kind, cat, p_title, p_body, p_link, coalesce(p_data, '{}'::jsonb), w_in,
          case when w_email then 'pending' else 'skipped' end,
          case when w_push then 'pending' else 'skipped' end);
end;
$$;
revoke all on function public.notify_user_channels(uuid, text, jsonb, jsonb, text, jsonb, text[]) from public, anon, authenticated;

create or replace function public.notify_user(p_user uuid, p_kind text, p_title jsonb, p_body jsonb, p_link text, p_data jsonb default '{}'::jsonb)
returns void language sql security definer set search_path = '' as $$
  select public.notify_user_channels(p_user, p_kind, p_title, p_body, p_link, p_data, null);
$$;
revoke all on function public.notify_user(uuid, text, jsonb, jsonb, text, jsonb) from public, anon, authenticated;

-- alerts honour the channels chosen on the alert itself (email-only alerts used to be dropped)
create or replace function public.process_job_alerts(p_frequency text)
returns int language plpgsql security definer set search_path = '' as $$
declare a record; ids uuid[]; sent int := 0; n int;
begin
  for a in select * from public.job_alerts where active and frequency = p_frequency loop
    select coalesce(array_agg(s.id), '{}') into ids
      from public.job_search_ids(a.query, a.filters, coalesce(a.last_sent_at, a.created_at)) s;
    n := coalesce(cardinality(ids), 0);
    if n > 0 then
      perform public.notify_user_channels(a.user_id, 'job.alert',
        jsonb_build_object('en', n || ' new jobs for “' || a.name || '”', 'fr', n || ' nouvelles offres pour « ' || a.name || ' »'),
        jsonb_build_object('en', 'Open the search to see them.', 'fr', 'Ouvrez la recherche pour les voir.'),
        '/jobs/alerts', jsonb_build_object('alert_id', a.id, 'job_ids', to_jsonb(ids)), a.channels);
      perform public.emit_event('job_alert.digest', jsonb_build_object('alert_id', a.id, 'user_id', a.user_id, 'job_ids', to_jsonb(ids), 'channels', to_jsonb(a.channels)));
      sent := sent + 1;
    end if;
    update public.job_alerts set last_sent_at = now() where id = a.id;
  end loop;
  return sent;
end;
$$;

-- delivery worker (service role): rows that still need an email or a push
create or replace function public.claim_notification_deliveries(p_limit int default 50)
returns setof public.notifications language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
    update public.notifications n set delivery_attempts = n.delivery_attempts + 1
     where n.id in (
       select id from public.notifications
        where (email_state = 'pending' or push_state = 'pending') and delivery_attempts < 5
        order by created_at limit least(coalesce(p_limit, 50), 200)
        for update skip locked)
    returning n.*;
end;
$$;
revoke all on function public.claim_notification_deliveries(int) from public, anon, authenticated;

-- the bell updates live
alter publication supabase_realtime add table public.notifications;
