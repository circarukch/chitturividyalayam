# Chitturi Vidyalayam

Student portal for Chitturi Vidyalayam. Works on phones, tablets, foldables and
desktops, in every modern browser, and can be added to the home screen like an app.

## What it does now

- **One screen to sign up or log in:** the school logo on the left half, and on the
  right half an email box. No passwords. Every login uses a one-time code sent by email.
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
3. **Authentication > Email Templates:** in both **Confirm signup** and **Magic Link**,
   show the code instead of a link, for example:
   `<h2>Your Chitturi Vidyalayam code</h2><p>Enter this code: <strong>{{ .Token }}</strong></p>`
4. **Authentication > URL Configuration:** set Site URL to `https://www.chitturividyalayam.com`.
5. For real use, set up your own email sender under **Authentication > Emails > SMTP**.
   Supabase's built-in sender only allows a few emails an hour.

### Make the first admin

Sign up on the site with your email, then run this in the SQL Editor:

```sql
update public.profiles set role = 'admin', status = 'approved'
where email = 'you@example.com';
```

## Logo and colours

The school logo is `public/logo.png` (cut out of the original JPG as a circle with a see-through
background). The site's blue and orange come from the logo and are set in `src/app/globals.css`.

## Project layout

| Path | What it is |
| --- | --- |
| `src/components/SplitScreen.tsx` | Logo on the left half, content on the right |
| `src/components/AuthForm.tsx` | Sign up / log in with email and code |
| `src/app/actions/auth.ts` | Sends and checks email codes, logs out |
| `src/app/pending/` | "Waiting for approval" screen |
| `src/app/admin/` | Admin approvals |
| `src/app/home/` | Approved students' home (placeholder) |
| `src/lib/supabase/` | Supabase helpers; login cookies last until the browser closes |
| `supabase/migrations/` | Database setup |
