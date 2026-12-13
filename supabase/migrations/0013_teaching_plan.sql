-- STEP 1 of adding Critical Thinking. Run BEFORE the website update goes live.
-- Adds an optional "Teaching plan" to every chapter: the school's own notes on what the tutor should teach.
-- The AI tutors teach from it, alongside any uploaded study material. Useful for subjects that have no
-- NCERT textbook, such as Critical Thinking.
-- Only ADDS one empty column. Changes no existing subject, chapter, file, lesson or account.
-- Run once in Supabase: SQL Editor > New query > paste > Run. Safe to run again.

alter table public.chapters
  add column if not exists teaching_plan text not null default '';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'chapters_teaching_plan_length') then
    alter table public.chapters
      add constraint chapters_teaching_plan_length check (char_length(teaching_plan) <= 20000);
  end if;
end $$;

-- Check: should say teaching_plan.
select column_name from information_schema.columns
where table_schema = 'public' and table_name = 'chapters' and column_name = 'teaching_plan';
