-- System calls (the embedding worker) are logged without a user so their cost shows up in the admin dashboard.
alter table public.ai_messages alter column user_id drop not null;

create or replace function public.ai_record_call(
  p_user uuid, p_feature text, p_model text, p_in int, p_out int, p_cost bigint, p_latency int,
  p_status text default 'ok', p_error text default null, p_conversation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.ai_messages (user_id, conversation_id, feature, model, input_tokens, output_tokens, cost_micro_usd, latency_ms, status, error)
  values (p_user, p_conversation, p_feature, p_model, greatest(p_in, 0), greatest(p_out, 0), greatest(p_cost, 0), greatest(p_latency, 0),
          p_status, left(p_error, 500));
  if p_user is not null then
    insert into public.ai_usage_daily (user_id, input_tokens, output_tokens, cost_micro_usd)
    values (p_user, greatest(p_in, 0), greatest(p_out, 0), greatest(p_cost, 0))
    on conflict (user_id, day) do update
      set input_tokens = public.ai_usage_daily.input_tokens + excluded.input_tokens,
          output_tokens = public.ai_usage_daily.output_tokens + excluded.output_tokens,
          cost_micro_usd = public.ai_usage_daily.cost_micro_usd + excluded.cost_micro_usd;
  end if;
end;
$$;

-- the monthly budget kill-switch counts system calls too
create or replace function public.ai_month_cost_micro()
returns bigint language sql stable security definer set search_path = '' as $$
  select coalesce(sum(cost_micro_usd), 0)::bigint from public.ai_messages
   where created_at >= date_trunc('month', now() at time zone 'utc') at time zone 'utc';
$$;
