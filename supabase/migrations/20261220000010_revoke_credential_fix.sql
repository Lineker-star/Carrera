-- 0010: write_audit_log takes a uuid target id.
create or replace function public.revoke_credential(p_code text, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare c public.credentials;
begin
  select * into c from public.credentials where verification_code = upper(btrim(p_code));
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  if not (public.is_admin() or (c.issuer_org_id is not null and public.has_org_role(c.issuer_org_id, '{owner,admin}'))) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if coalesce(btrim(p_reason), '') = '' then raise exception 'notes_required' using errcode = 'P0001'; end if;
  update public.credentials set status = 'revoked', revoked_reason = btrim(p_reason) where id = c.id;
  perform public.write_audit_log('credential.revoked', 'credential', c.id,
    jsonb_build_object('status', c.status), jsonb_build_object('status', 'revoked', 'reason', btrim(p_reason)));
end;
$$;
revoke all on function public.revoke_credential(text, text) from public, anon;
grant execute on function public.revoke_credential(text, text) to authenticated;
