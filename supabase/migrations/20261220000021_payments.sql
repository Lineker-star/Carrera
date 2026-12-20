-- 0021: payments & monetisation (Phase 8).
-- products, orders, webhook events, subscriptions, job credits, double-entry ledger, payouts.
-- All writes go through SECURITY DEFINER functions: the service role fulfils paid orders,
-- users create orders and request payouts, finance decides payouts.

create or replace function public.is_finance()
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_platform('finance') or public.is_platform('admin');
$$;

-- ------------------------------------------------------------------ products
create table public.products (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[a-z0-9:_-]{3,80}$'),
  kind text not null check (kind in ('course','subscription','job_pack','featured_job')),
  ref_id uuid,
  name jsonb not null check (name ? 'en' and name ? 'fr'),
  price_minor bigint not null check (price_minor > 0),
  currency char(3) not null default 'XAF',
  attributes jsonb not null default '{}'::jsonb,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.products enable row level security;
create trigger products_touch before update on public.products for each row execute function public.set_updated_at();
revoke all on public.products from anon, authenticated;
grant select on public.products to anon, authenticated;
create policy products_read on public.products for select to anon, authenticated using (active);
create policy products_read_finance on public.products for select to authenticated using (public.is_finance());

insert into public.products (code, kind, name, price_minor, attributes) values
  ('plus_monthly', 'subscription', '{"en":"Carrera Plus (1 month)","fr":"Carrera Plus (1 mois)"}', 2000, '{"days":30,"plan":"plus"}'),
  ('job_pack_5', 'job_pack', '{"en":"Job pack: 5 postings","fr":"Pack emploi : 5 offres"}', 15000, '{"credits":5}'),
  ('job_pack_20', 'job_pack', '{"en":"Job pack: 20 postings","fr":"Pack emploi : 20 offres"}', 50000, '{"credits":20}'),
  ('featured_7d', 'featured_job', '{"en":"Featured job (7 days)","fr":"Offre mise en avant (7 jours)"}', 5000, '{"days":7}');

-- a course with a price always has an active product, kept in sync with the course
create or replace function public.sync_course_product()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.price_minor > 0 then
    insert into public.products (code, kind, ref_id, name, price_minor, currency, active)
    values ('course:' || new.id, 'course', new.id, jsonb_build_object('en', new.title, 'fr', new.title), new.price_minor, new.currency, true)
    on conflict (code) do update
      set name = excluded.name, price_minor = excluded.price_minor, currency = excluded.currency, active = true;
  else
    update public.products set active = false where code = 'course:' || new.id;
  end if;
  return new;
end;
$$;
create trigger courses_product after insert or update of price_minor, currency, title on public.courses
  for each row execute function public.sync_course_product();
insert into public.products (code, kind, ref_id, name, price_minor, currency)
  select 'course:' || id, 'course', id, jsonb_build_object('en', title, 'fr', title), price_minor, currency
    from public.courses where price_minor > 0
  on conflict (code) do nothing;

-- -------------------------------------------------------------------- orders
create sequence public.receipt_seq;
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete restrict,
  org_id uuid references public.organizations on delete set null,
  product_id uuid not null references public.products,
  amount_minor bigint not null check (amount_minor > 0),
  currency char(3) not null,
  fee_minor bigint not null default 0 check (fee_minor >= 0),
  status public.payment_status not null default 'pending',
  provider text,
  channel text check (channel in ('mtn_momo','orange_money','card')),
  provider_ref text,
  phone_masked text,
  idempotency_key text not null check (char_length(idempotency_key) between 8 and 80),
  metadata jsonb not null default '{}'::jsonb,
  failure_reason text,
  receipt_no text unique,
  receipt_emailed_at timestamptz,
  paid_at timestamptz,
  fulfilled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, idempotency_key)
);
alter table public.orders enable row level security;
create index orders_user_idx on public.orders (user_id, created_at desc);
create index orders_pending_idx on public.orders (created_at) where status = 'pending';
create index orders_provider_ref_idx on public.orders (provider, provider_ref);
create index orders_org_idx on public.orders (org_id, created_at desc);
create trigger orders_touch before update on public.orders for each row execute function public.set_updated_at();
revoke all on public.orders from anon, authenticated;
grant select on public.orders to authenticated;
create policy orders_select_own on public.orders for select to authenticated using (user_id = (select auth.uid()));
create policy orders_select_org on public.orders for select to authenticated
  using (org_id is not null and public.has_org_role(org_id, '{owner,admin}'));
