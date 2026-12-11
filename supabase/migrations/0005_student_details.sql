-- Student details at sign-up: student name, parent name, parent mobile, current school,
-- and a photo or PDF of the school ID card (kept in a private bucket only admins and the student can open).
-- Students fill these in after confirming their email, and can edit them while waiting or after a rejection.
-- Admins can correct the text details at any time.
-- Run once in Supabase: SQL Editor > New query > paste > Run. Safe to run again.

alter table public.profiles
  add column if not exists student_name text,
  add column if not exists parent_name text,
  add column if not exists parent_mobile text,
  add column if not exists school_name text,
  add column if not exists school_id_path text,
  add column if not exists school_id_name text,
  add column if not exists details_updated_at timestamptz;

alter table public.profiles drop constraint if exists profiles_details_check;
alter table public.profiles add constraint profiles_details_check check (
  (student_name is null or char_length(student_name) between 2 and 100)
  and (parent_name is null or char_length(parent_name) between 2 and 100)
  and (parent_mobile is null or parent_mobile ~ '^\+?[0-9]{8,15}$')
  and (school_name is null or char_length(school_name) between 2 and 150)
  and (school_id_name is null or char_length(school_id_name) <= 200)
);

-- Admins may correct the text details (the existing "Admins update other profiles" rule applies).
grant update (student_name, parent_name, parent_mobile, school_name, details_updated_at)
  on public.profiles to authenticated;

-- Students save their own details through this function, never by editing the table directly,
-- so they can't change their own status. It only works while the sign-up isn't approved yet.
-- Saving after a rejection sends the sign-up back to the admins as "Waiting".
-- Returns the previous ID card file when a new one replaces it, so the app can delete it.
create or replace function public.save_my_details(
  p_student_name text,
  p_parent_name text,
  p_parent_mobile text,
  p_school_name text,
  p_school_id_path text default null,
  p_school_id_name text default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me public.profiles;
  old_path text;
begin
  select * into me from public.profiles where id = (select auth.uid()) for update;
  if me.id is null or me.role <> 'student' then
    raise exception 'Only students can save sign-up details';
  end if;
  if me.status = 'approved' then
    raise exception 'Approved sign-ups are changed by an admin';
  end if;
  if p_school_id_path is not null and p_school_id_path not like (me.id::text || '/%') then
    raise exception 'ID card file is in the wrong folder';
  end if;
  if p_school_id_path is null and me.school_id_path is null then
    raise exception 'School ID card is required';
  end if;

  old_path := case when p_school_id_path is not null and me.school_id_path is distinct from p_school_id_path
                   then me.school_id_path end;

  update public.profiles set
    student_name = btrim(p_student_name),
    parent_name = btrim(p_parent_name),
    parent_mobile = btrim(p_parent_mobile),
    school_name = btrim(p_school_name),
    school_id_path = coalesce(p_school_id_path, school_id_path),
    school_id_name = case when p_school_id_path is not null then p_school_id_name else school_id_name end,
    details_updated_at = now(),
    status = 'pending',
    decided_at = case when me.status = 'rejected' then null else decided_at end,
    decided_by = case when me.status = 'rejected' then null else decided_by end
  where id = me.id;

  return old_path;
end;
$$;
revoke execute on function public.save_my_details(text, text, text, text, text, text) from public, anon;
grant execute on function public.save_my_details(text, text, text, text, text, text) to authenticated;

-- Private storage for school ID cards: photos or PDFs up to 10 MB.
-- Each student's files sit in a folder named after their user id.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('school-ids', 'school-ids', false, 10485760,
        array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf'])
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Students and admins read school ID files" on storage.objects;
drop policy if exists "Students upload their own school ID files" on storage.objects;
drop policy if exists "Students and admins delete school ID files" on storage.objects;

create policy "Students and admins read school ID files"
  on storage.objects for select to authenticated
  using (bucket_id = 'school-ids' and (
    (storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_admin())
  ));

create policy "Students upload their own school ID files"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'school-ids' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Students and admins delete school ID files"
  on storage.objects for delete to authenticated
  using (bucket_id = 'school-ids' and (
    (storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_admin())
  ));
