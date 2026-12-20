-- 0022: audited switch for the payments_live flag (admin only).
create or replace function public.set_payments_live(p_live boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare was boolean;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select enabled into was from public.feature_flags where key = 'payments_live';
  update public.feature_flags set enabled = p_live, updated_at = now() where key = 'payments_live';
  perform public.write_audit_log('flag.payments_live', 'feature_flag', null,
    jsonb_build_object('enabled', was), jsonb_build_object('enabled', p_live));
end;
$$;
revoke all on function public.set_payments_live(boolean) from public, anon;
grant execute on function public.set_payments_live(boolean) to authenticated;