create policy orders_select_finance on public.orders for select to authenticated using (public.is_finance());

create table public.payment_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  event_id text not null,
  order_id uuid references public.orders on delete set null,
  payload jsonb not null default '{}'::jsonb,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  unique (provider, event_id)
);
alter table public.payment_events enable row level security;
revoke all on public.payment_events from anon, authenticated;
grant select on public.payment_events to authenticated;
create policy payment_events_finance on public.payment_events for select to authenticated using (public.is_finance());

-- ------------------------------------------------- subscriptions + job credits
create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  plan text not null default 'plus' check (plan in ('plus')),
  current_period_end timestamptz not null,
  last_order_id uuid references public.orders on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, plan)
);
alter table public.subscriptions enable row level security;
create trigger subscriptions_touch before update on public.subscriptions for each row execute function public.set_updated_at();
revoke all on public.subscriptions from anon, authenticated;
grant select on public.subscriptions to authenticated;
create policy subscriptions_select_own on public.subscriptions for select to authenticated using (user_id = (select auth.uid()));
create policy subscriptions_select_finance on public.subscriptions for select to authenticated using (public.is_finance());

create or replace function public.has_plus(p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.subscriptions where user_id = p_user and plan = 'plus' and current_period_end > now());
$$;
revoke all on function public.has_plus(uuid) from public, anon;
grant execute on function public.has_plus(uuid) to authenticated;

create or replace function public.ai_daily_limit(p_user uuid)
returns int language sql stable security definer set search_path = '' as $$
  select case when public.has_plus(p_user) then 300 else 30 end;
$$;

create table public.org_job_credits (
  org_id uuid primary key references public.organizations on delete cascade,
  balance int not null default 0 check (balance >= 0),
  updated_at timestamptz not null default now()
);
alter table public.org_job_credits enable row level security;
revoke all on public.org_job_credits from anon, authenticated;
grant select on public.org_job_credits to authenticated;
create policy org_job_credits_select on public.org_job_credits for select to authenticated
  using (public.has_org_role(org_id, '{owner,admin,recruiter}') or public.is_finance());

alter table public.jobs add column featured_until timestamptz;
alter table public.jobs add column credit_spent boolean not null default false;
grant select (featured_until) on public.jobs to anon, authenticated;

-- ------------------------------------------------------------------- ledger
create table public.ledger_entries (
  id bigint generated always as identity primary key,
  order_id uuid references public.orders on delete restrict,
  payout_id uuid,
  account text not null check (account ~ '^(provider_clearing|provider_fees|platform_revenue|platform_cash|instructor:[0-9a-f-]{36})$'),
  direction text not null check (direction in ('debit','credit')),
  amount_minor bigint not null check (amount_minor > 0),
  currency char(3) not null,
  memo text,
  created_at timestamptz not null default now()
);
alter table public.ledger_entries enable row level security;
create index ledger_order_idx on public.ledger_entries (order_id);
create index ledger_account_idx on public.ledger_entries (account, created_at desc);
revoke all on public.ledger_entries from anon, authenticated;
grant select on public.ledger_entries to authenticated;
create policy ledger_select_instructor on public.ledger_entries for select to authenticated
  using (account = 'instructor:' || (select auth.uid())::text);
create policy ledger_select_finance on public.ledger_entries for select to authenticated using (public.is_finance());

