-- 0016: `text[] || unknown` is ambiguous in plpgsql; use array_append.
create or replace function public.job_risk_before()
returns trigger language plpgsql set search_path = '' as $$
declare
  txt text; score int := 0; flags text[] := '{}'; monthly numeric; verified boolean;
begin
  txt := public.immutable_unaccent(lower(coalesce(new.title,'') || ' ' || coalesce(new.description,'') || ' ' ||
         coalesce(new.responsibilities,'') || ' ' || coalesce(new.requirements,'')));
  if txt ~ '(frais (de )?(dossier|inscription|traitement|formation|visa|recrutement)|payer (les )?frais|paiement (avant|prealable)|verser|acompte|caution|registration fee|processing fee|application fee|pay (a|the) fee|training fee|western union|moneygram|send money|envoyer de l.argent|transfert (d.argent|mobile))' then
    score := score + 50; flags := array_append(flags, 'asks_payment');
  end if;
  if (new.apply_method = 'email' and new.apply_url ~* '@(gmail|yahoo|ymail|hotmail|outlook|live|icloud|protonmail|aol)\.')
     or txt ~ '[a-z0-9._-]+@(gmail|yahoo|ymail|hotmail|outlook|live|icloud|protonmail|aol)\.' then
    score := score + 15; flags := array_append(flags, 'personal_email');
  end if;
  if (new.apply_method <> 'platform' and new.apply_url ~* '(wa\.me|whatsapp)') or
     (new.apply_method <> 'platform' and txt ~ 'whatsapp' and txt !~ '@') then
    score := score + 20; flags := array_append(flags, 'whatsapp_only');
  end if;
  monthly := case new.salary_period when 'year' then coalesce(new.salary_max_minor, new.salary_min_minor, 0) / 12.0
                                    when 'hour' then coalesce(new.salary_max_minor, new.salary_min_minor, 0) * 160.0
                                    when 'project' then 0
                                    else coalesce(new.salary_max_minor, new.salary_min_minor, 0) end;
  if new.currency = 'XAF' and monthly > 3000000 and coalesce(new.experience_level, 'entry') in ('entry','junior') then
    score := score + 25; flags := array_append(flags, 'salary_too_high');
  end if;
  if char_length(coalesce(new.description,'')) < 80 then
    score := score + 10; flags := array_append(flags, 'thin_description');
  end if;
  select (verification = 'verified') into verified from public.organizations where id = new.org_id;
  if not coalesce(verified, false) then score := score + 10; flags := array_append(flags, 'unverified_org'); end if;
  new.risk_score := least(score, 100);
  new.risk_flags := flags;

  -- editing a live job cannot bypass moderation
  if tg_op = 'UPDATE' and old.status in ('published','paused') and new.status = old.status
     and (new.title, new.description, new.responsibilities, new.requirements, new.apply_method, new.apply_url,
          new.salary_min_minor, new.salary_max_minor)
         is distinct from
         (old.title, old.description, old.responsibilities, old.requirements, old.apply_method, old.apply_url,
          old.salary_min_minor, old.salary_max_minor)
     and (not coalesce(verified, false) or new.risk_score >= 40) then
    new.status := 'pending_review';
    new.published_at := old.published_at;
  end if;
  return new;
end;
$$;
