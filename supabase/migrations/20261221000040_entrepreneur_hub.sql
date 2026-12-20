-- 0040: Entrepreneur Hub (Phase 13): resource library, funding database, startup showcase,
-- co-founder finder and investor introductions. Content (resources, funding) is curated by platform
-- staff; nothing is seeded except a few original starter guides.

create or replace function public.can_curate() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_platform('admin') or public.is_platform('moderator');
$$;
revoke all on function public.can_curate() from public, anon;
grant execute on function public.can_curate() to authenticated;

-- ------------------------------------------------------------------ tables
create table public.hub_resources (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{2,80}$'),
  kind text not null check (kind in ('guide','template','tool')),
  title jsonb not null check (title ? 'en' and title ? 'fr'),
  summary jsonb not null check (summary ? 'en' and summary ? 'fr'),
  body jsonb not null check (body ? 'en' and body ? 'fr'),
  tags text[] not null default '{}' check (cardinality(tags) <= 8),
  published boolean not null default false,
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index hub_resources_pub_idx on public.hub_resources (published, created_at desc);
alter table public.hub_resources enable row level security;

create table public.funding_opportunities (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('grant','competition','investor','loan','accelerator')),
  organization text not null check (char_length(btrim(organization)) between 2 and 160),
  title jsonb not null check (title ? 'en' and title ? 'fr'),
  description jsonb not null check (description ? 'en' and description ? 'fr'),
  amount_min_minor bigint check (amount_min_minor >= 0),
  amount_max_minor bigint check (amount_max_minor >= 0),
  currency char(3) not null default 'XAF',
  deadline date,
  link text not null check (link ~ '^https://'),
  sectors text[] not null default '{}' check (cardinality(sectors) <= 10),
  verified_on date not null default current_date,
  published boolean not null default false,
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now(),
  check (amount_max_minor is null or amount_min_minor is null or amount_max_minor >= amount_min_minor)
);
create index funding_pub_idx on public.funding_opportunities (published, deadline);
alter table public.funding_opportunities enable row level security;

create table public.startups (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,60}$'),
  name text not null check (char_length(btrim(name)) between 2 and 80),
  tagline text not null check (char_length(btrim(tagline)) between 5 and 140),
  description text not null default '' check (char_length(description) <= 4000),
  stage text not null check (stage in ('idea','mvp','launched','growing')),
  sector text check (char_length(sector) <= 60),
  city text check (char_length(city) <= 80),
  website text check (website ~ '^https://'),
  looking_for text[] not null default '{}' check (looking_for <@ array['cofounder','funding','mentor','customers']),
  status text not null default 'published' check (status in ('published','hidden')),
  hidden_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index startups_status_idx on public.startups (status, created_at desc);
create index startups_owner_idx on public.startups (owner_id);
alter table public.startups enable row level security;

