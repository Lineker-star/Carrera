-- 0026: one call saves every category (column grants do not allow a client-side upsert).
create or replace function public.save_notification_preferences(p_prefs jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare r jsonb;
begin
  if auth.uid() is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  if jsonb_typeof(p_prefs) <> 'array' or jsonb_array_length(p_prefs) > 20 then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  for r in select * from jsonb_array_elements(p_prefs) loop
    insert into public.notification_preferences (user_id, category, in_app, email, push)
    values (auth.uid(), r ->> 'category', coalesce((r ->> 'in_app')::boolean, true),
            coalesce((r ->> 'email')::boolean, true), coalesce((r ->> 'push')::boolean, true))
    on conflict (user_id, category) do update
      set in_app = excluded.in_app, email = excluded.email, push = excluded.push;
  end loop;
end;
$$;
revoke all on function public.save_notification_preferences(jsonb) from public, anon;
grant execute on function public.save_notification_preferences(jsonb) to authenticated;
