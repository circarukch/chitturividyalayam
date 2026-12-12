-- Lesson progress: where each student paused a tutor's spoken lesson, so they can carry on from
-- the same spot later, even on another phone or computer. One row per student, chapter, tutor and language.
-- Run once in Supabase: SQL Editor > New query > paste > Run. Safe to run again.

create table if not exists public.lesson_progress (
  student_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  chapter_id uuid not null references public.chapters (id) on delete cascade,
  tutor_id uuid not null references public.tutors (id) on delete cascade,
  lang text not null check (lang in ('en', 'te', 'hi')),
  -- Which version of the lesson this was. When an admin has the lesson rewritten, the student starts again.
  lesson_fp text not null default '' check (char_length(lesson_fp) <= 40),
  -- The part of the lesson, and how many seconds into that part.
  part int not null default 0 check (part between 0 and 1000),
  seconds real not null default 0 check (seconds between 0 and 3600),
  -- How long each part of the recording is, once heard, so the timer shows the real total.
  durations real[] not null default '{}' check (cardinality(durations) <= 1000),
  finished boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (student_id, chapter_id, tutor_id, lang)
);

alter table public.lesson_progress enable row level security;

drop policy if exists "Own lesson progress: read" on public.lesson_progress;
create policy "Own lesson progress: read"
  on public.lesson_progress for select to authenticated using (student_id = (select auth.uid()));
drop policy if exists "Own lesson progress: add" on public.lesson_progress;
create policy "Own lesson progress: add"
  on public.lesson_progress for insert to authenticated
  with check (student_id = (select auth.uid()) and (select public.can_read_materials()));
drop policy if exists "Own lesson progress: update" on public.lesson_progress;
create policy "Own lesson progress: update"
  on public.lesson_progress for update to authenticated
  using (student_id = (select auth.uid())) with check (student_id = (select auth.uid()));

grant select, insert, update on public.lesson_progress to authenticated;
grant all on public.lesson_progress to service_role;
