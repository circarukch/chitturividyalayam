-- Step 2: explanations, study materials and AI usage limits.
-- Run after 0001 in Supabase: SQL Editor > New query > paste > Run.

-- One saved explanation per chapter and language, so each is written by the AI once
-- and then served instantly to every student. Written only by the server.
create table public.explanations (
  id bigint generated always as identity primary key,
  subject text not null,
  chapter text not null,
  lang text not null check (lang in ('en', 'te')),
  prompt_version int not null,
  content text not null,
  model text not null,
  created_at timestamptz not null default now(),
  unique (subject, chapter, lang, prompt_version)
);

alter table public.explanations enable row level security;

create policy "Signed-in users read explanations"
  on public.explanations for select to authenticated
  using (true);

create policy "Staff delete explanations"
  on public.explanations for delete to authenticated
  using ((select public.is_staff()));

-- Text of study materials staff add for a chapter. The AI bases its explanation on these.
-- (File uploads arrive in step 4; this table holds the text the AI reads.)
create table public.study_materials (
  id bigint generated always as identity primary key,
  subject text not null,
  chapter text not null,
  title text not null,
  content_text text not null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index study_materials_chapter_idx on public.study_materials (subject, chapter);

alter table public.study_materials enable row level security;

create policy "Staff manage study materials"
  on public.study_materials for all to authenticated
  using ((select public.is_staff()))
  with check ((select public.is_staff()));

-- One row per AI request a student makes, used for the daily limit and for staff reports.
create table public.ai_usage (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null,
  subject text,
  chapter text,
  input_tokens int,
  output_tokens int,
  created_at timestamptz not null default now()
);

create index ai_usage_user_time_idx on public.ai_usage (user_id, created_at desc);

alter table public.ai_usage enable row level security;

create policy "Users read their own AI usage"
  on public.ai_usage for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Staff read all AI usage"
  on public.ai_usage for select to authenticated
  using ((select public.is_staff()));
