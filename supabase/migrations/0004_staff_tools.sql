-- Step 4: study material files, answer review and staff management.
-- Run after 0003 in Supabase: SQL Editor > New query > paste > Run.

-- Study materials can now be a file (PDF or text) as well as pasted notes.
alter table public.study_materials
  add column file_path text,
  add column file_name text,
  add column show_to_students boolean not null default true,
  alter column content_text set default '';

create policy "Signed-in users see shared study materials"
  on public.study_materials for select to authenticated
  using (show_to_students);

-- Private bucket for material files. Staff upload; signed-in students can open them.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('materials', 'materials', false, 20971520, array['application/pdf', 'text/plain'])
on conflict (id) do nothing;

create policy "Staff upload materials"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'materials' and (select public.is_staff()));

create policy "Staff delete materials"
  on storage.objects for delete to authenticated
  using (bucket_id = 'materials' and (select public.is_staff()));

create policy "Signed-in users open materials"
  on storage.objects for select to authenticated
  using (bucket_id = 'materials');

-- Who reviewed a test, and when.
alter table public.exam_attempts
  add column reviewed_by uuid references public.profiles (id) on delete set null,
  add column reviewed_at timestamptz;
