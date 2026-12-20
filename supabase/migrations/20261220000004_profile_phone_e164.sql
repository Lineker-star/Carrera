-- auth.users.phone is stored without the leading "+"; profiles.phone is E.164.
create or replace function public.to_e164(p text)
returns text language sql immutable set search_path = '' as $$
  select case
    when nullif(p, '') is null then null
    when p like '+%' then p
    else '+' || p
  end;
$$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, phone, full_name, locale)
  values (
    new.id,
    public.to_e164(new.phone),
    nullif(left(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''), 120), ''),
    case when new.raw_user_meta_data ->> 'locale' in ('fr','en')
         then new.raw_user_meta_data ->> 'locale' else 'fr' end
  );
  insert into public.user_personas (user_id, persona) values (new.id, 'learner');
  return new;
end;
$$;

create or replace function public.sync_profile_phone()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set phone = public.to_e164(new.phone) where id = new.id;
  return new;
end;
$$;

update public.profiles p
   set phone = public.to_e164(u.phone)
  from auth.users u
 where u.id = p.id and p.phone is distinct from public.to_e164(u.phone);
