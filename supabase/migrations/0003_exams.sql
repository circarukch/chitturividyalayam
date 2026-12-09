-- Step 3: exams. Every attempt has its own AI-written paper.
-- Run after 0002 in Supabase: SQL Editor > New query > paste > Run.

create table public.exam_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  subject text not null,
  chapter text not null,
  lang text not null check (lang in ('en', 'te')),
  format text not null check (format in ('mcq', 'written', 'mixed')),
  -- Questions with correct answers and marking guides. Never sent to the student's browser.
  paper jsonb not null,
  answers jsonb,
  status text not null default 'in_progress'
    check (status in ('in_progress', 'submitted', 'graded', 'grading_failed')),
  max_score numeric not null,
  mcq_score numeric,
  written_score numeric,
  total_score numeric,
  -- AI draft marks and comments for written answers: [{index, awarded, feedback}]
  written_grades jsonb,
  overall_feedback text,
  staff_reviewed boolean not null default false,
  created_at timestamptz not null default now(),
  submitted_at timestamptz,
  graded_at timestamptz
);

create index exam_attempts_user_idx on public.exam_attempts (user_id, subject, chapter, created_at desc);
create index exam_attempts_recent_idx on public.exam_attempts (submitted_at desc);

-- Results are for staff only. Students reach their own attempts through the server,
-- which never returns answers or marks to them.
alter table public.exam_attempts enable row level security;

create policy "Staff read exam attempts"
  on public.exam_attempts for select to authenticated
  using ((select public.is_staff()));

create policy "Staff update exam attempts"
  on public.exam_attempts for update to authenticated
  using ((select public.is_staff()))
  with check ((select public.is_staff()));
