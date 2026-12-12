-- Usage report: what the AI tutors cost, so admins can see spend, balance and where to save.
-- Every call to Claude (lessons, answers, question checks, reading study material) and every new
-- Sarvam recording is logged with its tokens or characters and its cost.
-- Run once in Supabase: SQL Editor > New query > paste > Run. Safe to run again.

-- 1. One row per paid call.
create table if not exists public.ai_usage (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  -- 'claude' (Anthropic, charged in US dollars) or 'voice' (Sarvam AI, charged in rupees).
  service text not null check (service in ('claude', 'voice')),
  activity text not null check (activity in (
    'lesson',          -- a lesson written the first time someone opened the chapter
    'lesson_batch',    -- a lesson written by "Prepare lessons ahead" (half price)
    'question',        -- a tutor's answer to a question
    'question_check',  -- the child-safety check on a question
    'material_read',   -- Claude reading a scanned PDF or picture of study material
    'tutor_check',     -- "Check the tutors now"
    'voice_lesson',    -- recording a lesson in a tutor's voice
    'voice_answer',    -- recording an answer
    'voice_intro',     -- recording a tutor's hello
    'voice_greeting',  -- recording a tutor greeting a student by name before a lesson
    'voice_sample'     -- an admin trying a voice
  )),
  -- Who caused it: an admin (preparing, previewing, checking) or a student (learning).
  paid_for text not null check (paid_for in ('admin', 'student')),
  user_id uuid references public.profiles (id) on delete set null,
  chapter_id uuid references public.chapters (id) on delete set null,
  lang text,
  tutor_id uuid references public.tutors (id) on delete set null,
  voice text,
  model text,
  input_tokens int not null default 0,
  output_tokens int not null default 0,
  cache_write_tokens int not null default 0,
  cache_read_tokens int not null default 0,
  characters int not null default 0,
  cost_usd numeric(12, 6) not null default 0,
  cost_inr numeric(12, 4) not null default 0,
  -- true for rows worked out from what was saved before logging started (not measured).
  estimated boolean not null default false,
  -- Set for a batch lesson ("batch id/lesson"), so it is counted once even if two admins open the Tutors tab together.
  ref text unique
);

create index if not exists ai_usage_created_at on public.ai_usage (created_at);

alter table public.ai_usage enable row level security;
drop policy if exists "Admins read usage" on public.ai_usage;
create policy "Admins read usage" on public.ai_usage for select to authenticated using ((select public.is_admin()));
grant select on public.ai_usage to authenticated;
grant all on public.ai_usage to service_role;

