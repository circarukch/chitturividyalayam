-- Parent consent: before a student can use the site, a parent or guardian agrees online
-- (through a private link the student sends them), or an admin records consent taken by phone or in person.
-- Every consent and withdrawal is kept, with when and how it was given.
-- Run once in Supabase: SQL Editor > New query > paste > Run. Safe to run again.

-- 1. Each student gets a private, unguessable link code for their parent.
alter table public.profiles add column if not exists consent_token uuid not null default gen_random_uuid();
create unique index if not exists profiles_consent_token_idx on public.profiles (consent_token);

-- 2. The consent record.
create table if not exists public.parent_consents (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles (id) on delete cascade,
  parent_name text not null check (char_length(parent_name) between 2 and 100),
  relation text not null check (relation in ('mother', 'father', 'guardian')),
  method text not null check (method in ('online', 'admin')),
  -- Which wording the parent agreed to (see src/lib/consent.ts).
  consent_version text not null,
  agreed_at timestamptz not null default now(),
  withdrawn_at timestamptz,
  recorded_by uuid references public.profiles (id) on delete set null,
  note text check (char_length(note) <= 300),
  ip text,
  user_agent text
);
create index if not exists parent_consents_student_idx on public.parent_consents (student_id, agreed_at desc);

alter table public.parent_consents enable row level security;

drop policy if exists "Admins read consents" on public.parent_consents;
create policy "Admins read consents"
  on public.parent_consents for select to authenticated using ((select public.is_admin()));
drop policy if exists "Students read their own consent" on public.parent_consents;
create policy "Students read their own consent"
  on public.parent_consents for select to authenticated using (student_id = (select auth.uid()));

-- Only the website's server writes consents (after its own checks), so no insert/update grants here.
grant select on public.parent_consents to authenticated;
grant all on public.parent_consents to service_role;
grant select, update on public.profiles to service_role;
