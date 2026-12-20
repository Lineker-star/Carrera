-- 0041: SMS and WhatsApp notification channels (Phase 14). Both are opt-in per category:
-- a message is only sent to a phone number when the user switched the channel on.

alter table public.notification_preferences add column sms boolean not null default false;
alter table public.notification_preferences add column whatsapp boolean not null default false;
grant update (sms, whatsapp) on public.notification_preferences to authenticated;

alter table public.notifications add column sms_state text not null default 'skipped'
  check (sms_state in ('pending','sent','skipped','failed'));
alter table public.notifications add column whatsapp_state text not null default 'skipped'
  check (whatsapp_state in ('pending','sent','skipped','failed'));
drop index if exists public.notifications_delivery_idx;
create index notifications_delivery_idx on public.notifications (created_at)
  where email_state = 'pending' or push_state = 'pending' or sms_state = 'pending' or whatsapp_state = 'pending';

create or replace function public.notify_user_channels(
  p_user uuid, p_kind text, p_title jsonb, p_body jsonb, p_link text, p_data jsonb, p_channels text[])
returns void language plpgsql security definer set search_path = '' as $$
declare cat text := public.notification_category(p_kind); pref public.notification_preferences;
        w_in boolean; w_email boolean; w_push boolean; w_sms boolean; w_wa boolean;
begin
  select * into pref from public.notification_preferences where user_id = p_user and category = cat;
  if p_channels is not null then
    w_in := 'in_app' = any (p_channels);
    w_email := 'email' = any (p_channels);
    w_push := 'push' = any (p_channels);
    w_sms := 'sms' = any (p_channels);
    w_wa := 'whatsapp' = any (p_channels);
  else
    w_in := coalesce(pref.in_app, true);
    w_email := coalesce(pref.email, true);
    w_push := coalesce(pref.push, true);
    w_sms := coalesce(pref.sms, false);
    w_wa := coalesce(pref.whatsapp, false);
  end if;
  insert into public.notifications (user_id, kind, category, title, body, link, data, in_app,
                                    email_state, push_state, sms_state, whatsapp_state)
  values (p_user, p_kind, cat, p_title, p_body, p_link, coalesce(p_data, '{}'::jsonb), w_in,
          case when w_email then 'pending' else 'skipped' end,
          case when w_push then 'pending' else 'skipped' end,
          case when w_sms then 'pending' else 'skipped' end,
          case when w_wa then 'pending' else 'skipped' end);
end;
$$;
revoke all on function public.notify_user_channels(uuid, text, jsonb, jsonb, text, jsonb, text[]) from public, anon, authenticated;

create or replace function public.claim_notification_deliveries(p_limit int default 50)
returns setof public.notifications language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
    update public.notifications n set delivery_attempts = n.delivery_attempts + 1
     where n.id in (
       select id from public.notifications
        where (email_state = 'pending' or push_state = 'pending' or sms_state = 'pending' or whatsapp_state = 'pending')
          and delivery_attempts < 5
        order by created_at limit least(coalesce(p_limit, 50), 200)
        for update skip locked)
    returning n.*;
end;
$$;
revoke all on function public.claim_notification_deliveries(int) from public, anon, authenticated;

-- sms/whatsapp keep their stored value when the caller does not send them
create or replace function public.save_notification_preferences(p_prefs jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare r jsonb;
begin
  if auth.uid() is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  if jsonb_typeof(p_prefs) <> 'array' or jsonb_array_length(p_prefs) > 20 then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  for r in select * from jsonb_array_elements(p_prefs) loop
    insert into public.notification_preferences (user_id, category, in_app, email, push, sms, whatsapp)
    values (auth.uid(), r ->> 'category', coalesce((r ->> 'in_app')::boolean, true),
            coalesce((r ->> 'email')::boolean, true), coalesce((r ->> 'push')::boolean, true),
            coalesce((r ->> 'sms')::boolean, false), coalesce((r ->> 'whatsapp')::boolean, false))
    on conflict (user_id, category) do update
      set in_app = excluded.in_app, email = excluded.email, push = excluded.push,
          sms = case when r ? 'sms' then excluded.sms else public.notification_preferences.sms end,
          whatsapp = case when r ? 'whatsapp' then excluded.whatsapp else public.notification_preferences.whatsapp end;
  end loop;
end;
$$;
revoke all on function public.save_notification_preferences(jsonb) from public, anon;
grant execute on function public.save_notification_preferences(jsonb) to authenticated;

-- Bot / USSD lookups (service role only): resolve a phone number to a user and search jobs.
create or replace function public.bot_user_by_phone(p_phone text)
returns uuid language sql stable security definer set search_path = '' as $$
  select id from public.profiles
   where regexp_replace(coalesce(phone, ''), '\D', '', 'g') = regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')
     and p_phone is not null and length(regexp_replace(p_phone, '\D', '', 'g')) >= 8
   limit 1;
$$;
revoke all on function public.bot_user_by_phone(text) from public, anon, authenticated;

create or replace function public.bot_search_jobs(p_query text, p_limit int default 5)
returns table (id uuid, title text, city text, org text) language sql stable security definer set search_path = '' as $$
  select j.id, j.title, j.city, o.name
    from public.jobs j left join public.organizations o on o.id = j.org_id
   where j.status = 'published'
     and (coalesce(trim(p_query), '') = '' or j.title ilike '%' || replace(replace(trim(p_query), '%', ''), '_', '') || '%'
          or coalesce(j.city, '') ilike '%' || replace(replace(trim(p_query), '%', ''), '_', '') || '%')
   order by j.published_at desc nulls last
   limit least(coalesce(p_limit, 5), 10);
$$;
revoke all on function public.bot_search_jobs(text, int) from public, anon, authenticated;

create or replace function public.bot_pause_alerts(p_user uuid)
returns int language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  update public.job_alerts set active = false where user_id = p_user and active;
  get diagnostics n = row_count;
  update public.notification_preferences set sms = false, whatsapp = false where user_id = p_user;
  return n;
end;
$$;
revoke all on function public.bot_pause_alerts(uuid) from public, anon, authenticated;