create table public.payouts (
  id uuid primary key default gen_random_uuid(),
  instructor_id uuid not null references auth.users on delete restrict,
  amount_minor bigint not null check (amount_minor > 0),
  currency char(3) not null default 'XAF',
  method text not null check (method in ('mtn_momo','orange_money')),
  destination text not null check (destination ~ '^\+[0-9]{8,15}$'),
  status text not null default 'requested' check (status in ('requested','approved','rejected','paid')),
  note text,
  payout_ref text,
  approved_by uuid references auth.users on delete set null,
  decided_at timestamptz,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.payouts enable row level security;
create index payouts_instructor_idx on public.payouts (instructor_id, created_at desc);
create index payouts_status_idx on public.payouts (status, created_at);
revoke all on public.payouts from anon, authenticated;
grant select on public.payouts to authenticated;
create policy payouts_select_own on public.payouts for select to authenticated using (instructor_id = (select auth.uid()));
create policy payouts_select_finance on public.payouts for select to authenticated using (public.is_finance());
alter table public.ledger_entries add constraint ledger_payout_fk foreign key (payout_id) references public.payouts on delete restrict;

-- ------------------------------------------------------------- create_order
create or replace function public.create_order(p_product uuid, p_key text, p_org uuid default null, p_meta jsonb default '{}'::jsonb)
returns public.orders language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid(); p public.products; o public.orders; c public.courses; j public.jobs;
  amount bigint; live boolean; meta jsonb := '{}'::jsonb; pending_n int;
begin
  if uid is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  select * into o from public.orders where user_id = uid and idempotency_key = p_key;
  if found then return o; end if;
  select coalesce((select enabled from public.feature_flags where key = 'payments_live'), false) into live;
  if not live then raise exception 'payments_not_live' using errcode = 'P0001'; end if;
  select * into p from public.products where id = p_product and active;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  select count(*) into pending_n from public.orders where user_id = uid and status = 'pending' and created_at > now() - interval '1 hour';
  if pending_n >= 10 then raise exception 'payment_limit' using errcode = 'P0001'; end if;
  amount := p.price_minor;

  if p.kind = 'course' then
    select * into c from public.courses where id = p.ref_id and status = 'published';
    if not found or c.price_minor <= 0 then raise exception 'not_found' using errcode = 'P0001'; end if;
    if exists (select 1 from public.enrollments where course_id = c.id and user_id = uid) then raise exception 'already_enrolled' using errcode = 'P0001'; end if;
    if c.instructor_id = uid then raise exception 'invalid_state' using errcode = 'P0001'; end if;
    amount := c.price_minor;
    meta := jsonb_build_object('course_id', c.id);
    p_org := null;
  elsif p.kind = 'subscription' then
    p_org := null;
  elsif p.kind = 'job_pack' then
    if p_org is null or not public.has_org_role(p_org, '{owner,admin}') then raise exception 'forbidden' using errcode = '42501'; end if;
  elsif p.kind = 'featured_job' then
    select * into j from public.jobs where id = nullif(p_meta ->> 'job_id', '')::uuid;
    if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
    if not public.has_org_role(j.org_id, '{owner,admin,recruiter}') then raise exception 'forbidden' using errcode = '42501'; end if;
    if j.status <> 'published' then raise exception 'invalid_state' using errcode = 'P0001'; end if;
    p_org := j.org_id;
    meta := jsonb_build_object('job_id', j.id);
  end if;

  insert into public.orders (user_id, org_id, product_id, amount_minor, currency, idempotency_key, metadata)
  values (uid, p_org, p.id, amount, p.currency, p_key, meta)
  returning * into o;
  return o;
end;
$$;
revoke all on function public.create_order(uuid, text, uuid, jsonb) from public, anon;
grant execute on function public.create_order(uuid, text, uuid, jsonb) to authenticated;

-- ------------------------------------------------------ fulfilment (service role)
create or replace function public.fulfil_order(p_order uuid, p_fee bigint default 0)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  o public.orders; p public.products; c public.courses; fee bigint; instr_share bigint; platform_share bigint;
  receipt text; days int; tt jsonb; bb jsonb; link text;
begin
  select * into o from public.orders where id = p_order for update;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  if o.fulfilled_at is not null or o.status = 'refunded' then
    return jsonb_build_object('already', true, 'status', o.status);
  end if;
  select * into p from public.products where id = o.product_id;
  fee := least(greatest(coalesce(p_fee, 0), 0), o.amount_minor);
  receipt := 'CAR-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.receipt_seq')::text, 6, '0');
  update public.orders set status = 'succeeded', fee_minor = fee, paid_at = now(), fulfilled_at = now(),
         receipt_no = receipt, failure_reason = null
   where id = o.id;

  link := '/orders/' || o.id;
  bb := jsonb_build_object('en', 'Payment received. Receipt ' || receipt || '.', 'fr', 'Paiement reçu. Reçu ' || receipt || '.');
  if p.kind = 'course' then
    select * into c from public.courses where id = p.ref_id;
    insert into public.enrollments (course_id, user_id, source) values (c.id, o.user_id, 'purchase')
      on conflict (course_id, user_id) do nothing;
    instr_share := (o.amount_minor * 70) / 100;
    link := '/learn/' || c.slug;
    tt := jsonb_build_object('en', 'You are enrolled: ' || c.title, 'fr', 'Inscription confirmée : ' || c.title);
  elsif p.kind = 'subscription' then
    days := coalesce((p.attributes ->> 'days')::int, 30);
    insert into public.subscriptions (user_id, plan, current_period_end, last_order_id)
    values (o.user_id, 'plus', now() + make_interval(days => days), o.id)
    on conflict (user_id, plan) do update
      set current_period_end = greatest(public.subscriptions.current_period_end, now()) + make_interval(days => days),
          last_order_id = o.id;
    tt := jsonb_build_object('en', 'Carrera Plus is active', 'fr', 'Carrera Plus est actif');
  elsif p.kind = 'job_pack' then
    insert into public.org_job_credits (org_id, balance) values (o.org_id, (p.attributes ->> 'credits')::int)
    on conflict (org_id) do update set balance = public.org_job_credits.balance + (p.attributes ->> 'credits')::int, updated_at = now();
    tt := jsonb_build_object('en', 'Job credits added', 'fr', 'Crédits d''offres ajoutés');
  elsif p.kind = 'featured_job' then
    days := coalesce((p.attributes ->> 'days')::int, 7);
    update public.jobs set featured_until = greatest(coalesce(featured_until, now()), now()) + make_interval(days => days)
     where id = (o.metadata ->> 'job_id')::uuid;
    tt := jsonb_build_object('en', 'Your job is now featured', 'fr', 'Votre offre est mise en avant');
  end if;

  -- double entry: the sum of debits equals the sum of credits for every order
  insert into public.ledger_entries (order_id, account, direction, amount_minor, currency, memo)
  values (o.id, 'provider_clearing', 'debit', o.amount_minor - fee, o.currency, 'net received');
  if fee > 0 then
    insert into public.ledger_entries (order_id, account, direction, amount_minor, currency, memo)
    values (o.id, 'provider_fees', 'debit', fee, o.currency, 'provider fee');
  end if;
  if p.kind = 'course' and instr_share > 0 then
    platform_share := o.amount_minor - instr_share;
    insert into public.ledger_entries (order_id, account, direction, amount_minor, currency, memo)
    values (o.id, 'instructor:' || c.instructor_id, 'credit', instr_share, o.currency, 'instructor share 70%');
    if platform_share > 0 then
      insert into public.ledger_entries (order_id, account, direction, amount_minor, currency, memo)
      values (o.id, 'platform_revenue', 'credit', platform_share, o.currency, 'platform share 30%');
    end if;
  else
    insert into public.ledger_entries (order_id, account, direction, amount_minor, currency, memo)
    values (o.id, 'platform_revenue', 'credit', o.amount_minor, o.currency, p.kind);
  end if;

  perform public.notify_user(o.user_id, 'payment.succeeded', tt, bb, link, jsonb_build_object('order_id', o.id));
  if p.kind = 'course' then
    perform public.notify_user(c.instructor_id, 'course.sale',
      jsonb_build_object('en', 'New sale: ' || c.title, 'fr', 'Nouvelle vente : ' || c.title),
      jsonb_build_object('en', 'Your share has been credited to your earnings.', 'fr', 'Votre part a été créditée à vos revenus.'),
      '/studio/earnings', jsonb_build_object('order_id', o.id));
  end if;
  perform public.emit_event('payment.succeeded', jsonb_build_object('order_id', o.id, 'user_id', o.user_id, 'kind', p.kind, 'receipt_no', receipt));
  return jsonb_build_object('already', false, 'status', 'succeeded', 'receipt_no', receipt);