create table public.cofounder_profiles (
  user_id uuid primary key references auth.users on delete cascade,
  headline text not null check (char_length(btrim(headline)) between 3 and 140),
  bio text not null default '' check (char_length(bio) <= 2000),
  skills text[] not null default '{}' check (cardinality(skills) <= 10),
  sector text check (char_length(sector) <= 60),
  commitment text not null check (commitment in ('full_time','part_time','weekends')),
  active boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.cofounder_profiles enable row level security;

create table public.investor_profiles (
  user_id uuid primary key references auth.users on delete cascade,
  firm text not null check (char_length(btrim(firm)) between 2 and 120),
  bio text not null default '' check (char_length(bio) <= 2000),
  ticket_min_minor bigint check (ticket_min_minor >= 0),
  ticket_max_minor bigint check (ticket_max_minor >= 0),
  currency char(3) not null default 'XAF',
  sectors text[] not null default '{}' check (cardinality(sectors) <= 10),
  stages text[] not null default '{}' check (stages <@ array['idea','mvp','launched','growing']),
  website text check (website ~ '^https://'),
  verification text not null default 'pending' check (verification in ('pending','verified','rejected')),
  decided_by uuid references auth.users on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  check (ticket_max_minor is null or ticket_min_minor is null or ticket_max_minor >= ticket_min_minor)
);
alter table public.investor_profiles enable row level security;

create table public.intros (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('cofounder','investor')),
  from_user uuid not null references auth.users on delete cascade,
  to_user uuid not null references auth.users on delete cascade,
  startup_id uuid references public.startups on delete set null,
  message text not null check (char_length(btrim(message)) between 10 and 1500),
  status text not null default 'pending' check (status in ('pending','accepted','declined')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  check (from_user <> to_user)
);
create unique index intros_open_idx on public.intros (kind, from_user, to_user) where status = 'pending';
create index intros_to_idx on public.intros (to_user, status);
create index intros_from_idx on public.intros (from_user, created_at desc);
alter table public.intros enable row level security;

-- ---------------------------------------------------------------------- RLS
revoke all on public.hub_resources, public.funding_opportunities, public.startups, public.cofounder_profiles,
  public.investor_profiles, public.intros from anon, authenticated;
grant select on public.hub_resources to anon, authenticated;
grant select on public.funding_opportunities, public.startups, public.cofounder_profiles,
  public.investor_profiles, public.intros to authenticated;

create policy hub_resources_read on public.hub_resources for select to anon, authenticated using (published);
create policy hub_resources_curator on public.hub_resources for select to authenticated using (public.can_curate());
create policy funding_read on public.funding_opportunities for select to authenticated
  using (published and (deadline is null or deadline >= current_date - 30));
create policy funding_curator on public.funding_opportunities for select to authenticated using (public.can_curate());
create policy startups_read on public.startups for select to authenticated
  using (status = 'published' or owner_id = (select auth.uid()) or public.can_curate());
create policy cofounders_read on public.cofounder_profiles for select to authenticated
  using (active or user_id = (select auth.uid()));
create policy investors_read on public.investor_profiles for select to authenticated
  using (verification = 'verified' or user_id = (select auth.uid()) or public.can_curate());
create policy intros_read on public.intros for select to authenticated
  using (from_user = (select auth.uid()) or to_user = (select auth.uid()));

alter table public.reports drop constraint reports_target_type_check;
alter table public.reports add constraint reports_target_type_check
  check (target_type in ('job','user','org','course','message','review','post','comment','question','answer','gig_milestone','startup'));

-- ------------------------------------------------------------ curator writes
create or replace function public.admin_save_resource(
  p_id uuid, p_slug text, p_kind text, p_title jsonb, p_summary jsonb, p_body jsonb, p_tags text[], p_published boolean)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  if not public.can_curate() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_id is null then
    insert into public.hub_resources (slug, kind, title, summary, body, tags, published, created_by)
    values (lower(btrim(p_slug)), p_kind, p_title, p_summary, p_body, coalesce(p_tags, '{}'), p_published, auth.uid())
    returning id into v;
  else
    update public.hub_resources set slug = lower(btrim(p_slug)), kind = p_kind, title = p_title, summary = p_summary,
           body = p_body, tags = coalesce(p_tags, '{}'), published = p_published, updated_at = now()
     where id = p_id returning id into v;
    if v is null then raise exception 'not_found' using errcode = 'P0001'; end if;
  end if;
  perform public.write_audit_log('hub.resource_saved', 'hub_resource', v, null, jsonb_build_object('published', p_published));
  return v;
end;
$$;

create or replace function public.admin_save_funding(
  p_id uuid, p_kind text, p_org text, p_title jsonb, p_desc jsonb, p_min bigint, p_max bigint,
  p_currency text, p_deadline date, p_link text, p_sectors text[], p_published boolean)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  if not public.can_curate() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_id is null then
    insert into public.funding_opportunities (kind, organization, title, description, amount_min_minor, amount_max_minor,
      currency, deadline, link, sectors, published, created_by)
    values (p_kind, btrim(p_org), p_title, p_desc, p_min, p_max, coalesce(p_currency, 'XAF'), p_deadline, btrim(p_link),
            coalesce(p_sectors, '{}'), p_published, auth.uid())
    returning id into v;
  else
    update public.funding_opportunities set kind = p_kind, organization = btrim(p_org), title = p_title, description = p_desc,
           amount_min_minor = p_min, amount_max_minor = p_max, currency = coalesce(p_currency, 'XAF'), deadline = p_deadline,
           link = btrim(p_link), sectors = coalesce(p_sectors, '{}'), published = p_published, verified_on = current_date
     where id = p_id returning id into v;
    if v is null then raise exception 'not_found' using errcode = 'P0001'; end if;
  end if;
  perform public.write_audit_log('hub.funding_saved', 'funding_opportunity', v, null, jsonb_build_object('published', p_published));
  return v;
end;
$$;

create or replace function public.admin_set_startup_status(p_id uuid, p_status text, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_curate() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_status not in ('published','hidden') then raise exception 'invalid_input' using errcode = 'P0001'; end if;
  update public.startups set status = p_status, hidden_reason = case when p_status = 'hidden' then left(btrim(p_reason), 500) end
   where id = p_id;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  perform public.write_audit_log('hub.startup_' || p_status, 'startup', p_id, null, jsonb_build_object('reason', left(btrim(p_reason), 500)));
end;
$$;

create or replace function public.admin_list_investor_applications()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_curate() then raise exception 'forbidden' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(row_to_json(t)::jsonb order by t.created_at) from (
    select i.user_id as id, i.firm, i.bio, i.website, i.sectors, i.stages, i.ticket_min_minor, i.ticket_max_minor,
           i.currency, i.verification, i.created_at, public.person_json(i.user_id) as person
      from public.investor_profiles i where i.verification = 'pending') t), '[]'::jsonb);
