-- Grades: every subject belongs to a grade, so every study material is tied to a grade
-- (grade > subject > chapter > file). Existing subjects and files move under "Grade 8".
-- Run once in Supabase: SQL Editor > New query > paste > Run. Safe to run again.

create table if not exists public.grades (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 50),
  board text not null default '',
  position int not null default 0,
  created_at timestamptz not null default now()
);

alter table public.grades enable row level security;

drop policy if exists "Approved students and admins read grades" on public.grades;
drop policy if exists "Admins add grades" on public.grades;
drop policy if exists "Admins edit grades" on public.grades;
drop policy if exists "Admins delete grades" on public.grades;

create policy "Approved students and admins read grades"
  on public.grades for select to authenticated using ((select public.can_read_materials()));
create policy "Admins add grades"
  on public.grades for insert to authenticated with check ((select public.is_admin()));
create policy "Admins edit grades"
  on public.grades for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Admins delete grades"
  on public.grades for delete to authenticated using ((select public.is_admin()));

-- This Supabase project doesn't expose new tables automatically; RLS above still decides the rows.
grant select, insert, update, delete on public.grades to authenticated;

-- The starting grade.
insert into public.grades (id, name, board, position)
values ('0b8a4c1e-8d2f-4f5a-9c39-2a7e6d1f0808', 'Grade 8', 'CBSE · NCERT', 8)
on conflict (id) do nothing;

-- Every subject belongs to a grade. A grade with subjects can't be deleted until its subjects are.
alter table public.subjects add column if not exists grade_id uuid references public.grades (id) on delete restrict;
update public.subjects set grade_id = '0b8a4c1e-8d2f-4f5a-9c39-2a7e6d1f0808' where grade_id is null;
alter table public.subjects alter column grade_id set not null;
create index if not exists subjects_grade_idx on public.subjects (grade_id, position);
