-- Two emails per student: the student's own email (optional) and the parent's email (required, for consent).
-- Either one can be used to log in. The login code goes only to the email typed on the login page.
--
-- How it works: each account still has one sign-up email (profiles.email, the Supabase login).
-- That sign-up email is always one of the two (student or parent). When someone logs in with the
-- other one, the website asks Supabase for a code for the account and emails it to the address typed.
--
-- Run once in Supabase: SQL Editor > New query > paste > Run. Safe to run again.

-- 1. The student's own email. No two students can have the same one.
alter table public.profiles
  add column if not exists student_email text,
  -- When a login code was last emailed to the "other" email, so codes can't be sent over and over.
  add column if not exists login_code_sent_at timestamptz;

alter table public.profiles drop constraint if exists profiles_student_email_check;
alter table public.profiles add constraint profiles_student_email_check check (
  student_email is null or (
    char_length(student_email) <= 254
    and student_email = lower(student_email)
    and student_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
  )
);
create unique index if not exists profiles_student_email_idx on public.profiles (student_email) where student_email is not null;
-- For finding the account behind a parent's email at login (siblings may share one).
create index if not exists profiles_parent_email_idx on public.profiles (parent_email) where parent_email is not null;

-- 2. Students who signed up before this change: the email they signed up with becomes their
--    student email (the site already asked for a different parent email), unless it is the parent's email.
update public.profiles
set student_email = lower(email)
where role = 'student'
  and student_email is null
  and email <> ''
  and (parent_email is null or lower(parent_email) <> lower(email));

-- 3. Admins may correct the student's email (the existing "Admins update other profiles" rule applies).
--    Students save theirs through the website's server, which checks it first.
grant update (student_email) on public.profiles to authenticated;
grant select, update on public.profiles to service_role;
