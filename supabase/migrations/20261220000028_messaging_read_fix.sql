-- 0028: staff who manage an application thread are not members until they open it; reading joins them.
create or replace function public.mark_conversation_read(p_conv uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  if not public.can_access_conversation(p_conv) then raise exception 'forbidden' using errcode = '42501'; end if;
  insert into public.conversation_members (conversation_id, user_id, last_read_at)
  values (p_conv, auth.uid(), now())
  on conflict (conversation_id, user_id) do update set last_read_at = now();
  update public.notifications set read_at = now()
   where user_id = auth.uid() and kind = 'message.new' and read_at is null and data ->> 'conversation_id' = p_conv::text;
end;
$$;
