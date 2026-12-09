-- Users, roles (admin, student) and sign-up approval.
-- Run in Supabase: SQL Editor > New query > paste > Run.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  role text not null default 'student' check (role in ('admin', 'student')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references public.profiles (id) on delete set null
);

create index profiles_status_idx on public.profiles (status, created_at desc);

-- True when the signed-in user is an admin. security definer avoids RLS recursion.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

alter table public.profiles enable row level security;

create policy "Users read their own profile"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = id);

create policy "Admins read all profiles"
  on public.profiles for select to authenticated
  using ((select public.is_admin()));

-- Only admins change profiles (to approve or reject sign-ups), and never their own.
create policy "Admins update other profiles"
  on public.profiles for update to authenticated
  using ((select public.is_admin()) and id <> (select auth.uid()))
  with check ((select public.is_admin()));

-- New Supabase projects no longer expose tables to the app automatically, so grant reads here.
-- RLS above still limits which rows each person sees.
grant usage on schema public to authenticated;
grant select on public.profiles to authenticated;
grant execute on function public.is_admin() to authenticated;
revoke update on public.profiles from authenticated, anon;
grant update (status, decided_at, decided_by) on public.profiles to authenticated;

-- Every new sign-up is a student waiting for approval.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email) values (new.id, coalesce(new.email, ''));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- People who signed up before this trigger existed get a profile too.
insert into public.profiles (id, email)
select u.id, coalesce(u.email, '') from auth.users u
on conflict (id) do nothing;
