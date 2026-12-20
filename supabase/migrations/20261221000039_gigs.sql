-- 0039: Gigs marketplace (Phase 12): service listings, quotes, escrow-style milestone payments, reviews.
-- Milestones are paid through the normal orders pipeline (product kind 'gig_milestone'); the money is held in
-- the 'platform_escrow' ledger account until the client releases it (or finance resolves a dispute), then the
-- worker's share moves to the existing 'instructor:<id>' earnings account and payouts work unchanged.

-- ------------------------------------------------------------------ tables
create table public.gig_listings (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references auth.users on delete cascade,
  title text not null check (char_length(btrim(title)) between 5 and 120),
  description text not null default '' check (char_length(description) <= 3000),
  category text not null check (category in
    ('construction','electrical','plumbing','design','software','writing','tutoring','beauty','repair','transport','other')),
  city text check (char_length(city) <= 80),
  base_price_minor bigint not null check (base_price_minor > 0),
  currency char(3) not null default 'XAF',
  status text not null default 'active' check (status in ('active','paused')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index gig_listings_active_idx on public.gig_listings (created_at desc) where status = 'active' and deleted_at is null;
create index gig_listings_worker_idx on public.gig_listings (worker_id);
alter table public.gig_listings enable row level security;

create table public.gig_quotes (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.gig_listings on delete restrict,
  client_id uuid not null references auth.users on delete restrict,
  worker_id uuid not null references auth.users on delete restrict,
  brief text not null check (char_length(btrim(brief)) between 10 and 2000),
  status text not null default 'requested'
    check (status in ('requested','quoted','accepted','declined','cancelled','completed')),
  total_minor bigint check (total_minor > 0),
  currency char(3) not null default 'XAF',
  delivery_days int check (delivery_days between 1 and 365),
  note text check (char_length(note) <= 1000),
  created_at timestamptz not null default now(),
  quoted_at timestamptz,
  accepted_at timestamptz,
  completed_at timestamptz,
  check (client_id <> worker_id)
);
create unique index gig_quotes_open_idx on public.gig_quotes (listing_id, client_id)
  where status in ('requested','quoted','accepted');
create index gig_quotes_client_idx on public.gig_quotes (client_id, created_at desc);
create index gig_quotes_worker_idx on public.gig_quotes (worker_id, created_at desc);
alter table public.gig_quotes enable row level security;

create table public.gig_milestones (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null references public.gig_quotes on delete cascade,
  position int not null check (position between 1 and 5),
  title text not null check (char_length(btrim(title)) between 2 and 120),
  amount_minor bigint not null check (amount_minor >= 500),
  status text not null default 'draft'
    check (status in ('draft','pending','funded','delivered','released','refunded','disputed')),
  order_id uuid references public.orders on delete set null,
  delivery_note text check (char_length(delivery_note) <= 2000),
  dispute_reason text check (char_length(dispute_reason) <= 2000),
  funded_at timestamptz,
  delivered_at timestamptz,
  released_at timestamptz,
  created_at timestamptz not null default now(),
  unique (quote_id, position)
);
create index gig_milestones_status_idx on public.gig_milestones (status, delivered_at);
alter table public.gig_milestones enable row level security;

create table public.gig_reviews (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null references public.gig_quotes on delete cascade,
  reviewer_id uuid not null references auth.users on delete cascade,
  reviewee_id uuid not null references auth.users on delete cascade,
  rating int not null check (rating between 1 and 5),
  body text not null default '' check (char_length(body) <= 1000),
  created_at timestamptz not null default now(),
  unique (quote_id, reviewer_id),
  check (reviewer_id <> reviewee_id)
);
create index gig_reviews_reviewee_idx on public.gig_reviews (reviewee_id);
alter table public.gig_reviews enable row level security;

-- ---------------------------------------------------------------------- RLS
revoke all on public.gig_listings, public.gig_quotes, public.gig_milestones, public.gig_reviews from anon, authenticated;
grant select on public.gig_listings, public.gig_quotes, public.gig_milestones, public.gig_reviews to authenticated;

create policy gig_listings_select on public.gig_listings for select to authenticated
  using (deleted_at is null and (status = 'active' or worker_id = (select auth.uid())));
create policy gig_quotes_select on public.gig_quotes for select to authenticated
  using (client_id = (select auth.uid()) or worker_id = (select auth.uid()) or public.is_finance());
create policy gig_milestones_select on public.gig_milestones for select to authenticated
  using (exists (select 1 from public.gig_quotes q where q.id = quote_id
                  and (q.client_id = (select auth.uid()) or q.worker_id = (select auth.uid()) or public.is_finance())));
create policy gig_reviews_select on public.gig_reviews for select to authenticated using (true);

-- ------------------------------------------------------------ payments wiring
alter table public.products drop constraint products_kind_check;
alter table public.products add constraint products_kind_check
  check (kind in ('course','subscription','job_pack','featured_job','gig_milestone'));
alter table public.ledger_entries drop constraint ledger_entries_account_check;
alter table public.ledger_entries add constraint ledger_entries_account_check
  check (account ~ '^(provider_clearing|provider_fees|platform_revenue|platform_cash|platform_escrow|instructor:[0-9a-f-]{36})$');
alter table public.reports drop constraint reports_target_type_check;
alter table public.reports add constraint reports_target_type_check
  check (target_type in ('job','user','org','course','message','review','post','comment','question','answer','gig_milestone'));

-- milestone products are private to the paying client
drop policy products_read on public.products;
create policy products_read on public.products for select to anon, authenticated
  using (active and kind <> 'gig_milestone');
create policy products_read_gig on public.products for select to authenticated
  using (kind = 'gig_milestone' and active and exists (
    select 1 from public.gig_milestones m join public.gig_quotes q on q.id = m.quote_id
     where m.id = products.ref_id and q.client_id = (select auth.uid())));

create or replace function public.gig_fee_bps() returns int language sql immutable set search_path = '' as $$ select 1000; $$;

-- create_order gains the gig_milestone kind; every other branch is unchanged from 0021
create or replace function public.create_order(p_product uuid, p_key text, p_org uuid default null, p_meta jsonb default '{}'::jsonb)
returns public.orders language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid(); p public.products; o public.orders; c public.courses; j public.jobs;
  ms public.gig_milestones; gq public.gig_quotes;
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
  elsif p.kind = 'gig_milestone' then
    select * into ms from public.gig_milestones where id = p.ref_id;
    if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
    select * into gq from public.gig_quotes where id = ms.quote_id;
    if gq.client_id <> uid then raise exception 'forbidden' using errcode = '42501'; end if;
    if gq.status <> 'accepted' or ms.status <> 'pending' then raise exception 'invalid_state' using errcode = 'P0001'; end if;
    amount := ms.amount_minor;
    meta := jsonb_build_object('milestone_id', ms.id, 'quote_id', gq.id);
    p_org := null;
  end if;

  insert into public.orders (user_id, org_id, product_id, amount_minor, currency, idempotency_key, metadata)
  values (uid, p_org, p.id, amount, p.currency, p_key, meta)
  returning * into o;
  return o;
end;
$$;
revoke all on function public.create_order(uuid, text, uuid, jsonb) from public, anon;
grant execute on function public.create_order(uuid, text, uuid, jsonb) to authenticated;

-- fulfil_order gains the gig_milestone kind (funds go to escrow, the milestone becomes funded)
create or replace function public.fulfil_order(p_order uuid, p_fee bigint default 0)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  o public.orders; p public.products; c public.courses; fee bigint; instr_share bigint; platform_share bigint;
  receipt text; days int; tt jsonb; bb jsonb; link text; ms public.gig_milestones; gq public.gig_quotes;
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
  elsif p.kind = 'gig_milestone' then
    select * into ms from public.gig_milestones where id = (o.metadata ->> 'milestone_id')::uuid for update;
    select * into gq from public.gig_quotes where id = ms.quote_id;
    update public.gig_milestones set status = 'funded', funded_at = now(), order_id = o.id
     where id = ms.id and status = 'pending';
    link := '/gigs/quotes/' || gq.id;
    tt := jsonb_build_object('en', 'Milestone funded', 'fr', 'Jalon financé');
    bb := jsonb_build_object('en', 'The money is held safely until you approve the work. Receipt ' || receipt || '.',
                             'fr', 'L''argent est conservé en sécurité jusqu''à votre validation. Reçu ' || receipt || '.');
    perform public.notify_user(gq.worker_id, 'gig.funded',
      jsonb_build_object('en', 'Milestone funded: ' || ms.title, 'fr', 'Jalon financé : ' || ms.title),
      jsonb_build_object('en', 'The client has paid into escrow. You can start the work.', 'fr', 'Le client a payé. Vous pouvez commencer le travail.'),
      '/gigs/quotes/' || gq.id, jsonb_build_object('milestone_id', ms.id));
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
  elsif p.kind = 'gig_milestone' then
    insert into public.ledger_entries (order_id, account, direction, amount_minor, currency, memo)
    values (o.id, 'platform_escrow', 'credit', o.amount_minor, o.currency, 'gig escrow');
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

-- ------------------------------------------------------------ listings
create or replace function public.save_gig_listing(
  p_id uuid, p_title text, p_description text, p_category text, p_city text, p_price bigint, p_status text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user(); v uuid;
begin
  if p_status not in ('active','paused') then raise exception 'invalid_input' using errcode = 'P0001'; end if;
  if p_id is null then
    if (select count(*) from public.gig_listings where worker_id = me and deleted_at is null) >= 10 then
      raise exception 'rate_limited' using errcode = 'P0001'; end if;
    insert into public.gig_listings (worker_id, title, description, category, city, base_price_minor, status)
    values (me, btrim(p_title), coalesce(btrim(p_description), ''), p_category, nullif(btrim(p_city), ''), p_price, p_status)
    returning id into v;
    insert into public.user_personas (user_id, persona) values (me, 'worker') on conflict do nothing;
  else
    update public.gig_listings set title = btrim(p_title), description = coalesce(btrim(p_description), ''),
           category = p_category, city = nullif(btrim(p_city), ''), base_price_minor = p_price, status = p_status,
           updated_at = now()
     where id = p_id and worker_id = me and deleted_at is null returning id into v;
    if v is null then raise exception 'not_found' using errcode = 'P0001'; end if;
  end if;
  return v;
end;
$$;

create or replace function public.delete_gig_listing(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user();
begin
  update public.gig_listings set deleted_at = now(), status = 'paused'
   where id = p_id and worker_id = me and deleted_at is null;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
end;
$$;

create or replace function public.worker_rating(p_user uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('avg', coalesce(round(avg(rating)::numeric, 1), 0), 'count', count(*))
    from public.gig_reviews where reviewee_id = p_user;
$$;
revoke all on function public.worker_rating(uuid) from public, anon, authenticated;

create or replace function public.list_gigs(p_q text default null, p_category text default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := public.require_user(); q text := nullif(btrim(coalesce(p_q, '')), '');
begin
  return coalesce((select jsonb_agg(row_to_json(t)::jsonb order by t.created_at desc) from (
    select g.id, g.title, g.description, g.category, g.city, g.base_price_minor, g.currency, g.created_at,
           g.worker_id, public.person_json(g.worker_id) as worker, public.worker_rating(g.worker_id) as rating
      from public.gig_listings g
     where g.deleted_at is null and g.status = 'active' and not public.is_blocked_between(me, g.worker_id)
       and (p_category is null or g.category = p_category)
       and (q is null or g.title ilike '%' || q || '%' or g.description ilike '%' || q || '%' or g.city ilike '%' || q || '%')
     order by g.created_at desc limit 50) t), '[]'::jsonb);
end;
$$;

create or replace function public.get_gig(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := public.require_user(); res jsonb;
begin
  select row_to_json(t)::jsonb into res from (
    select g.id, g.title, g.description, g.category, g.city, g.base_price_minor, g.currency, g.status, g.created_at,
           g.worker_id, public.person_json(g.worker_id) as worker, public.worker_rating(g.worker_id) as rating,
           (select q.id from public.gig_quotes q where q.listing_id = g.id and q.client_id = me
               and q.status in ('requested','quoted','accepted') limit 1) as my_quote_id,
           coalesce((select jsonb_agg(jsonb_build_object('rating', r.rating, 'body', r.body, 'created_at', r.created_at,
                     'reviewer', public.person_json(r.reviewer_id)) order by r.created_at desc)
              from public.gig_reviews r where r.reviewee_id = g.worker_id), '[]'::jsonb) as reviews
      from public.gig_listings g
     where g.id = p_id and g.deleted_at is null and (g.status = 'active' or g.worker_id = me)
       and not public.is_blocked_between(me, g.worker_id)) t;
  return res;
end;
$$;

create or replace function public.my_gig_listings()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := public.require_user();
begin
  return coalesce((select jsonb_agg(row_to_json(t)::jsonb order by t.created_at desc) from (
    select g.id, g.title, g.description, g.category, g.city, g.base_price_minor, g.currency, g.status, g.created_at
      from public.gig_listings g where g.worker_id = me and g.deleted_at is null) t), '[]'::jsonb);
end;
$$;

-- ------------------------------------------------------------ quotes
create or replace function public.request_gig_quote(p_listing uuid, p_brief text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user(); g public.gig_listings; v uuid; nm text;
begin
  select * into g from public.gig_listings where id = p_listing and deleted_at is null and status = 'active';
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  if g.worker_id = me then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  if public.is_blocked_between(me, g.worker_id) then raise exception 'blocked' using errcode = 'P0001'; end if;
  if char_length(btrim(coalesce(p_brief, ''))) not between 10 and 2000 then raise exception 'invalid_input' using errcode = 'P0001'; end if;
  if (select count(*) from public.gig_quotes where client_id = me and created_at > now() - interval '1 day') >= 10 then
    raise exception 'rate_limited' using errcode = 'P0001'; end if;
  if exists (select 1 from public.gig_quotes where listing_id = p_listing and client_id = me and status in ('requested','quoted','accepted')) then
    raise exception 'already_applied' using errcode = 'P0001'; end if;
  insert into public.gig_quotes (listing_id, client_id, worker_id, brief, currency)
  values (p_listing, me, g.worker_id, btrim(p_brief), g.currency) returning id into v;
  select coalesce(nullif(btrim(full_name), ''), handle::text, 'Carrera') into nm from public.profiles where id = me;
  perform public.notify_user(g.worker_id, 'gig.quote_requested',
    jsonb_build_object('en', 'New quote request', 'fr', 'Nouvelle demande de devis'),
    jsonb_build_object('en', nm || ' asked for a quote: ' || g.title, 'fr', nm || ' demande un devis : ' || g.title),
    '/gigs/quotes/' || v, jsonb_build_object('quote_id', v));
  return v;
end;
$$;

-- p_milestones: [{"title": "...", "amount_minor": 10000}, ...] (1 to 5)
create or replace function public.submit_gig_quote(p_quote uuid, p_days int, p_note text, p_milestones jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user(); q public.gig_quotes; m jsonb; pos int := 0; total bigint := 0; amt bigint; ttl text;
begin
  select * into q from public.gig_quotes where id = p_quote and worker_id = me for update;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  if q.status not in ('requested','quoted') then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  if p_days is null or p_days not between 1 and 365 then raise exception 'invalid_input' using errcode = 'P0001'; end if;
  if jsonb_typeof(p_milestones) <> 'array' or jsonb_array_length(p_milestones) not between 1 and 5 then
    raise exception 'invalid_input' using errcode = 'P0001'; end if;
  delete from public.gig_milestones where quote_id = q.id;
  for m in select * from jsonb_array_elements(p_milestones) loop
    pos := pos + 1;
    ttl := btrim(coalesce(m ->> 'title', ''));
    amt := coalesce((m ->> 'amount_minor')::bigint, 0);
    if char_length(ttl) < 2 or amt < 500 then raise exception 'invalid_input' using errcode = 'P0001'; end if;
    insert into public.gig_milestones (quote_id, position, title, amount_minor) values (q.id, pos, ttl, amt);
    total := total + amt;
  end loop;
  update public.gig_quotes set status = 'quoted', total_minor = total, delivery_days = p_days,
         note = nullif(btrim(p_note), ''), quoted_at = now() where id = q.id;
  perform public.notify_user(q.client_id, 'gig.quoted',
    jsonb_build_object('en', 'You received a quote', 'fr', 'Vous avez reçu un devis'),
    jsonb_build_object('en', 'Total ' || total || ' XAF in ' || pos || ' milestone(s).', 'fr', 'Total ' || total || ' XAF en ' || pos || ' jalon(s).'),
    '/gigs/quotes/' || q.id, jsonb_build_object('quote_id', q.id));
end;
$$;

create or replace function public.respond_gig_quote(p_quote uuid, p_accept boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user(); q public.gig_quotes; ms record;
begin
  select * into q from public.gig_quotes where id = p_quote and client_id = me for update;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  if q.status <> 'quoted' then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  if p_accept then
    update public.gig_quotes set status = 'accepted', accepted_at = now() where id = q.id;
    update public.gig_milestones set status = 'pending' where quote_id = q.id;
    for ms in select * from public.gig_milestones where quote_id = q.id loop
      insert into public.products (code, kind, ref_id, name, price_minor, currency, active)
      values ('gig:' || ms.id, 'gig_milestone', ms.id,
              jsonb_build_object('en', 'Gig milestone ' || ms.position, 'fr', 'Jalon de mission ' || ms.position),
              ms.amount_minor, q.currency, true)
      on conflict (code) do update set price_minor = excluded.price_minor, active = true;
    end loop;
  else
    update public.gig_quotes set status = 'declined' where id = q.id;
  end if;
  perform public.notify_user(q.worker_id, 'gig.quote_response',
    jsonb_build_object('en', case when p_accept then 'Quote accepted' else 'Quote declined' end,
                       'fr', case when p_accept then 'Devis accepté' else 'Devis refusé' end),
    jsonb_build_object('en', case when p_accept then 'The client will fund the first milestone.' else 'The client declined your quote.' end,
                       'fr', case when p_accept then 'Le client va financer le premier jalon.' else 'Le client a refusé votre devis.' end),
    '/gigs/quotes/' || q.id, jsonb_build_object('quote_id', q.id));
end;
$$;

create or replace function public.cancel_gig_quote(p_quote uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user(); q public.gig_quotes; other uuid;
begin
  select * into q from public.gig_quotes where id = p_quote and (client_id = me or worker_id = me) for update;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  if q.status not in ('requested','quoted','accepted') then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  if exists (select 1 from public.gig_milestones where quote_id = q.id and status not in ('draft','pending')) then
    raise exception 'invalid_state' using errcode = 'P0001'; end if;
  update public.gig_quotes set status = 'cancelled' where id = q.id;
  update public.products set active = false where code in (select 'gig:' || id from public.gig_milestones where quote_id = q.id);
  other := case when q.client_id = me then q.worker_id else q.client_id end;
  perform public.notify_user(other, 'gig.cancelled',
    jsonb_build_object('en', 'Quote cancelled', 'fr', 'Devis annulé'),
    jsonb_build_object('en', 'The other party cancelled the quote.', 'fr', 'L''autre partie a annulé le devis.'),
    '/gigs/quotes/' || q.id, jsonb_build_object('quote_id', q.id));
end;
$$;

-- ------------------------------------------------------------ delivery and release
create or replace function public.deliver_gig_milestone(p_milestone uuid, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user(); ms public.gig_milestones; q public.gig_quotes;
begin
  select * into ms from public.gig_milestones where id = p_milestone for update;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  select * into q from public.gig_quotes where id = ms.quote_id;
  if q.worker_id <> me then raise exception 'forbidden' using errcode = '42501'; end if;
  if ms.status <> 'funded' then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  update public.gig_milestones set status = 'delivered', delivered_at = now(), delivery_note = nullif(btrim(p_note), '')
   where id = ms.id;
  perform public.notify_user(q.client_id, 'gig.delivered',
    jsonb_build_object('en', 'Work delivered: ' || ms.title, 'fr', 'Travail livré : ' || ms.title),
    jsonb_build_object('en', 'Review it and release the payment. It is released automatically after 7 days.',
                       'fr', 'Vérifiez-le et libérez le paiement. Il est libéré automatiquement après 7 jours.'),
    '/gigs/quotes/' || q.id, jsonb_build_object('milestone_id', ms.id));
end;
$$;

-- shared by the client, finance (dispute outcome) and the auto-release job
create or replace function public.do_release_milestone(p_milestone uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare ms public.gig_milestones; q public.gig_quotes; fee bigint; worker_share bigint; remaining int;
begin
  select * into ms from public.gig_milestones where id = p_milestone for update;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  if ms.status not in ('funded','delivered','disputed') or ms.order_id is null then
    raise exception 'invalid_state' using errcode = 'P0001'; end if;
  select * into q from public.gig_quotes where id = ms.quote_id for update;
  fee := (ms.amount_minor * public.gig_fee_bps()) / 10000;
  worker_share := ms.amount_minor - fee;
  update public.gig_milestones set status = 'released', released_at = now() where id = ms.id;
  insert into public.ledger_entries (order_id, account, direction, amount_minor, currency, memo)
  values (ms.order_id, 'platform_escrow', 'debit', ms.amount_minor, q.currency, 'gig release');
  insert into public.ledger_entries (order_id, account, direction, amount_minor, currency, memo)
  values (ms.order_id, 'instructor:' || q.worker_id, 'credit', worker_share, q.currency, 'gig milestone: ' || left(ms.title, 60));
  if fee > 0 then
    insert into public.ledger_entries (order_id, account, direction, amount_minor, currency, memo)
    values (ms.order_id, 'platform_revenue', 'credit', fee, q.currency, 'gig commission');
  end if;
  select count(*) into remaining from public.gig_milestones where quote_id = q.id and status <> 'released';
  if remaining = 0 then
    update public.gig_quotes set status = 'completed', completed_at = now() where id = q.id;
  end if;
  perform public.notify_user(q.worker_id, 'payment.gig_released',
    jsonb_build_object('en', 'Payment released: ' || ms.title, 'fr', 'Paiement libéré : ' || ms.title),
    jsonb_build_object('en', worker_share || ' XAF added to your earnings.', 'fr', worker_share || ' XAF ajoutés à vos revenus.'),
    '/studio/earnings', jsonb_build_object('milestone_id', ms.id, 'reason', p_reason));
end;
$$;
revoke all on function public.do_release_milestone(uuid, text) from public, anon, authenticated;

create or replace function public.release_gig_milestone(p_milestone uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user(); q public.gig_quotes;
begin
  select q2.* into q from public.gig_milestones m join public.gig_quotes q2 on q2.id = m.quote_id where m.id = p_milestone;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  if q.client_id <> me then raise exception 'forbidden' using errcode = '42501'; end if;
  if not exists (select 1 from public.gig_milestones where id = p_milestone and status in ('funded','delivered')) then
    raise exception 'invalid_state' using errcode = 'P0001'; end if;
  perform public.do_release_milestone(p_milestone, 'client');
end;
$$;

create or replace function public.dispute_gig_milestone(p_milestone uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user(); ms public.gig_milestones; q public.gig_quotes;
begin
  if char_length(btrim(coalesce(p_reason, ''))) < 10 then raise exception 'notes_required' using errcode = 'P0001'; end if;
  select * into ms from public.gig_milestones where id = p_milestone for update;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  select * into q from public.gig_quotes where id = ms.quote_id;
  if me not in (q.client_id, q.worker_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  if ms.status not in ('funded','delivered') then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  update public.gig_milestones set status = 'disputed', dispute_reason = left(btrim(p_reason), 2000) where id = ms.id;
  insert into public.reports (reporter_id, target_type, target_id, reason, details)
  values (me, 'gig_milestone', ms.id, 'other', left(btrim(p_reason), 2000)) on conflict do nothing;
  perform public.notify_user(case when me = q.client_id then q.worker_id else q.client_id end, 'gig.disputed',
    jsonb_build_object('en', 'Milestone disputed', 'fr', 'Jalon contesté'),
    jsonb_build_object('en', 'Our team will review it and decide.', 'fr', 'Notre équipe va l''examiner et décider.'),
    '/gigs/quotes/' || q.id, jsonb_build_object('milestone_id', ms.id));
end;
$$;

-- finance/admin decide a disputed milestone: release to the worker or refund the client
create or replace function public.resolve_gig_dispute(p_milestone uuid, p_action text, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare ms public.gig_milestones; q public.gig_quotes;
begin
  if not public.is_finance() then raise exception 'forbidden' using errcode = '42501'; end if;
  if coalesce(btrim(p_note), '') = '' then raise exception 'notes_required' using errcode = 'P0001'; end if;
  select * into ms from public.gig_milestones where id = p_milestone for update;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  if ms.status <> 'disputed' then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  select * into q from public.gig_quotes where id = ms.quote_id;
  if p_action = 'release' then
    perform public.do_release_milestone(ms.id, 'dispute');
  elsif p_action = 'refund' then
    update public.gig_milestones set status = 'refunded' where id = ms.id;
    update public.orders set status = 'refunded' where id = ms.order_id;
    insert into public.ledger_entries (order_id, account, direction, amount_minor, currency, memo)
    values (ms.order_id, 'platform_escrow', 'debit', ms.amount_minor, q.currency, 'gig refund');
    insert into public.ledger_entries (order_id, account, direction, amount_minor, currency, memo)
    values (ms.order_id, 'platform_cash', 'credit', ms.amount_minor, q.currency, 'gig refund to client');
    if not exists (select 1 from public.gig_milestones where quote_id = q.id and status not in ('released','refunded')) then
      update public.gig_quotes set status = 'completed', completed_at = now() where id = q.id;
    end if;
    perform public.notify_user(q.client_id, 'payment.gig_refunded',
      jsonb_build_object('en', 'Milestone refunded', 'fr', 'Jalon remboursé'),
      jsonb_build_object('en', 'Finance will send the refund to your mobile money account.', 'fr', 'La finance enverra le remboursement sur votre compte mobile money.'),
      '/gigs/quotes/' || q.id, jsonb_build_object('milestone_id', ms.id));
  else
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  perform public.write_audit_log('gig.dispute_' || p_action, 'gig_milestone', ms.id, jsonb_build_object('status', ms.status),
    jsonb_build_object('action', p_action, 'note', left(btrim(p_note), 500), 'amount_minor', ms.amount_minor));
  perform public.notify_user(q.worker_id, 'gig.dispute_resolved',
    jsonb_build_object('en', 'Dispute resolved', 'fr', 'Litige résolu'),
    jsonb_build_object('en', 'Decision: ' || p_action || '.', 'fr', 'Décision : ' || case p_action when 'release' then 'paiement libéré' else 'remboursement' end || '.'),
    '/gigs/quotes/' || q.id, jsonb_build_object('milestone_id', ms.id));
end;
$$;

create or replace function public.list_gig_disputes()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_finance() then raise exception 'forbidden' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(row_to_json(t)::jsonb order by t.delivered_at nulls last) from (
    select m.id, m.title, m.amount_minor, q.currency, m.dispute_reason, m.delivery_note, m.delivered_at, q.id as quote_id,
           q.brief, public.person_json(q.client_id) as client, public.person_json(q.worker_id) as worker
      from public.gig_milestones m join public.gig_quotes q on q.id = m.quote_id where m.status = 'disputed') t), '[]'::jsonb);
end;
$$;

-- delivered work nobody reviewed for 7 days is released to the worker
create or replace function public.auto_release_gig_milestones()
returns int language plpgsql security definer set search_path = '' as $$
declare r record; n int := 0;
begin
  for r in select id from public.gig_milestones where status = 'delivered' and delivered_at < now() - interval '7 days' loop
    perform public.do_release_milestone(r.id, 'auto');
    n := n + 1;
  end loop;
  return n;
end;
$$;
revoke all on function public.auto_release_gig_milestones() from public, anon, authenticated;
select cron.schedule('gig-auto-release', '10 * * * *', $$select public.auto_release_gig_milestones()$$);

-- ------------------------------------------------------------ reviews
create or replace function public.leave_gig_review(p_quote uuid, p_rating int, p_body text)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user(); q public.gig_quotes; other uuid;
begin
  if p_rating not between 1 and 5 then raise exception 'invalid_input' using errcode = 'P0001'; end if;
  select * into q from public.gig_quotes where id = p_quote and (client_id = me or worker_id = me);
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.gig_milestones where quote_id = q.id and status = 'released') then
    raise exception 'invalid_state' using errcode = 'P0001'; end if;
  other := case when q.client_id = me then q.worker_id else q.client_id end;
  begin
    insert into public.gig_reviews (quote_id, reviewer_id, reviewee_id, rating, body)
    values (q.id, me, other, p_rating, coalesce(left(btrim(p_body), 1000), ''));
  exception when unique_violation then
    raise exception 'already_applied' using errcode = 'P0001';
  end;
  perform public.notify_user(other, 'gig.reviewed',
    jsonb_build_object('en', 'You received a review', 'fr', 'Vous avez reçu un avis'),
    jsonb_build_object('en', p_rating || ' / 5', 'fr', p_rating || ' / 5'),
    '/gigs/quotes/' || q.id, jsonb_build_object('quote_id', q.id));
end;
$$;

-- ------------------------------------------------------------ reads
create or replace function public.my_gig_quotes()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := public.require_user();
begin
  return coalesce((select jsonb_agg(row_to_json(t)::jsonb order by t.created_at desc) from (
    select q.id, q.status, q.total_minor, q.currency, q.created_at, g.title as listing_title,
           (q.client_id = me) as i_am_client,
           public.person_json(case when q.client_id = me then q.worker_id else q.client_id end) as other
      from public.gig_quotes q join public.gig_listings g on g.id = q.listing_id
     where q.client_id = me or q.worker_id = me order by q.created_at desc limit 100) t), '[]'::jsonb);
end;
$$;

create or replace function public.get_gig_quote(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := public.require_user(); res jsonb;
begin
  select row_to_json(t)::jsonb into res from (
    select q.id, q.status, q.brief, q.total_minor, q.currency, q.delivery_days, q.note, q.created_at, q.quoted_at,
           q.listing_id, g.title as listing_title, q.client_id, q.worker_id,
           (q.client_id = me) as i_am_client,
           public.person_json(q.client_id) as client, public.person_json(q.worker_id) as worker,
           coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'position', m.position, 'title', m.title,
                     'amount_minor', m.amount_minor, 'status', m.status, 'delivery_note', m.delivery_note,
                     'dispute_reason', m.dispute_reason, 'delivered_at', m.delivered_at, 'product_id',
                     (select p.id from public.products p where p.code = 'gig:' || m.id and p.active)) order by m.position)
              from public.gig_milestones m where m.quote_id = q.id), '[]'::jsonb) as milestones,
           coalesce((select jsonb_agg(jsonb_build_object('reviewer_id', r.reviewer_id, 'rating', r.rating, 'body', r.body))
              from public.gig_reviews r where r.quote_id = q.id), '[]'::jsonb) as reviews
      from public.gig_quotes q join public.gig_listings g on g.id = q.listing_id
     where q.id = p_id and (q.client_id = me or q.worker_id = me)) t;
  return res;
end;
$$;

-- ------------------------------------------------------------ grants
do $$
declare f text;
begin
  foreach f in array array[
    'save_gig_listing(uuid,text,text,text,text,bigint,text)','delete_gig_listing(uuid)',
    'list_gigs(text,text)','get_gig(uuid)','my_gig_listings()','request_gig_quote(uuid,text)',
    'submit_gig_quote(uuid,int,text,jsonb)','respond_gig_quote(uuid,boolean)','cancel_gig_quote(uuid)',
    'deliver_gig_milestone(uuid,text)','release_gig_milestone(uuid)','dispute_gig_milestone(uuid,text)',
    'resolve_gig_dispute(uuid,text,text)','list_gig_disputes()','leave_gig_review(uuid,int,text)',
    'my_gig_quotes()','get_gig_quote(uuid)']
  loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
