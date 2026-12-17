-- Current grade for every student, and requests to study other grades.
--
-- * Each student has a "current grade". A student sees only that grade's subjects, chapters, study files and lessons.
-- * A student can ask for another grade. An admin gives access or declines. Access given = that grade opens too.
-- * Admins see everything. The Principal and Teachers see everything, view only (as before).
-- * Students who signed up before this change have no current grade yet. Nothing is hidden from them until they
--   pick one; the website asks them to pick it the next time they open it.
--
-- Only adds new things and tightens who can read subjects, chapters, study files and lessons. Changes and deletes no data.
-- Safe to run again. Run once in Supabase: SQL Editor > New query > paste > Run.

-- 1. The student's current grade. If a grade is ever deleted, the student is simply asked to pick again.
alter table public.profiles
  add column if not exists current_grade_id uuid references public.grades (id) on delete set null;

-- Admins may correct it (the existing "Admins update other profiles" rule applies).
grant update (current_grade_id) on public.profiles to authenticated;

-- 2. Requests to study another grade.
create table if not exists public.grade_requests (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles (id) on delete cascade,
  grade_id uuid not null references public.grades (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  reason text check (reason is null or char_length(reason) <= 300),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references public.profiles (id) on delete set null,
  unique (student_id, grade_id)
);
create index if not exists grade_requests_status_idx on public.grade_requests (status, created_at);

alter table public.grade_requests enable row level security;

drop policy if exists "Students read their own grade requests" on public.grade_requests;
create policy "Students read their own grade requests"
  on public.grade_requests for select to authenticated using (student_id = (select auth.uid()));
drop policy if exists "Admins read grade requests" on public.grade_requests;
create policy "Admins read grade requests"
  on public.grade_requests for select to authenticated using ((select public.is_admin()));
drop policy if exists "Admins decide grade requests" on public.grade_requests;
create policy "Admins decide grade requests"
  on public.grade_requests for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists "Principal and teachers read (view only)" on public.grade_requests;
create policy "Principal and teachers read (view only)"
  on public.grade_requests for select to authenticated using ((select public.is_staff_viewer()));

-- Students never write this table directly: they use request_grade() below.
grant select, update on public.grade_requests to authenticated;
grant all on public.grade_requests to service_role;

-- 3. Who may open a grade.
create or replace function public.can_open_grade(p_grade uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and (
        p.role = 'admin'
        or (p.role in ('principal', 'teacher') and p.status = 'approved')
        or (
          p.role = 'student' and p.status = 'approved' and (
            p.current_grade_id is null              -- not picked yet: the website asks them to pick
            or p.current_grade_id = p_grade
            or exists (
              select 1 from public.grade_requests r
              where r.student_id = p.id and r.grade_id = p_grade and r.status = 'approved'
            )
          )
        )
      )
  );
$$;

create or replace function public.can_open_subject(p_subject uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.subjects s where s.id = p_subject and public.can_open_grade(s.grade_id));
$$;

create or replace function public.can_open_chapter(p_chapter uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.chapters c join public.subjects s on s.id = c.subject_id
    where c.id = p_chapter and public.can_open_grade(s.grade_id)
  );
$$;

create or replace function public.can_open_material_file(p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.materials m
    where m.file_path = p_path and m.chapter_id is not null and public.can_open_chapter(m.chapter_id)
  );
$$;

revoke execute on function public.can_open_grade(uuid), public.can_open_subject(uuid), public.can_open_chapter(uuid),
  public.can_open_material_file(text) from public, anon;
grant execute on function public.can_open_grade(uuid), public.can_open_subject(uuid), public.can_open_chapter(uuid),
  public.can_open_material_file(text) to authenticated;

-- 4. The student read rules now also check the grade. (Same rule names as before, so they replace the old ones.)
drop policy if exists "Approved students and admins read subjects" on public.subjects;
create policy "Approved students and admins read subjects"
  on public.subjects for select to authenticated
  using ((select public.can_read_materials()) and public.can_open_grade(grade_id));

drop policy if exists "Approved students and admins read chapters" on public.chapters;
create policy "Approved students and admins read chapters"
  on public.chapters for select to authenticated
  using ((select public.can_read_materials()) and public.can_open_subject(subject_id));

drop policy if exists "Approved students and admins read materials" on public.materials;
create policy "Approved students and admins read materials"
  on public.materials for select to authenticated
  using ((select public.can_read_materials()) and public.can_open_chapter(chapter_id));

drop policy if exists "Approved students and admins read lessons" on public.lessons;
create policy "Approved students and admins read lessons"
  on public.lessons for select to authenticated
  using ((select public.can_read_materials()) and public.can_open_chapter(chapter_id));

drop policy if exists "Approved students and admins read material files" on storage.objects;
create policy "Approved students and admins read material files"
  on storage.objects for select to authenticated
  using (bucket_id = 'materials' and (select public.can_read_materials()) and (
    (select public.is_admin()) or public.can_open_material_file(name)
  ));

-- Grade names (not their subjects) can be read by anyone signed in, so a new student can pick theirs at sign-up.
drop policy if exists "Signed-in people read grade names" on public.grades;
create policy "Signed-in people read grade names"
  on public.grades for select to authenticated using (true);

-- 5. A student picks their own current grade: while signing up (not approved yet), or once if they have none.
--    After that only an admin changes it, so students can't open other grades without asking.
create or replace function public.set_my_grade(p_grade uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me public.profiles;
begin
  select * into me from public.profiles where id = (select auth.uid()) for update;
  if me.id is null or me.role <> 'student' then
    raise exception 'Only students pick a current grade';
  end if;
  if me.status = 'approved' and me.current_grade_id is not null then
    raise exception 'Your current grade is changed by the school';
  end if;
  if not exists (select 1 from public.grades where id = p_grade) then
    raise exception 'No such grade';
  end if;
  update public.profiles set current_grade_id = p_grade where id = me.id;
end;
$$;
revoke execute on function public.set_my_grade(uuid) from public, anon;
grant execute on function public.set_my_grade(uuid) to authenticated;

-- 6. A student asks to study another grade. Asking again after a "no" sends it back to the admins.
create or replace function public.request_grade(p_grade uuid, p_reason text default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me public.profiles;
  existing public.grade_requests;
  why text := nullif(left(btrim(coalesce(p_reason, '')), 300), '');
begin
  select * into me from public.profiles where id = (select auth.uid());
  if me.id is null or me.role <> 'student' or me.status <> 'approved' then
    raise exception 'Only approved students can ask for another grade';
  end if;
  if not exists (select 1 from public.grades where id = p_grade) then
    raise exception 'No such grade';
  end if;
  if me.current_grade_id = p_grade then
    return 'current';
  end if;
  select * into existing from public.grade_requests where student_id = me.id and grade_id = p_grade;
  if existing.status = 'approved' then
    return 'approved';
  end if;
  if existing.status = 'pending' then
    update public.grade_requests set reason = coalesce(why, reason) where id = existing.id;
    return 'pending';
  end if;
  insert into public.grade_requests (student_id, grade_id, reason)
  values (me.id, p_grade, why)
  on conflict (student_id, grade_id) do update
    set status = 'pending', reason = excluded.reason, created_at = now(), decided_at = null, decided_by = null;
  return 'sent';
end;
$$;
revoke execute on function public.request_grade(uuid, text) from public, anon;
grant execute on function public.request_grade(uuid, text) to authenticated;
