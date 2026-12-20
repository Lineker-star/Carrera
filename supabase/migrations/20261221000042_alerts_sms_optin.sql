-- 0042: job alerts (explicit channel list) also reach SMS/WhatsApp when the user opted in.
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
    -- explicit channel lists (job alerts) still honour the user's opt-in for SMS/WhatsApp
    w_sms := 'sms' = any (p_channels) or coalesce(pref.sms, false);
    w_wa := 'whatsapp' = any (p_channels) or coalesce(pref.whatsapp, false);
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
