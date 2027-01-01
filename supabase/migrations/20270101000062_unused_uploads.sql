-- 0062: files are now sent from the browser straight to storage, so an upload can be left behind when a
-- form is abandoned. This lists files nothing refers to, in every bucket that holds members' files. It
-- also covers files of purged accounts, which used to stay in storage for ever.
create or replace function public.unused_uploads(p_bucket text, p_limit int default 100)
returns setof text language plpgsql stable security definer set search_path = '' as $$
begin
  if p_bucket not in ('documents','submissions','course-media','verification-docs','avatars','portfolio-media','org-assets') then
    raise exception 'invalid_input' using errcode = 'P0001'; end if;
  return query
  select o.name from storage.objects o
   where o.bucket_id = p_bucket
     -- CVs sent only for analysis live in <user>/tmp/ and must not stay
     and o.created_at < now() - case when p_bucket = 'documents' and split_part(o.name, '/', 2) = 'tmp'
                                     then interval '1 hour' else interval '1 day' end
     and not case p_bucket
       when 'documents' then exists (select 1 from public.documents d where d.storage_path = o.name)
       when 'submissions' then exists (select 1 from public.submissions s where s.file_path = o.name)
       when 'course-media' then exists (select 1 from public.lessons l where l.media_path = o.name)
       when 'verification-docs' then exists (select 1 from public.verification_requests v where o.name = any (v.documents))
       when 'avatars' then exists (select 1 from public.profiles p where p.avatar_path = o.name)
       when 'portfolio-media' then exists (select 1 from public.portfolio_items i where o.name = any (i.media_paths))
       when 'org-assets' then exists (select 1 from public.organizations g where g.logo_path = o.name)
       else true end
   order by o.created_at limit least(greatest(p_limit, 1), 500);
end;
$$;
revoke all on function public.unused_uploads(text, int) from public, anon, authenticated;
grant execute on function public.unused_uploads(text, int) to service_role;
