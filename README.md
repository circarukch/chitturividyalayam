# Chitturi Vidyalayam

Student portal for Chitturi Vidyalayam. Works on phones, tablets, foldables and
desktops, in every modern browser, and can be added to the home screen like an app.

## What it does now

- **One screen to sign up or log in:** the school logo on the left half, and on the
  right half an email box. No passwords. Every login uses a one-time code or link sent by email.
  The login lasts until the browser is closed.
- **Two roles:** Admin and Student.
- **Approval:** a new student can't use the site until an admin approves them. Until then
  they see "Waiting for approval".
- **Admin page** (`/admin`): sign-ups waiting, approved and rejected, with Approve, Reject
  and Remove access buttons.

## Tech

[Next.js](https://nextjs.org) 16 (TypeScript, Tailwind CSS 4) and [Supabase](https://supabase.com)
for email codes and the database. Hosted on [Vercel](https://vercel.com).

## Run it locally

```bash
npm install
cp .env.example .env.local   # fill in the two Supabase values
npm run dev                  # http://localhost:3000
```

## Set up Supabase

1. **SQL Editor > New query:** paste `supabase/migrations/0001_users_and_approval.sql` and run it.
2. **Authentication > Sign In / Providers > Email:** keep Email on. Turn **Confirm email** on.
3. **Authentication > URL Configuration:** set Site URL to `https://www.chitturividyalayam.com`
   and add `https://www.chitturividyalayam.com/**`, `https://chitturividyalayam.com/**`,
   `https://*.vercel.app/**` and `http://localhost:3000/**` to Redirect URLs.
4. Out of the box Supabase emails a **login link**, which works: the student taps it on the
   same device. Supabase's built-in sender only sends a few emails an hour, so for real use
   set up your own sender under **Authentication > Emails > SMTP** (for example Resend or
   Brevo, free tiers). That also unlocks **Email Templates**, where you can add the code to
   **Confirm signup** and **Magic Link**, for example:
   `<p>Your code: <strong>{{ .Token }}</strong></p><p>Or <a href="{{ .ConfirmationURL }}">log in with this link</a>.</p>`

### Make the first admin

Sign up on the site with your email, then run this in the SQL Editor:

```sql
update public.profiles set role = 'admin', status = 'approved'
where email = 'you@example.com';
```

## AI voice tutors

Admins add tutors under **Admin › Tutors** (name, Telugu name, voice, hello message). Students pick
one at `/tutors`. On any chapter page the tutor writes a full lesson from the files uploaded for that
chapter (English, Telugu or Hindi, the student's choice), reads it aloud, and answers typed or spoken questions.

- **Lessons** are written once per chapter and language by Claude (`claude-opus-5-5`) and saved in
  `lessons`, so every student after the first gets them instantly. Admins can have one rewritten
  from the chapter page after uploading new files.
- **Voices** come from [Sarvam AI](https://www.sarvam.ai) (Bulbul v3, Indian English, Telugu and Hindi).
  Each spoken piece is recorded once and kept in the private `tutor-audio` bucket.
- **Study material text** is read out of each PDF the first time a tutor needs it (scanned pages and
  old Telugu fonts are read by Claude instead) and saved in `materials.content_text`.
- Students can ask 40 questions a day. Questions are saved in `tutor_questions`; admins see the latest
  on the Tutors tab.

Needs three server-only environment variables in Vercel (see `.env.example`): `SUPABASE_SECRET_KEY`,
`ANTHROPIC_API_KEY`, `SARVAM_API_KEY`. Without them the site still works and the Tutors tab lists
what is missing. Database: `supabase/migrations/0006_tutors.sql`.

## Parent consent

Students are under 18, so a parent or guardian must agree before a student can be approved
(India's DPDP Act; Anthropic's guidelines for services used by minors). At sign-up the student gives
their parent's email, and the site emails the parent a private link (`/consent/<code>`) through Resend
(`RESEND_API_KEY`, sender `no-reply@chitturividyalayam.com`). Students can send it again (once a minute,
10 times in all); admins can resend any time. The parent reads
what the site does and keeps, confirms they are the parent and 18 or older, and agrees. They can
withdraw at the same link, which pauses the student's access. Admins can also record consent given by
phone or in person. Every consent is kept in `parent_consents` with when, how and which wording
(`CONSENT_VERSION` in `src/lib/consent.ts`). Database: `supabase/migrations/0007_parent_consent.sql`.

## Logo and colours

The school logo is `public/logo.png` (cut out of the original JPG as a circle with a see-through
background). The site's blue and orange come from the logo and are set in `src/app/globals.css`.

## Project layout

| Path | What it is |
| --- | --- |
| `src/components/SplitScreen.tsx` | Logo on the left half, content on the right |
| `src/components/AuthForm.tsx` | Sign up / log in with email and code |
| `src/app/actions/auth.ts` | Sends and checks email codes, logs out |
| `src/app/auth/callback/` | Where the login link in the email lands |
| `src/app/pending/` | "Waiting for approval" screen |
| `src/app/admin/` | Admin approvals |
| `src/app/home/` | Approved students' home (placeholder) |
| `src/lib/supabase/` | Supabase helpers; login cookies last until the browser closes |
| `supabase/migrations/` | Database setup |
