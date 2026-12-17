-- View-only dashboards for the Principal and Teachers.
-- They can READ everything the admin dashboard shows. Nothing here lets them add, change or delete anything:
-- this file only adds "read" rules, and every existing "add / edit / delete" rule stays admins-only.
-- Only adds new things; changes and deletes no data. Safe to run again.
-- Run once in Supabase: SQL Editor > New query > paste > Run.

-- True when the signed-in person is a Principal or Teacher whose access is on.
-- (An admin who turns their access off makes this false straight away.)
create or replace function public.is_staff_viewer()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role in ('principal', 'teacher') and status = 'approved'
  );
$$;

grant execute on function public.is_staff_viewer() to authenticated;

-- One read rule per table the admin dashboard reads.
do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles', 'parent_consents',
    'grades', 'subjects', 'chapters', 'materials',
    'tutors', 'lessons', 'tutor_questions',
    'teaching_plans', 'planning_messages', 'lesson_notes'
    -- Not ai_usage, ai_credits or usage_settings: Usage & costs is for admins only (see 0015).
  ] loop
    execute format('drop policy if exists "Principal and teachers read (view only)" on public.%I', t);
    execute format(
      'create policy "Principal and teachers read (view only)" on public.%I for select to authenticated using ((select public.is_staff_viewer()))',
      t
    );
  end loop;
end $$;

-- Study material files and school ID cards: open (read) only.
drop policy if exists "Principal and teachers read material and ID files (view only)" on storage.objects;
create policy "Principal and teachers read material and ID files (view only)"
  on storage.objects for select to authenticated
  using (bucket_id in ('materials', 'school-ids') and (select public.is_staff_viewer()));
