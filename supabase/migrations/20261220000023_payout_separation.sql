-- 0023: separation of duties: nobody decides their own payout request.
create or replace function public.decide_payout(p_payout uuid, p_action text, p_note text default null, p_ref text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare po public.payouts;
begin
  if not public.is_finance() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into po from public.payouts where id = p_payout for update;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  if po.instructor_id = auth.uid() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_action = 'approve' and po.status = 'requested' then
    update public.payouts set status = 'approved', approved_by = auth.uid(), decided_at = now(), note = nullif(btrim(p_note), '') where id = po.id;
  elsif p_action = 'reject' and po.status in ('requested','approved') then
    if coalesce(btrim(p_note), '') = '' then raise exception 'notes_required' using errcode = 'P0001'; end if;
    update public.payouts set status = 'rejected', approved_by = auth.uid(), decided_at = now(), note = btrim(p_note) where id = po.id;
  elsif p_action = 'paid' and po.status = 'approved' then
    if coalesce(btrim(p_ref), '') = '' then raise exception 'reference_required' using errcode = 'P0001'; end if;
    update public.payouts set status = 'paid', paid_at = now(), payout_ref = btrim(p_ref) where id = po.id;
    insert into public.ledger_entries (payout_id, account, direction, amount_minor, currency, memo)
    values (po.id, 'instructor:' || po.instructor_id, 'debit', po.amount_minor, po.currency, 'payout');
    insert into public.ledger_entries (payout_id, account, direction, amount_minor, currency, memo)
    values (po.id, 'platform_cash', 'credit', po.amount_minor, po.currency, 'payout');
  else
    raise exception 'invalid_state' using errcode = 'P0001';
  end if;
  perform public.write_audit_log('payout.' || p_action, 'payout', po.id, jsonb_build_object('status', po.status),
    jsonb_build_object('action', p_action, 'amount_minor', po.amount_minor));
  perform public.notify_user(po.instructor_id, 'payout.' || p_action,
    jsonb_build_object('en', 'Payout ' || case p_action when 'paid' then 'sent' when 'approve' then 'approved' else 'rejected' end,
                       'fr', 'Retrait ' || case p_action when 'paid' then 'envoyé' when 'approve' then 'approuvé' else 'refusé' end),
    jsonb_build_object('en', po.amount_minor::text || ' ' || po.currency, 'fr', po.amount_minor::text || ' ' || po.currency),
    '/studio/earnings', jsonb_build_object('payout_id', po.id));
end;
$$;
