# Chitturi Vidyalayam

Learning website for school students: pick a subject and chapter, get a logical
explanation in English or Telugu, then take a test made just for you.

Phase 1 covers **Class 8, CBSE, NCERT** (Mathematics, Science, Social Science, English).
It works on phones, tablets, foldables and desktops, in Chrome, Safari, Edge, Firefox
and Comet, and can be installed to the home screen like an app.

## Tech

- [Next.js](https://nextjs.org) 16 (App Router, TypeScript, Tailwind CSS 4)
- [Supabase](https://supabase.com) for logins, the database and file storage
- Hosted on [Vercel](https://vercel.com); domain at GoDaddy

## Run it locally

```bash
npm install
cp .env.example .env.local   # optional at first, see below
npm run dev                  # http://localhost:3000
```

Without Supabase keys the site still runs: anyone can browse subjects and chapters,
and the login buttons are hidden.

## Switch on logins (Supabase)

1. Create a free project at supabase.com (region: Mumbai, `ap-south-1`).
2. Open **SQL Editor**, paste `supabase/migrations/0001_profiles_and_roles.sql`, and run it.
3. In **Project Settings > API**, copy the project URL and the publishable key into
   `.env.local` (and into Vercel, below).
4. In **Authentication > URL Configuration**, set the Site URL to
   `https://www.chitturividyalayam.com` and add `http://localhost:3000` as a redirect URL.
5. In **Authentication > Email Templates > Confirm signup**, change the link to
   `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email`.

### Make someone staff

Every sign-up is a student. Once there is one admin, they can change anyone's role at
**Staff dashboard > Users**. To make the first admin, sign up, then run in the SQL Editor:

```sql
update public.profiles set role = 'admin'
where id = (select id from auth.users where email = 'you@example.com');
```

## Switch on explanations (Claude AI)

1. Run `supabase/migrations/0002_explanations.sql` in the Supabase SQL Editor.
2. Create a Claude API key at platform.claude.com (Settings > API keys) and add it as
   `ANTHROPIC_API_KEY`. Set a monthly spend limit there too.
3. Add the Supabase **secret** key as `SUPABASE_SECRET_KEY` (server only, never shared).

How it works:

- The first time anyone opens a chapter in a language, Claude (`claude-opus-5-5`) writes a
  full step-by-step explanation, streamed to the screen as it is written. It is then saved
  and every other student gets it instantly at no extra cost.
- "Explain more simply" and typed questions are answered fresh for each student. Each
  student can make `AI_DAILY_LIMIT` (default 20) of these a day.
- Explanations follow any study material staff add for that chapter. Until the upload
  screen arrives in step 4, staff can paste text into the `study_materials` table in the
  Supabase Table Editor (`subject` and `chapter` use the slugs in the URL, such as
  `science` and `ch-3`).
- After changing the teaching instructions in `src/lib/ai/explain.ts`, bump
  `PROMPT_VERSION` so saved explanations are written again.

Rough cost: about ₹10 to ₹15 per saved chapter explanation (written once per language),
and about ₹4 to ₹5 per "simpler" or question answer.

## Switch on tests

Run `supabase/migrations/0003_exams.sql` in the Supabase SQL Editor. Tests use the same
Claude and Supabase keys as explanations.

How it works:

- From any chapter, a student picks multiple choice (10 questions), written answers
  (4 short + 2 long) or mixed (6 + 3 + 1). Claude writes a new paper just for them, in
  their language, avoiding questions they have already had on that chapter.
- There is no time limit. Answers are saved on the device as they go, so closing the
  browser loses nothing. Each student can start `EXAM_DAILY_LIMIT` (default 5) tests a day.
- On submit, multiple choice is marked at once and Claude drafts marks and comments for
  written answers in the background.
- Students only see "submitted". Marks, answers and AI comments are shown to staff at
  **Staff dashboard > Test results**. The correct answers never reach the student's browser.

Rough cost: about ₹8 to ₹12 per paper, plus ₹2 to ₹4 to mark written answers.

## Staff tools

Run `supabase/migrations/0004_staff_tools.sql` in the Supabase SQL Editor.

- **Study materials** (`/staff/materials`): upload a PDF or text file, or paste notes, for any
  chapter. The text is read out of the file (Claude reads scanned pages and PDFs whose
  Telugu text doesn't extract cleanly), explanations and tests for that chapter follow it,
  and the chapter's saved explanations are written again. Students see shared materials
  on the chapter page.
- **Test results** (`/staff/results`): open a test to see every answer, adjust the AI's draft
  marks for written answers, and mark it reviewed.
- **Users** (`/staff/users`): admins make teachers staff or admin.

## Deploy (Vercel + GoDaddy)

1. Import this GitHub repo at vercel.com/new. Add the variables from
   `.env.example`, with `NEXT_PUBLIC_SITE_URL=https://www.chitturividyalayam.com`.
2. In Vercel **Settings > Domains**, add `chitturividyalayam.com` and
   `www.chitturividyalayam.com`.
3. In GoDaddy **DNS**, set the records Vercel shows (usually an `A` record for `@`
   and a `CNAME` for `www`).

## Project layout

| Path | What it is |
| --- | --- |
| `src/data/curriculum.ts` | Grades, subjects and chapters (English + Telugu titles) |
| `src/lib/i18n/` | English and Telugu text for the whole site |
| `src/lib/supabase/` | Login and database helpers |
| `src/lib/ai/explain.ts` | The AI teacher's instructions and the Claude API call |
| `src/app/api/explain/` | Streams explanations; saves them and applies the daily limit |
| `src/lib/ai/exam.ts` | Writes each student's paper and drafts marks for written answers |
| `src/app/actions/exam.ts` | Starts and submits tests |
| `src/app/exam/` | The test page students answer on |
| `src/app/staff/` | Staff dashboard: results and review, study materials, users |
| `src/app/actions/staff.ts` | Saves materials, reviewed marks and roles |
| `src/lib/materials.ts` | Reads the text out of uploaded PDFs |
| `src/components/Explainer.tsx` | Explanation, "explain more simply" and questions on the chapter page |
| `src/proxy.ts` | Keeps logins fresh; asks for login before opening a chapter or the staff area |
| `src/app/learn/` | Subject, chapter list and chapter pages |
| `src/app/staff/` | Staff dashboard |
| `supabase/migrations/` | Database setup scripts, run in order |

## Roadmap

1. **Foundation**: app, logins, Class 8 syllabus, English/Telugu
2. **Explanations**: step-by-step AI explanations per chapter, grounded in NCERT and uploaded materials
3. **Exams**: a different paper for every student, MCQ and written answers, results for staff only
4. **Staff dashboard and launch**: uploads, results, answer review, go live on the domain (this step)