end;
$$;

create or replace function public.admin_decide_investor(p_user uuid, p_verify boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_curate() then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.investor_profiles set verification = case when p_verify then 'verified' else 'rejected' end,
         decided_by = auth.uid(), decided_at = now() where user_id = p_user;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  perform public.write_audit_log('hub.investor_' || case when p_verify then 'verified' else 'rejected' end,
    'investor_profile', p_user, null, null);
  perform public.notify_user(p_user, 'hub.investor_decision',
    jsonb_build_object('en', case when p_verify then 'Investor profile verified' else 'Investor profile not approved' end,
                       'fr', case when p_verify then 'Profil investisseur vérifié' else 'Profil investisseur non approuvé' end),
    jsonb_build_object('en', case when p_verify then 'Founders can now send you introduction requests.' else 'Contact support if you think this is a mistake.' end,
                       'fr', case when p_verify then 'Les fondateurs peuvent maintenant vous envoyer des demandes de mise en relation.' else 'Contactez le support si vous pensez à une erreur.' end),
    '/hub/investors', '{}'::jsonb);
end;
$$;

-- ------------------------------------------------------------ startups
create or replace function public.save_startup(
  p_id uuid, p_name text, p_tagline text, p_description text, p_stage text, p_sector text, p_city text,
  p_website text, p_looking text[])
returns text language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user(); base text; s text; n int := 0; v text;
begin
  if p_id is null then
    if (select count(*) from public.startups where owner_id = me) >= 3 then raise exception 'rate_limited' using errcode = 'P0001'; end if;
    base := trim(both '-' from regexp_replace(lower(extensions.unaccent(btrim(coalesce(p_name, '')))), '[^a-z0-9]+', '-', 'g'));
    if char_length(base) < 2 then base := 'startup'; end if;
    s := left(base, 50);
    while exists (select 1 from public.startups where slug = s) loop n := n + 1; s := left(base, 50) || '-' || n; end loop;
    insert into public.startups (owner_id, slug, name, tagline, description, stage, sector, city, website, looking_for)
    values (me, s, btrim(p_name), btrim(p_tagline), coalesce(btrim(p_description), ''), p_stage, nullif(btrim(p_sector), ''),
            nullif(btrim(p_city), ''), nullif(btrim(p_website), ''), coalesce(p_looking, '{}'))
    returning slug into v;
    insert into public.user_personas (user_id, persona) values (me, 'entrepreneur') on conflict do nothing;
  else
    update public.startups set name = btrim(p_name), tagline = btrim(p_tagline), description = coalesce(btrim(p_description), ''),
           stage = p_stage, sector = nullif(btrim(p_sector), ''), city = nullif(btrim(p_city), ''),
           website = nullif(btrim(p_website), ''), looking_for = coalesce(p_looking, '{}'), updated_at = now()
     where id = p_id and owner_id = me returning slug into v;
    if v is null then raise exception 'not_found' using errcode = 'P0001'; end if;
  end if;
  return v;
end;
$$;

create or replace function public.delete_startup(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user();
begin
  delete from public.startups where id = p_id and owner_id = me;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
end;
$$;

create or replace function public.list_startups(p_q text default null, p_stage text default null, p_looking text default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := public.require_user(); q text := nullif(btrim(coalesce(p_q, '')), '');
begin
  return coalesce((select jsonb_agg(row_to_json(t)::jsonb order by t.created_at desc) from (
    select s.id, s.slug, s.name, s.tagline, s.stage, s.sector, s.city, s.looking_for, s.created_at,
           public.person_json(s.owner_id) as owner
      from public.startups s
     where s.status = 'published' and not public.is_blocked_between(me, s.owner_id)
       and (p_stage is null or s.stage = p_stage) and (p_looking is null or p_looking = any (s.looking_for))
       and (q is null or s.name ilike '%' || q || '%' or s.tagline ilike '%' || q || '%' or s.sector ilike '%' || q || '%')
     order by s.created_at desc limit 60) t), '[]'::jsonb);
end;
$$;

create or replace function public.get_startup(p_slug text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := public.require_user(); res jsonb;
begin
  select row_to_json(t)::jsonb into res from (
    select s.id, s.slug, s.name, s.tagline, s.description, s.stage, s.sector, s.city, s.website, s.looking_for,
           s.status, s.owner_id, public.person_json(s.owner_id) as owner, s.created_at
      from public.startups s
     where s.slug = p_slug and (s.status = 'published' or s.owner_id = me or public.can_curate())
       and not public.is_blocked_between(me, s.owner_id)) t;
  return res;
end;
$$;

create or replace function public.my_startups()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := public.require_user();
begin
  return coalesce((select jsonb_agg(row_to_json(t)::jsonb order by t.created_at desc) from (
    select s.id, s.slug, s.name, s.tagline, s.description, s.stage, s.sector, s.city, s.website, s.looking_for,
           s.status, s.hidden_reason, s.created_at from public.startups s where s.owner_id = me) t), '[]'::jsonb);
end;
$$;

-- ------------------------------------------------------------ co-founders
create or replace function public.save_cofounder_profile(
  p_headline text, p_bio text, p_skills text[], p_sector text, p_commitment text, p_active boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user();
begin
  insert into public.cofounder_profiles (user_id, headline, bio, skills, sector, commitment, active)
  values (me, btrim(p_headline), coalesce(btrim(p_bio), ''), coalesce(p_skills, '{}'), nullif(btrim(p_sector), ''), p_commitment, coalesce(p_active, true))
  on conflict (user_id) do update set headline = excluded.headline, bio = excluded.bio, skills = excluded.skills,
    sector = excluded.sector, commitment = excluded.commitment, active = excluded.active, updated_at = now();
  insert into public.user_personas (user_id, persona) values (me, 'entrepreneur') on conflict do nothing;
end;
$$;

create or replace function public.list_cofounders(p_q text default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := public.require_user(); q text := nullif(btrim(coalesce(p_q, '')), '');
begin
  return coalesce((select jsonb_agg(row_to_json(t)::jsonb order by t.updated_at desc) from (
    select c.user_id as id, public.person_json(c.user_id) ->> 'name' as name, c.headline, c.bio, c.skills, c.sector,
           c.commitment, c.updated_at
      from public.cofounder_profiles c
     where c.active and c.user_id <> me and not public.is_blocked_between(me, c.user_id)
       and (q is null or c.headline ilike '%' || q || '%' or c.bio ilike '%' || q || '%' or c.sector ilike '%' || q || '%'
            or exists (select 1 from unnest(c.skills) k where k ilike '%' || q || '%'))
     limit 50) t), '[]'::jsonb);
end;
$$;

create or replace function public.my_cofounder_profile()
returns jsonb language sql stable security definer set search_path = '' as $$
  select to_jsonb(c) - 'updated_at' from public.cofounder_profiles c where c.user_id = auth.uid();
$$;

-- ------------------------------------------------------------ investors
create or replace function public.apply_investor(
  p_firm text, p_bio text, p_min bigint, p_max bigint, p_sectors text[], p_stages text[], p_website text)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user();
begin
  insert into public.investor_profiles (user_id, firm, bio, ticket_min_minor, ticket_max_minor, sectors, stages, website)
  values (me, btrim(p_firm), coalesce(btrim(p_bio), ''), p_min, p_max, coalesce(p_sectors, '{}'), coalesce(p_stages, '{}'), nullif(btrim(p_website), ''))
  on conflict (user_id) do update set firm = excluded.firm, bio = excluded.bio, ticket_min_minor = excluded.ticket_min_minor,
    ticket_max_minor = excluded.ticket_max_minor, sectors = excluded.sectors, stages = excluded.stages, website = excluded.website,
    verification = case when public.investor_profiles.verification = 'verified' then 'verified' else 'pending' end;
end;
$$;

create or replace function public.list_investors()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := public.require_user();
begin
  return coalesce((select jsonb_agg(row_to_json(t)::jsonb order by t.firm) from (
    select i.user_id as id, i.firm, i.bio, i.sectors, i.stages, i.ticket_min_minor, i.ticket_max_minor, i.currency, i.website
      from public.investor_profiles i
     where i.verification = 'verified' and i.user_id <> me and not public.is_blocked_between(me, i.user_id)) t), '[]'::jsonb);
end;
$$;

create or replace function public.my_investor_profile()
returns jsonb language sql stable security definer set search_path = '' as $$
  select to_jsonb(i) - 'decided_by' - 'decided_at' from public.investor_profiles i where i.user_id = auth.uid();
$$;

-- ------------------------------------------------------------ introductions
create or replace function public.send_intro(p_kind text, p_to uuid, p_startup uuid, p_message text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user(); v uuid; nm text;
begin
  if p_to = me then raise exception 'invalid_input' using errcode = 'P0001'; end if;
  if public.is_blocked_between(me, p_to) then raise exception 'blocked' using errcode = 'P0001'; end if;
  if char_length(btrim(coalesce(p_message, ''))) not between 10 and 1500 then raise exception 'invalid_input' using errcode = 'P0001'; end if;
  if (select count(*) from public.intros where from_user = me and created_at > now() - interval '1 day') >= 10 then
    raise exception 'rate_limited' using errcode = 'P0001'; end if;
  if p_kind = 'investor' then
    if not exists (select 1 from public.investor_profiles where user_id = p_to and verification = 'verified') then
      raise exception 'not_found' using errcode = 'P0001'; end if;
    if p_startup is null or not exists (select 1 from public.startups where id = p_startup and owner_id = me and status = 'published') then
      raise exception 'forbidden' using errcode = '42501'; end if;
  elsif p_kind = 'cofounder' then
    if not exists (select 1 from public.cofounder_profiles where user_id = p_to and active) then
      raise exception 'not_found' using errcode = 'P0001'; end if;
    if p_startup is not null and not exists (select 1 from public.startups where id = p_startup and owner_id = me) then
      raise exception 'forbidden' using errcode = '42501'; end if;
  else
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  begin
    insert into public.intros (kind, from_user, to_user, startup_id, message)
    values (p_kind, me, p_to, p_startup, btrim(p_message)) returning id into v;
  exception when unique_violation then
    raise exception 'already_invited' using errcode = 'P0001';
  end;
  select coalesce(nullif(btrim(full_name), ''), handle::text, 'Carrera') into nm from public.profiles where id = me;
  perform public.notify_user(p_to, 'hub.intro_request',
    jsonb_build_object('en', 'New introduction request', 'fr', 'Nouvelle demande de mise en relation'),
    jsonb_build_object('en', nm || ' would like to get in touch.', 'fr', nm || ' souhaite vous contacter.'),
    '/hub/intros', jsonb_build_object('intro_id', v));
  return v;
end;
$$;

create or replace function public.respond_intro(p_id uuid, p_accept boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user(); i public.intros; nm text;
begin
  select * into i from public.intros where id = p_id and to_user = me and status = 'pending' for update;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  update public.intros set status = case when p_accept then 'accepted' else 'declined' end, responded_at = now() where id = i.id;
  select coalesce(nullif(btrim(full_name), ''), handle::text, 'Carrera') into nm from public.profiles where id = me;
  perform public.notify_user(i.from_user, 'hub.intro_response',
    jsonb_build_object('en', case when p_accept then 'Introduction accepted' else 'Introduction declined' end,
                       'fr', case when p_accept then 'Mise en relation acceptée' else 'Mise en relation refusée' end),
    jsonb_build_object('en', case when p_accept then nm || ' accepted. You can now message each other.' else nm || ' declined your request.' end,
                       'fr', case when p_accept then nm || ' a accepté. Vous pouvez maintenant vous écrire.' else nm || ' a refusé votre demande.' end),
    '/hub/intros', jsonb_build_object('intro_id', i.id));
end;
$$;

create or replace function public.my_intros()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := public.require_user();
begin
  return coalesce((select jsonb_agg(row_to_json(t)::jsonb order by t.created_at desc) from (
    select i.id, i.kind, i.status, i.message, i.created_at, (i.to_user = me) as incoming,
           public.person_json(case when i.to_user = me then i.from_user else i.to_user end) as other,
           (select s.name from public.startups s where s.id = i.startup_id) as startup_name
      from public.intros i where i.from_user = me or i.to_user = me order by i.created_at desc limit 100) t), '[]'::jsonb);
end;
$$;

-- accepted introductions unlock messaging
create or replace function public.can_message(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select a <> b and not public.is_blocked_between(a, b) and (
    exists (
      select 1 from public.applications ap
        join public.jobs j on j.id = ap.job_id
        join public.organization_members m on m.org_id = j.org_id and m.accepted_at is not null
                                           and m.role in ('owner','admin','recruiter')
       where (ap.applicant_id = a and m.user_id = b) or (ap.applicant_id = b and m.user_id = a))
    or exists (
      select 1 from public.talent_invites ti
        join public.organization_members m on m.org_id = ti.org_id and m.accepted_at is not null
                                           and m.role in ('owner','admin','recruiter')
       where (ti.user_id = a and m.user_id = b) or (ti.user_id = b and m.user_id = a))
    or exists (
      select 1 from public.connections c
       where c.status = 'accepted'
         and ((c.requester_id = a and c.addressee_id = b) or (c.requester_id = b and c.addressee_id = a)))
    or exists (
      select 1 from public.mentorship_sessions s
       where s.status in ('confirmed','completed')
         and ((s.mentor_id = a and s.mentee_id = b) or (s.mentor_id = b and s.mentee_id = a)))
    or exists (
      select 1 from public.intros i
       where i.status = 'accepted'
         and ((i.from_user = a and i.to_user = b) or (i.from_user = b and i.to_user = a)))
    or exists (
      select 1 from public.gig_quotes g
       where g.status in ('quoted','accepted','completed')
         and ((g.client_id = a and g.worker_id = b) or (g.client_id = b and g.worker_id = a)))
  );
$$;

-- reports may target startups too
create or replace function public.report_content(p_type text, p_id uuid, p_reason text, p_details text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user(); snippet text;
begin
  if p_type not in ('post','comment','question','answer','startup') then
    raise exception 'invalid_input' using errcode = 'P0001'; end if;
  if (select count(*) from public.reports where reporter_id = me and created_at > now() - interval '1 day') >= 10 then
    raise exception 'report_limit' using errcode = 'P0001'; end if;
  snippet := case p_type
    when 'post' then (select left(body, 500) from public.posts where id = p_id)
    when 'comment' then (select left(body, 500) from public.post_comments where id = p_id)
    when 'question' then (select left(title || ' ' || body, 500) from public.questions where id = p_id)
    when 'startup' then (select left(name || ' ' || tagline, 500) from public.startups where id = p_id)
    else (select left(body, 500) from public.answers where id = p_id) end;
  if snippet is null then raise exception 'not_found' using errcode = 'P0001'; end if;
  begin
    insert into public.reports (reporter_id, target_type, target_id, reason, details)
    values (me, p_type, p_id, p_reason,
            left(coalesce(nullif(btrim(p_details), '') || E'\n', '') || 'Content: ' || snippet, 2000));
  exception when unique_violation then
    raise exception 'already_reported' using errcode = 'P0001';
  end;
end;
$$;

-- ------------------------------------------------------------ starter guides (original content)
insert into public.hub_resources (slug, kind, title, summary, body, tags, published) values
('validate-your-idea', 'guide',
 '{"en":"Validate your idea in one week","fr":"Valider votre idée en une semaine"}',
 '{"en":"Test whether people will really pay before you build anything.","fr":"Vérifiez que des gens paieront vraiment avant de construire quoi que ce soit."}',
 '{"en":"1. Write the problem in one sentence: who has it, and what does it cost them today?\n\n2. Talk to 10 people who have the problem. Ask how they solve it now, what they pay, and what annoys them. Do not pitch your idea yet.\n\n3. Offer a simple version (a message, a form, a manual service) to 3 of them. If nobody will pay, commit time or give a deposit, the idea needs to change.\n\n4. Write down what you learned and decide: continue, change the idea, or stop. Stopping early is a success when the evidence says so.",
   "fr":"1. Écrivez le problème en une phrase : qui l''a, et que lui coûte-t-il aujourd''hui ?\n\n2. Parlez à 10 personnes concernées. Demandez comment elles le résolvent, ce qu''elles paient et ce qui les agace. Ne présentez pas encore votre idée.\n\n3. Proposez une version simple (un message, un formulaire, un service manuel) à 3 d''entre elles. Si personne ne paie, ne s''engage ou ne verse un acompte, l''idée doit changer.\n\n4. Notez ce que vous avez appris et décidez : continuer, changer d''idée ou arrêter. Arrêter tôt est une réussite quand les faits le disent."}',
 '{validation,customers}', true),
('price-your-offer', 'guide',
 '{"en":"Pricing your product or service","fr":"Fixer le prix de votre produit ou service"}',
 '{"en":"A simple method to set a price that covers your costs and respects your customers.","fr":"Une méthode simple pour fixer un prix qui couvre vos coûts et respecte vos clients."}',
 '{"en":"1. List every cost for one unit: materials, transport, time (pay yourself), mobile money fees, and a share of fixed costs.\n\n2. Add the margin you need to survive slow months, usually 20 to 40 percent.\n\n3. Compare with what customers already pay for the alternatives. You can be cheaper, equal or better, but know which one.\n\n4. Test the price with five customers. If everyone accepts immediately, you may be too cheap. If nobody does, check value before cutting price.\n\n5. Review your price every quarter.",
   "fr":"1. Listez tous les coûts d''une unité : matières, transport, temps (payez-vous), frais de mobile money et une part des coûts fixes.\n\n2. Ajoutez la marge nécessaire pour passer les mois creux, souvent 20 à 40 %.\n\n3. Comparez avec ce que les clients paient déjà pour les alternatives. Vous pouvez être moins cher, égal ou meilleur, mais sachez lequel.\n\n4. Testez le prix auprès de cinq clients. Si tous acceptent tout de suite, vous êtes peut-être trop bas. Si personne n''accepte, vérifiez la valeur avant de baisser le prix.\n\n5. Révisez votre prix chaque trimestre."}',
 '{pricing,finance}', true),
('one-page-business-plan', 'template',
 '{"en":"One-page business plan template","fr":"Modèle de plan d''affaires en une page"}',
 '{"en":"Fill in these nine boxes to explain your business to a partner, a bank or an investor.","fr":"Remplissez ces neuf cases pour présenter votre activité à un partenaire, une banque ou un investisseur."}',
 '{"en":"Problem: who suffers, and how?\nCustomers: who exactly will buy first?\nSolution: what do you offer, in one sentence?\nPrice and revenue: how much, how often, how many customers?\nCosts: monthly fixed costs and cost per unit.\nChannels: how customers find and pay you.\nCompetition: what they use today and why you are better.\nTeam: who does what, and what is missing.\nNext 90 days: three goals you can measure, and the money you need to reach them.",
   "fr":"Problème : qui souffre, et comment ?\nClients : qui achètera en premier, précisément ?\nSolution : que proposez-vous, en une phrase ?\nPrix et revenus : combien, à quelle fréquence, avec combien de clients ?\nCoûts : coûts fixes mensuels et coût par unité.\nCanaux : comment les clients vous trouvent et vous paient.\nConcurrence : ce qu''ils utilisent aujourd''hui et pourquoi vous êtes meilleur.\nÉquipe : qui fait quoi, et ce qui manque.\n90 prochains jours : trois objectifs mesurables et l''argent nécessaire pour les atteindre."}',
 '{planning,template}', true);

-- ------------------------------------------------------------ grants
do $$
declare f text;
begin
  foreach f in array array[
    'admin_save_resource(uuid,text,text,jsonb,jsonb,jsonb,text[],boolean)',
    'admin_save_funding(uuid,text,text,jsonb,jsonb,bigint,bigint,text,date,text,text[],boolean)',
    'admin_set_startup_status(uuid,text,text)','admin_list_investor_applications()','admin_decide_investor(uuid,boolean)',
    'save_startup(uuid,text,text,text,text,text,text,text,text[])','delete_startup(uuid)',
    'list_startups(text,text,text)','get_startup(text)','my_startups()',
    'save_cofounder_profile(text,text,text[],text,text,boolean)','list_cofounders(text)','my_cofounder_profile()',
    'apply_investor(text,text,bigint,bigint,text[],text[],text)','list_investors()','my_investor_profile()',
    'send_intro(text,uuid,uuid,text)','respond_intro(uuid,boolean)','my_intros()']
  loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