-- 2. Credit readings and top-ups that admins type in from the Anthropic and Sarvam dashboards.
-- Neither service lets a website read the balance, so the report starts from the latest reading
-- and takes off what has been used since.
create table if not exists public.ai_credits (
  id bigint generated always as identity primary key,
  service text not null check (service in ('claude', 'voice')),
  -- 'balance': what the dashboard showed at that time. 'topup': credit bought after that.
  kind text not null check (kind in ('balance', 'topup')),
  -- US dollars for Claude, rupees for Sarvam.
  amount numeric(12, 2) not null check (amount >= 0 and amount < 100000000),
  at timestamptz not null default now(),
  note text not null default '' check (char_length(note) <= 200),
  added_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.ai_credits enable row level security;
drop policy if exists "Admins read credits" on public.ai_credits;
create policy "Admins read credits" on public.ai_credits for select to authenticated using ((select public.is_admin()));
drop policy if exists "Admins add credits" on public.ai_credits;
create policy "Admins add credits" on public.ai_credits for insert to authenticated with check ((select public.is_admin()));
drop policy if exists "Admins delete credits" on public.ai_credits;
create policy "Admins delete credits" on public.ai_credits for delete to authenticated using ((select public.is_admin()));
grant select, insert, delete on public.ai_credits to authenticated;
grant all on public.ai_credits to service_role;

-- 3. The dollar-to-rupee rate used to show everything in rupees. Admins can change it.
create table if not exists public.usage_settings (
  id int primary key default 1 check (id = 1),
  usd_to_inr numeric(8, 2) not null default 90 check (usd_to_inr > 0 and usd_to_inr < 1000),
  updated_at timestamptz not null default now()
);
insert into public.usage_settings (id) values (1) on conflict (id) do nothing;

alter table public.usage_settings enable row level security;
drop policy if exists "Admins read usage settings" on public.usage_settings;
create policy "Admins read usage settings" on public.usage_settings for select to authenticated using ((select public.is_admin()));
drop policy if exists "Admins edit usage settings" on public.usage_settings;
create policy "Admins edit usage settings"
  on public.usage_settings for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
grant select, update on public.usage_settings to authenticated;
grant all on public.usage_settings to service_role;

-- 4. Estimates for what was used before logging started (only the first time this runs).
-- Claude: lesson length in characters gives the written tokens (about 4 characters per token in English,
-- 2.5 in Telugu and Hindi), plus as much again for the tutor's thinking, plus about 8,000 tokens of
-- instructions and study material read. Priced at Claude Opus 5.5's normal rate (US$4 in, US$20 out per
-- million tokens), as we can't tell which were prepared ahead at half price.
-- Sarvam: each saved recording's size gives its characters (about 500 bytes of MP3 per character),
-- at ₹30 per 10,000 characters. Recordings and lessons of deleted chapters are already gone and can't be counted.
do $$
begin
  if exists (select 1 from public.ai_usage where estimated) then
    return;
  end if;

  insert into public.ai_usage (created_at, service, activity, paid_for, chapter_id, lang, model, input_tokens, output_tokens, cost_usd, estimated)
  select l.created_at, 'claude', 'lesson', 'admin', l.chapter_id, l.lang, 'claude-opus-5-5', 8000, t.out_tokens,
         round((8000 * 4 + t.out_tokens * 20) / 1e6, 6), true
  from public.lessons l
  cross join lateral (select (char_length(l.body) / case when l.lang = 'en' then 4.0 else 2.5 end * 2)::int as out_tokens) t;

  insert into public.ai_usage (created_at, service, activity, paid_for, user_id, chapter_id, lang, tutor_id, model, input_tokens, output_tokens, cost_usd, estimated)
  select q.created_at, 'claude', 'question',
         case when p.role = 'admin' then 'admin' else 'student' end,
         q.user_id, q.chapter_id, q.lang, q.tutor_id, 'claude-opus-5-5', 12000, 1500,
         round((12000 * 4 + 1500 * 20) / 1e6, 6), true
  from public.tutor_questions q
  left join public.profiles p on p.id = q.user_id
  where q.answer <> '';

  insert into public.ai_usage (created_at, service, activity, paid_for, chapter_id, lang, voice, characters, cost_inr, estimated)
  select o.created_at, 'voice',
         case split_part(o.name, '/', 1) when 'lessons' then 'voice_lesson' when 'answers' then 'voice_answer'
              when 'intros' then 'voice_intro' when 'greetings' then 'voice_greeting' else 'voice_sample' end,
         'admin',
         case when split_part(o.name, '/', 1) = 'lessons'
                and exists (select 1 from public.chapters c where c.id::text = split_part(o.name, '/', 2))
              then split_part(o.name, '/', 2)::uuid end,
         case when split_part(o.name, '/', 1) = 'lessons' then split_part(o.name, '/', 3) end,
         case split_part(o.name, '/', 1) when 'lessons' then split_part(o.name, '/', 5) when 'answers' then split_part(o.name, '/', 4)
              else split_part(o.name, '/', 2) end,
         greatest(1, coalesce((o.metadata ->> 'size')::bigint, 0) / 500)::int,
         round(greatest(1, coalesce((o.metadata ->> 'size')::bigint, 0) / 500) * 0.003, 4),
         true
  from storage.objects o
  where o.bucket_id = 'tutor-audio' and o.name like '%.mp3';
end $$;
