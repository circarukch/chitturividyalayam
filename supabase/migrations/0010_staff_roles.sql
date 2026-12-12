-- Staff roles: besides Admin and Student, an admin can now add Principals and Teachers
-- (real people, not the AI tutors). Staff log in with an email code like everyone else.
-- Run once in Supabase: SQL Editor > New query > paste > Run. Safe to run again.

-- Allow the two new roles.
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('admin', 'student', 'principal', 'teacher'));

-- A staff member's name, and which admin added them.
alter table public.profiles
  add column if not exists full_name text,
  add column if not exists created_by uuid references public.profiles (id) on delete set null;

alter table public.profiles drop constraint if exists profiles_full_name_check;
alter table public.profiles add constraint profiles_full_name_check
  check (full_name is null or char_length(full_name) between 2 and 100);

-- The website's server adds staff and changes roles (only after checking that an admin asked),
-- so the signed-in app itself gets no new write rights here.
grant select, update on public.profiles to service_role;

create index if not exists profiles_role_idx on public.profiles (role, created_at desc);