end;
$$;
revoke all on function public.fulfil_order(uuid, bigint) from public, anon, authenticated;

create or replace function public.fail_order(p_order uuid, p_status public.payment_status, p_reason text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  if p_status not in ('failed','cancelled') then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  select * into o from public.orders where id = p_order for update;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  if o.status <> 'pending' then return jsonb_build_object('changed', false, 'status', o.status); end if;
  update public.orders set status = p_status, failure_reason = left(p_reason, 200) where id = o.id;
  perform public.notify_user(o.user_id, 'payment.failed',
    jsonb_build_object('en', 'Payment not completed', 'fr', 'Paiement non abouti'),
    jsonb_build_object('en', 'No money was taken. You can try again.', 'fr', 'Aucun montant n''a été débité. Vous pouvez réessayer.'),
    '/orders/' || o.id, jsonb_build_object('order_id', o.id));
  perform public.emit_event('payment.failed', jsonb_build_object('order_id', o.id, 'user_id', o.user_id, 'status', p_status));
  return jsonb_build_object('changed', true, 'status', p_status);
end;
$$;
revoke all on function public.fail_order(uuid, public.payment_status, text) from public, anon, authenticated;

-- -------------------------------------------------------- earnings + payouts
create or replace function public.instructor_earnings(p_user uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  with l as (
    select coalesce(sum(amount_minor) filter (where direction = 'credit'), 0) as credits,
           coalesce(sum(amount_minor) filter (where direction = 'debit'), 0) as debits
      from public.ledger_entries where account = 'instructor:' || p_user
  ), p as (
    select coalesce(sum(amount_minor), 0) as pending from public.payouts
     where instructor_id = p_user and status in ('requested','approved')
  )
  select jsonb_build_object('lifetime', l.credits, 'paid_out', l.debits, 'pending', p.pending,
                            'available', l.credits - l.debits - p.pending, 'currency', 'XAF')
    from l, p;
$$;
revoke all on function public.instructor_earnings(uuid) from public, anon, authenticated;

create or replace function public.my_earnings()
returns jsonb language sql stable security definer set search_path = '' as $$
  select public.instructor_earnings(auth.uid());
$$;
revoke all on function public.my_earnings() from public, anon;
grant execute on function public.my_earnings() to authenticated;

create or replace function public.request_payout(p_amount bigint, p_method text, p_destination text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); avail bigint; v uuid;
begin
  if uid is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  if p_method not in ('mtn_momo','orange_money') or p_destination !~ '^\+[0-9]{8,15}$' then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('payout:' || uid::text, 0));
  if p_amount < 5000 then raise exception 'payout_too_small' using errcode = 'P0001'; end if;
  avail := (public.instructor_earnings(uid) ->> 'available')::bigint;
  if p_amount > avail then raise exception 'insufficient_balance' using errcode = 'P0001'; end if;
  insert into public.payouts (instructor_id, amount_minor, method, destination)
  values (uid, p_amount, p_method, p_destination) returning id into v;
  perform public.write_audit_log('payout.requested', 'payout', v, null, jsonb_build_object('amount_minor', p_amount, 'method', p_method));
  return v;
end;
$$;
revoke all on function public.request_payout(bigint, text, text) from public, anon;
grant execute on function public.request_payout(bigint, text, text) to authenticated;

create or replace function public.decide_payout(p_payout uuid, p_action text, p_note text default null, p_ref text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare po public.payouts;
begin
  if not public.is_finance() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into po from public.payouts where id = p_payout for update;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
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
revoke all on function public.decide_payout(uuid, text, text, text) from public, anon;
grant execute on function public.decide_payout(uuid, text, text, text) to authenticated;

create or replace function public.finance_summary(p_days int default 30)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare since timestamptz := now() - make_interval(days => greatest(coalesce(p_days, 30), 1)); r jsonb;
begin
  if not public.is_finance() then raise exception 'forbidden' using errcode = '42501'; end if;
  select jsonb_build_object(
    'orders', (select coalesce(jsonb_object_agg(status, n), '{}'::jsonb)
                 from (select status, count(*) n from public.orders where created_at >= since group by status) s),
    'gross', (select coalesce(sum(amount_minor), 0) from public.orders where status = 'succeeded' and paid_at >= since),
    'fees', (select coalesce(sum(fee_minor), 0) from public.orders where status = 'succeeded' and paid_at >= since),
    'platform_revenue', (select coalesce(sum(case direction when 'credit' then amount_minor else -amount_minor end), 0)
                           from public.ledger_entries where account = 'platform_revenue' and created_at >= since),
    'instructor_liability', (select coalesce(sum(case direction when 'credit' then amount_minor else -amount_minor end), 0)
                               from public.ledger_entries where account like 'instructor:%'),
    'pending_payouts', (select coalesce(sum(amount_minor), 0) from public.payouts where status in ('requested','approved')),
    'ledger_debits', (select coalesce(sum(amount_minor), 0) from public.ledger_entries where direction = 'debit'),
    'ledger_credits', (select coalesce(sum(amount_minor), 0) from public.ledger_entries where direction = 'credit')
  ) into r;
  return r;
end;
$$;
revoke all on function public.finance_summary(int) from public, anon;
grant execute on function public.finance_summary(int) to authenticated;

-- an order's debits must equal its credits (used by tests and the finance screen)
create or replace function public.unbalanced_orders()
returns table (order_id uuid, debits bigint, credits bigint)
language sql stable security definer set search_path = '' as $$
  select l.order_id,
         coalesce(sum(amount_minor) filter (where direction = 'debit'), 0),
         coalesce(sum(amount_minor) filter (where direction = 'credit'), 0)
    from public.ledger_entries l
   where l.order_id is not null and public.is_finance()
   group by l.order_id
  having coalesce(sum(amount_minor) filter (where direction = 'debit'), 0)
      <> coalesce(sum(amount_minor) filter (where direction = 'credit'), 0);
$$;
revoke all on function public.unbalanced_orders() from public, anon;
grant execute on function public.unbalanced_orders() to authenticated;

-- ------------------------------------------------ job posting with credits
create or replace function public.submit_job(p_job uuid)
returns public.job_status language plpgsql security definer set search_path = '' as $$
declare j public.jobs; verified boolean; open_count int; target public.job_status; free_limit int; spent boolean := false; got int;
begin
  select * into j from public.jobs where id = p_job for update;
  if not found or not public.has_org_role(j.org_id, '{owner,admin,recruiter}') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if j.status not in ('draft','rejected') then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  if char_length(btrim(j.description)) < 50 then raise exception 'job_incomplete' using errcode = 'P0001'; end if;
  select (verification = 'verified') into verified from public.organizations where id = j.org_id;
  free_limit := case when coalesce(verified, false) then 10 else 3 end;
  select count(*) into open_count from public.jobs
   where org_id = j.org_id and status in ('pending_review','published','paused') and id <> j.id and not credit_spent;
  if open_count >= free_limit and not j.credit_spent then
    update public.org_job_credits set balance = balance - 1, updated_at = now()
     where org_id = j.org_id and balance > 0;
    get diagnostics got = row_count;
    if got = 0 then raise exception 'job_limit_reached' using errcode = 'P0001'; end if;
    spent := true;
  end if;
  target := case when coalesce(verified, false) and j.risk_score < 40 then 'published' else 'pending_review' end;
  update public.jobs
     set status = target,
         review_notes = null,
         credit_spent = j.credit_spent or spent,
         published_at = case when target = 'published' then coalesce(published_at, now()) else published_at end,
         expires_at = coalesce(expires_at, now() + interval '30 days')
   where id = p_job;
  perform public.write_audit_log('job.submitted', 'job', p_job, jsonb_build_object('status', j.status),
    jsonb_build_object('status', target, 'risk_score', j.risk_score, 'risk_flags', to_jsonb(j.risk_flags), 'credit_spent', spent));
  perform public.emit_event('job.' || case when target = 'published' then 'published' else 'submitted' end,
    jsonb_build_object('job_id', p_job, 'org_id', j.org_id));
  return target;
end;
$$;
grant execute on function public.submit_job(uuid) to authenticated;

-- ------------------------------------------ featured jobs sort first in search
drop function public.search_jobs(text, jsonb, text, int, int);
create or replace function public.search_jobs(
  p_query text default null, p_filters jsonb default '{}'::jsonb, p_sort text default 'new',
  p_limit int default 12, p_offset int default 0)
returns table (id uuid, title text, type public.job_type, workplace public.workplace_type, city text, region text,
               salary_min_minor bigint, salary_max_minor bigint, currency char(3), salary_period text, salary_visible boolean,
               published_at timestamptz, org_id uuid, org_name text, org_slug text, org_verified boolean,
               match_score int, saved boolean, total bigint, featured boolean)
language sql stable security definer set search_path = '' as $$
  with base as (
    select j.id, j.title, j.type, j.workplace, j.city, j.region, j.salary_min_minor, j.salary_max_minor, j.currency,
           j.salary_period, j.salary_visible, j.published_at, j.org_id, o.name as org_name, o.slug::text as org_slug,
           (o.verification = 'verified') as org_verified, ids.rank,
           (j.featured_until is not null and j.featured_until > now()) as feat,
           case when p_sort = 'match' and auth.uid() is not null then (public.job_match(j.id, auth.uid()) ->> 'score')::int end as ms
      from public.job_search_ids(p_query, coalesce(p_filters, '{}'::jsonb)) ids
      join public.jobs j on j.id = ids.id
      join public.organizations o on o.id = j.org_id
  ), paged as (
    select b.*, count(*) over () as total
      from base b
     order by (case when p_sort in ('new','relevance') then b.feat end) desc nulls last,
              (case when p_sort = 'match' then b.ms end) desc nulls last,
              (case when p_sort = 'relevance' then b.rank end) desc nulls last,
              (case when p_sort = 'salary' then b.salary_max_minor end) desc nulls last,
              b.published_at desc, b.id
     limit least(coalesce(p_limit, 12), 50) offset greatest(coalesce(p_offset, 0), 0)
  )
  select pg.id, pg.title, pg.type, pg.workplace, pg.city, pg.region, pg.salary_min_minor, pg.salary_max_minor, pg.currency,
         pg.salary_period, pg.salary_visible, pg.published_at, pg.org_id, pg.org_name, pg.org_slug, pg.org_verified,
         coalesce(pg.ms, case when auth.uid() is null then null else (public.job_match(pg.id, auth.uid()) ->> 'score')::int end),
         case when auth.uid() is null then false else exists (select 1 from public.saved_jobs sj where sj.user_id = auth.uid() and sj.job_id = pg.id) end,
         pg.total, pg.feat
    from paged pg
   order by (case when p_sort in ('new','relevance') then pg.feat end) desc nulls last,
            (case when p_sort = 'match' then pg.ms end) desc nulls last,
            (case when p_sort = 'relevance' then pg.rank end) desc nulls last,
            (case when p_sort = 'salary' then pg.salary_max_minor end) desc nulls last,
            pg.published_at desc, pg.id;
$$;
grant execute on function public.search_jobs(text, jsonb, text, int, int) to anon, authenticated;

-- order status changes are pushed to the buyer over Realtime (RLS applies)
alter publication supabase_realtime add table public.orders;
