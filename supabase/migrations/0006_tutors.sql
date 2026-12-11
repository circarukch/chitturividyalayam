-- AI voice tutors: admins add tutors, students pick one, and the tutor explains each chapter
-- from the uploaded study materials, out loud, in English or Telugu.
-- Run once in Supabase: SQL Editor > New query > paste > Run. Safe to run again.

-- 1. Tutors.
create table if not exists public.tutors (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  name_te text not null default '',
  gender text not null check (gender in ('female', 'male')),
  voice text not null check (char_length(voice) between 1 and 60),
  intro_en text not null default '',
  intro_te text not null default '',
  avatar text not null default '🧑‍🏫',
  active boolean not null default true,
  position int not null default 0,
  created_at timestamptz not null default now()
);

alter table public.tutors enable row level security;

drop policy if exists "Approved students and admins read tutors" on public.tutors;
create policy "Approved students and admins read tutors"
  on public.tutors for select to authenticated using ((select public.can_read_materials()));
drop policy if exists "Admins add tutors" on public.tutors;
create policy "Admins add tutors"
  on public.tutors for insert to authenticated with check ((select public.is_admin()));
drop policy if exists "Admins edit tutors" on public.tutors;
create policy "Admins edit tutors"
  on public.tutors for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists "Admins delete tutors" on public.tutors;
create policy "Admins delete tutors"
  on public.tutors for delete to authenticated using ((select public.is_admin()));

grant select, insert, update, delete on public.tutors to authenticated;
grant all on public.tutors to service_role;

-- 2. Each student's chosen tutor. Students change it only through choose_tutor().
alter table public.profiles add column if not exists tutor_id uuid references public.tutors (id) on delete set null;

create or replace function public.choose_tutor(p_tutor uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.tutors where id = p_tutor and active) then
    raise exception 'tutor not available';
  end if;
  update public.profiles set tutor_id = p_tutor where id = (select auth.uid());
end;
$$;
revoke execute on function public.choose_tutor(uuid) from public, anon;
grant execute on function public.choose_tutor(uuid) to authenticated;

-- 3. Text read out of each uploaded file, filled in by the website the first time a tutor needs it.
alter table public.materials add column if not exists content_text text;
grant all on public.materials to service_role;
grant select on public.chapters, public.subjects, public.grades, public.profiles to service_role;

-- 4. Lessons: one written explanation per chapter and language, shared by every tutor and student,
-- so each chapter is written (and paid for) once. Only the website's server writes them.
create table if not exists public.lessons (
  chapter_id uuid not null references public.chapters (id) on delete cascade,
  lang text not null check (lang in ('en', 'te')),
  body text not null,
  model text not null default '',
  created_at timestamptz not null default now(),
  primary key (chapter_id, lang)
);

alter table public.lessons enable row level security;

drop policy if exists "Approved students and admins read lessons" on public.lessons;
create policy "Approved students and admins read lessons"
  on public.lessons for select to authenticated using ((select public.can_read_materials()));
drop policy if exists "Admins delete lessons" on public.lessons;
create policy "Admins delete lessons"
  on public.lessons for delete to authenticated using ((select public.is_admin()));

grant select, delete on public.lessons to authenticated;
grant all on public.lessons to service_role;

-- 5. Questions students ask their tutor, with the answers. Students see their own; admins see all.
create table if not exists public.tutor_questions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  chapter_id uuid not null references public.chapters (id) on delete cascade,
  tutor_id uuid references public.tutors (id) on delete set null,
  lang text not null check (lang in ('en', 'te')),
  question text not null check (char_length(question) between 1 and 1000),
  answer text not null default '',
  created_at timestamptz not null default now()
);
-- Questions the safety check flagged: off_topic, unsafe (got a fixed refusal) or distress (got
-- helpline numbers). Admins see these first on the Tutors tab.
alter table public.tutor_questions add column if not exists flag text check (flag in ('off_topic', 'unsafe', 'distress'));
create index if not exists tutor_questions_user_idx on public.tutor_questions (user_id, created_at desc);

alter table public.tutor_questions enable row level security;

drop policy if exists "Students read their own questions" on public.tutor_questions;
create policy "Students read their own questions"
  on public.tutor_questions for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "Admins read all questions" on public.tutor_questions;
create policy "Admins read all questions"
  on public.tutor_questions for select to authenticated using ((select public.is_admin()));

grant select on public.tutor_questions to authenticated;
grant all on public.tutor_questions to service_role;

-- 6. Private storage for the tutors' recorded speech, so each part is made (and paid for) once.
insert into storage.buckets (id, name, public, file_size_limit)
values ('tutor-audio', 'tutor-audio', false, 10485760)
on conflict (id) do nothing;

-- 7. The first two tutors (skipped if any tutor already exists).
insert into public.tutors (name, name_te, gender, voice, intro_en, intro_te, avatar, position)
select * from (values
  ('Kavitha', 'కవిత', 'female', 'kavitha',
   'Hello! I''m Kavitha. I''ll take you through every chapter step by step, with lots of everyday examples. Ask me anything!',
   'నమస్తే! నేను కవిత. ప్రతి పాఠాన్ని రోజువారీ ఉదాహరణలతో, అడుగు అడుగునా వివరిస్తాను. ఏ సందేహమైనా అడగండి!',
   '👩‍🏫', 1),
  ('Tarun', 'తరుణ్', 'male', 'tarun',
   'Hi! I''m Tarun. Together we''ll understand why things work, not just memorise them. Let''s learn!',
   'నమస్తే! నేను తరుణ్. విషయాలను బట్టీ పట్టకుండా, ఎందుకు అలా జరుగుతుందో కలిసి అర్థం చేసుకుందాం. రండి నేర్చుకుందాం!',
   '👨‍🏫', 2)
) as t(name, name_te, gender, voice, intro_en, intro_te, avatar, position)
where not exists (select 1 from public.tutors);
