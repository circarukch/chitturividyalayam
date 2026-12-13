-- Tutor Protocol, tutor breaks and lesson notes.
-- Only ADDS things: no existing table, row, lesson or recording is changed or removed.
-- Run once in Supabase: SQL Editor > New query > paste > Run. Safe to run again.

-- 1. Teaching plans agreed between an admin and the AI tutor.
--    One plan for every lesson ("all"), one per subject and one per chapter. The tutor follows all
--    that apply when it writes a lesson.
create table if not exists public.teaching_plans (
  -- 'all', 'subject:<subject id>' or 'chapter:<chapter id>'
  target text primary key check (target = 'all' or target ~ '^(subject|chapter):[0-9a-f-]{36}$'),
  subject_id uuid references public.subjects (id) on delete cascade,
  chapter_id uuid references public.chapters (id) on delete cascade,
  plan text not null default '' check (char_length(plan) <= 20000),
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table public.teaching_plans enable row level security;
drop policy if exists "Admins manage teaching plans" on public.teaching_plans;
create policy "Admins manage teaching plans"
  on public.teaching_plans for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
grant select, insert, update, delete on public.teaching_plans to authenticated;
grant all on public.teaching_plans to service_role;

-- 2. The planning discussion between an admin and the AI tutor (admins only).
create table if not exists public.planning_messages (
  id bigint generated always as identity primary key,
  target text not null check (target = 'all' or target ~ '^(subject|chapter):[0-9a-f-]{36}$'),
  subject_id uuid references public.subjects (id) on delete cascade,
  chapter_id uuid references public.chapters (id) on delete cascade,
  role text not null check (role in ('admin', 'tutor')),
  body text not null check (char_length(body) <= 20000),
  author_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists planning_messages_target on public.planning_messages (target, id);

alter table public.planning_messages enable row level security;
drop policy if exists "Admins manage planning messages" on public.planning_messages;
create policy "Admins manage planning messages"
  on public.planning_messages for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
grant select, insert, update, delete on public.planning_messages to authenticated;
grant all on public.planning_messages to service_role;

-- 3. Lesson notes: each student's "Comments & Suggestions" and "Doubts" for a chapter.
--    One box of each per student per chapter, kept and editable later. Admins can read them all.
create table if not exists public.lesson_notes (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  chapter_id uuid not null references public.chapters (id) on delete cascade,
  kind text not null check (kind in ('comment', 'doubt')),
  body text not null default '' check (char_length(body) <= 5000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, chapter_id, kind)
);
create index if not exists lesson_notes_chapter on public.lesson_notes (chapter_id, updated_at desc);

alter table public.lesson_notes enable row level security;
drop policy if exists "Own lesson notes: read" on public.lesson_notes;
create policy "Own lesson notes: read"
  on public.lesson_notes for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
drop policy if exists "Own lesson notes: add" on public.lesson_notes;
create policy "Own lesson notes: add"
  on public.lesson_notes for insert to authenticated
  with check (user_id = (select auth.uid()) and (select public.can_read_materials()));
drop policy if exists "Own lesson notes: update" on public.lesson_notes;
create policy "Own lesson notes: update"
  on public.lesson_notes for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, insert, update on public.lesson_notes to authenticated;
grant all on public.lesson_notes to service_role;

-- 4. Lessons written from now on are spoken in parts that end where each topic ends, so the tutor can
--    give a short break there. Lessons already saved keep their parts (and their recordings) exactly as they are.
alter table public.lessons add column if not exists speech_units boolean not null default false;

-- 5. Usage report: two new kinds of cost.
alter table public.ai_usage drop constraint if exists ai_usage_activity_check;
alter table public.ai_usage add constraint ai_usage_activity_check check (activity in (
  'lesson', 'lesson_batch', 'question', 'question_check', 'material_read', 'tutor_check',
  'voice_lesson', 'voice_answer', 'voice_intro', 'voice_greeting', 'voice_sample',
  'planning',      -- an admin planning lessons with the AI tutor
  'voice_break'    -- recording the tutor announcing a short break
));
