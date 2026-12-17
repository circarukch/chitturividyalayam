-- Usage & costs is for admins only (the owner's choice, 2026-12-17).
-- Takes away the Principal's and Teachers' read rule on the three usage tables (added by staff-view-only.sql).
-- Admins keep their own rules. Changes and deletes no data. Safe to run again.
-- Run once in Supabase: SQL Editor > New query > paste > Run.

drop policy if exists "Principal and teachers read (view only)" on public.ai_usage;
drop policy if exists "Principal and teachers read (view only)" on public.ai_credits;
drop policy if exists "Principal and teachers read (view only)" on public.usage_settings;
