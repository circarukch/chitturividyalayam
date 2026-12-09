-- Study materials: admins upload files per subject and chapter; approved students read them.
-- Run in Supabase: SQL Editor > New query > paste > Run.

-- True for admins and for approved students.
create or replace function public.can_read_materials()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and (role = 'admin' or status = 'approved')
  );
$$;
grant execute on function public.can_read_materials() to authenticated;

create table public.materials (
  id uuid primary key default gen_random_uuid(),
  subject text not null,
  chapter text not null,
  title text not null check (char_length(title) between 1 and 200),
  file_path text not null unique,
  file_name text not null,
  file_size bigint not null default 0,
  uploaded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index materials_chapter_idx on public.materials (subject, chapter, created_at desc);

alter table public.materials enable row level security;

create policy "Approved students and admins read materials"
  on public.materials for select to authenticated
  using ((select public.can_read_materials()));

create policy "Admins add materials"
  on public.materials for insert to authenticated
  with check ((select public.is_admin()));

create policy "Admins delete materials"
  on public.materials for delete to authenticated
  using ((select public.is_admin()));

-- New Supabase projects don't expose tables automatically; RLS above still decides the rows.
grant select, insert, delete on public.materials to authenticated;

-- Private file storage (up to 50 MB a file). Files are opened through short-lived links.
insert into storage.buckets (id, name, public, file_size_limit)
values ('materials', 'materials', false, 52428800)
on conflict (id) do nothing;

create policy "Approved students and admins read material files"
  on storage.objects for select to authenticated
  using (bucket_id = 'materials' and (select public.can_read_materials()));

create policy "Admins upload material files"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'materials' and (select public.is_admin()));

create policy "Admins delete material files"
  on storage.objects for delete to authenticated
  using (bucket_id = 'materials' and (select public.is_admin()));
