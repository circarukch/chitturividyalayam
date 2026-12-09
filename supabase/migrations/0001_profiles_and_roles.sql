-- Step 1: user profiles and roles.
-- Run in Supabase: SQL Editor > New query > paste > Run.

create type public.user_role as enum ('student', 'staff', 'admin');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  school text,
  grade text not null default 'class-8',
  board text not null default 'CBSE',
  role public.user_role not null default 'student',
  preferred_lang text not null default 'en' check (preferred_lang in ('en', 'te')),
  created_at timestamptz not null default now()
);

-- True when the signed-in user is staff or admin. security definer avoids RLS recursion.
create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role in ('staff', 'admin')
  );
$$;

alter table public.profiles enable row level security;

create policy "Users read their own profile"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = id);

create policy "Staff read all profiles"
  on public.profiles for select to authenticated
  using ((select public.is_staff()));

create policy "Users update their own profile"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Students may only change these columns. Role changes happen in the Supabase dashboard
-- or through admin tools added later.
revoke update on public.profiles from authenticated, anon;
grant update (full_name, school, preferred_lang) on public.profiles to authenticated;

-- Every new sign-up gets a student profile. Role is never taken from sign-up data.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, school, preferred_lang)
  values (
    new.id,
    nullif(new.raw_user_meta_data ->> 'full_name', ''),
    nullif(new.raw_user_meta_data ->> 'school', ''),
    case when new.raw_user_meta_data ->> 'preferred_lang' = 'te' then 'te' else 'en' end
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
