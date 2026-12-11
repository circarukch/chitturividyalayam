-- Hindi as a third teaching language for the tutors (alongside English and Telugu).
-- Adds Hindi names and hello messages for tutors, and lets lessons and questions be in Hindi.
-- Run once in Supabase: SQL Editor > New query > paste > Run. Safe to run again.

-- 1. Lessons and questions may be in Hindi ('hi').
alter table public.lessons drop constraint if exists lessons_lang_check;
alter table public.lessons add constraint lessons_lang_check check (lang in ('en', 'te', 'hi'));
alter table public.tutor_questions drop constraint if exists tutor_questions_lang_check;
alter table public.tutor_questions add constraint tutor_questions_lang_check check (lang in ('en', 'te', 'hi'));

-- 2. Each tutor's name and hello message in Hindi.
alter table public.tutors
  add column if not exists name_hi text not null default '',
  add column if not exists intro_hi text not null default '';
alter table public.tutors drop constraint if exists tutors_hindi_check;
alter table public.tutors add constraint tutors_hindi_check
  check (char_length(name_hi) <= 60 and char_length(intro_hi) <= 500);

-- 3. Hindi for the two starting tutors (only where it is still empty, so admin edits are kept).
update public.tutors set
  name_hi = 'कविता',
  intro_hi = 'नमस्ते! मैं कविता हूँ। मैं हर अध्याय को रोज़मर्रा के उदाहरणों के साथ, कदम-दर-कदम समझाऊँगी। कुछ भी पूछिए!'
where voice = 'kavitha' and name = 'Kavitha' and name_hi = '';
update public.tutors set
  name_hi = 'तरुण',
  intro_hi = 'नमस्ते! मैं तरुण हूँ। हम साथ मिलकर समझेंगे कि चीज़ें ऐसी क्यों होती हैं, सिर्फ़ रटेंगे नहीं। चलो, सीखते हैं!'
where voice = 'tarun' and name = 'Tarun' and name_hi = '';
