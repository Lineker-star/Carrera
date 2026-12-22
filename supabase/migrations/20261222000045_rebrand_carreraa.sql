-- 0045: rebrand "Carrera" to "Carreraa" in stored public copy (FAQs and hub guides).
update public.faqs
   set question = regexp_replace(question::text, '\mCarrera\M', 'Carreraa', 'g')::jsonb,
       answer   = regexp_replace(answer::text,   '\mCarrera\M', 'Carreraa', 'g')::jsonb
 where question::text ~ '\mCarrera\M' or answer::text ~ '\mCarrera\M';
