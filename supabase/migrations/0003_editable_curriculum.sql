-- Subjects and chapters move into the database so admins can add, edit and remove them.
-- Run once in Supabase: SQL Editor > New query > paste > Run. Existing study materials keep their chapter.

create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  name_en text not null check (char_length(name_en) between 1 and 100),
  name_te text not null default '',
  book text not null default '',
  icon text not null default '📘',
  position int not null default 0,
  created_at timestamptz not null default now()
);

create table public.chapters (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects (id) on delete cascade,
  part smallint check (part between 1 and 9),
  number int not null check (number between 0 and 999),
  title_en text not null check (char_length(title_en) between 1 and 200),
  title_te text not null default '',
  created_at timestamptz not null default now()
);
create index chapters_subject_idx on public.chapters (subject_id, part, number);

alter table public.subjects enable row level security;
alter table public.chapters enable row level security;

create policy "Approved students and admins read subjects"
  on public.subjects for select to authenticated using ((select public.can_read_materials()));
create policy "Admins add subjects"
  on public.subjects for insert to authenticated with check ((select public.is_admin()));
create policy "Admins edit subjects"
  on public.subjects for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Admins delete subjects"
  on public.subjects for delete to authenticated using ((select public.is_admin()));

create policy "Approved students and admins read chapters"
  on public.chapters for select to authenticated using ((select public.can_read_materials()));
create policy "Admins add chapters"
  on public.chapters for insert to authenticated with check ((select public.is_admin()));
create policy "Admins edit chapters"
  on public.chapters for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Admins delete chapters"
  on public.chapters for delete to authenticated using ((select public.is_admin()));

grant select, insert, update, delete on public.subjects, public.chapters to authenticated;

-- Materials now point at a chapter row. A chapter (or subject) with files can't be deleted until its files are.
alter table public.materials add column chapter_id uuid references public.chapters (id) on delete restrict;

-- Admins can rename materials.
create policy "Admins edit materials"
  on public.materials for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
grant update (title) on public.materials to authenticated;

-- Class 8 CBSE (NCERT 2025-26 books) as the starting list.
insert into public.subjects (id, name_en, name_te, book, icon, position) values
  ('f8353219-5472-475e-98e6-268419649a5e', 'Mathematics', 'గణితం', 'Ganita Prakash (Part 1 & 2)', '➗', 1),
  ('bba478bd-b1fc-4e19-9eb2-9b422186acf4', 'Science', 'విజ్ఞాన శాస్త్రం', 'Curiosity', '🔬', 2),
  ('8abac2ab-7d05-4a15-957a-abc0bfe7e17e', 'Social Science', 'సాంఘిక శాస్త్రం', 'Exploring Society: India and Beyond (Part 1 & 2)', '🌏', 3),
  ('76640a71-58a4-4eb4-91e9-110dc3887f85', 'English', 'ఇంగ్లీష్', 'Poorvi', '📖', 4);

insert into public.chapters (id, subject_id, part, number, title_en, title_te) values
  ('fd1a1746-8957-47cb-9b32-d4c8b731e251', 'f8353219-5472-475e-98e6-268419649a5e', 1, 1, 'A Square and a Cube', 'చతురస్రం మరియు ఘనం'),
  ('5ebf0a9c-c4dd-48b5-956a-6f6c34c3d9ba', 'f8353219-5472-475e-98e6-268419649a5e', 1, 2, 'Power Play', 'ఘాతాల ఆట'),
  ('c4cb089c-814f-491c-9cef-e10a0c4090df', 'f8353219-5472-475e-98e6-268419649a5e', 1, 3, 'A Story of Numbers', 'సంఖ్యల కథ'),
  ('48e5f8be-78d4-4810-9c24-8903f956928f', 'f8353219-5472-475e-98e6-268419649a5e', 1, 4, 'Quadrilaterals', 'చతుర్భుజాలు'),
  ('9331210e-d728-4909-96f1-0b7684168c8d', 'f8353219-5472-475e-98e6-268419649a5e', 1, 5, 'Number Play', 'సంఖ్యలతో ఆట'),
  ('39f7ceb9-b1d6-45ac-a863-a6434f336665', 'f8353219-5472-475e-98e6-268419649a5e', 1, 6, 'We Distribute, Yet Things Multiply', 'పంచుతాం, అయినా గుణిస్తాయి'),
  ('9c5f9b5b-f47b-49e8-9c62-62e37dddc09c', 'f8353219-5472-475e-98e6-268419649a5e', 1, 7, 'Proportional Reasoning – 1', 'అనుపాత తార్కికం – 1'),
  ('56a2c699-cc52-476f-8f01-fd0d6208dc3d', 'f8353219-5472-475e-98e6-268419649a5e', 2, 1, 'Fractions in Disguise', 'మారువేషంలో భిన్నాలు'),
  ('177d3995-c9e3-48bd-a3d0-af139dbd0e33', 'f8353219-5472-475e-98e6-268419649a5e', 2, 2, 'The Baudhayana–Pythagoras Theorem', 'బౌధాయన–పైథాగరస్ సిద్ధాంతం'),
  ('b7f5a4d8-8cef-4f6b-a978-8773347488f8', 'f8353219-5472-475e-98e6-268419649a5e', 2, 3, 'Proportional Reasoning – 2', 'అనుపాత తార్కికం – 2'),
  ('2f88ea95-c5d6-436a-b59b-e96f43f53e55', 'f8353219-5472-475e-98e6-268419649a5e', 2, 4, 'Exploring Some Geometric Themes', 'కొన్ని జ్యామితీయ అంశాల అన్వేషణ'),
  ('ce198df3-535f-4312-84d9-91a666d5f895', 'f8353219-5472-475e-98e6-268419649a5e', 2, 5, 'Tales by Dots and Lines', 'చుక్కలు మరియు గీతలు చెప్పే కథలు'),
  ('2001b6bd-472d-424d-a40e-d8cbf1d9a723', 'f8353219-5472-475e-98e6-268419649a5e', 2, 6, 'Algebra Play', 'బీజగణితంతో ఆట'),
  ('e2b91981-e5f4-4e88-9848-7025a7b52543', 'f8353219-5472-475e-98e6-268419649a5e', 2, 7, 'Area', 'వైశాల్యం'),
  ('1e5abb21-e02c-4c17-a8fa-32ad8f9c0d5f', 'bba478bd-b1fc-4e19-9eb2-9b422186acf4', null, 1, 'Exploring the Investigative World of Science', 'విజ్ఞాన శాస్త్ర పరిశోధనా ప్రపంచం'),
  ('feb6001b-c44c-4b3a-9920-673d08ab7c2c', 'bba478bd-b1fc-4e19-9eb2-9b422186acf4', null, 2, 'The Invisible Living World: Beyond Our Naked Eye', 'కంటికి కనిపించని జీవ ప్రపంచం'),
  ('f21bb225-aea8-4e69-9313-e638209b5085', 'bba478bd-b1fc-4e19-9eb2-9b422186acf4', null, 3, 'Health: The Ultimate Treasure', 'ఆరోగ్యమే మహాభాగ్యం'),
  ('15658218-2c36-4a54-b897-7f45eaea963c', 'bba478bd-b1fc-4e19-9eb2-9b422186acf4', null, 4, 'Electricity: Magnetic and Heating Effects', 'విద్యుత్: అయస్కాంత మరియు ఉష్ణ ఫలితాలు'),
  ('06245da8-21a3-4310-ac1c-54362f9f6217', 'bba478bd-b1fc-4e19-9eb2-9b422186acf4', null, 5, 'Exploring Forces', 'బలాల అన్వేషణ'),
  ('caef304e-c820-4f05-99d1-e00e548653da', 'bba478bd-b1fc-4e19-9eb2-9b422186acf4', null, 6, 'Pressure, Winds, Storms, and Cyclones', 'పీడనం, గాలులు, తుఫానులు మరియు చక్రవాతాలు'),
  ('d5fca58d-25eb-4e18-bba8-5a784b5479a3', 'bba478bd-b1fc-4e19-9eb2-9b422186acf4', null, 7, 'Particulate Nature of Matter', 'పదార్థం యొక్క కణ స్వభావం'),
  ('4bfbbdd1-6315-4262-bded-e3f14bdd5067', 'bba478bd-b1fc-4e19-9eb2-9b422186acf4', null, 8, 'Nature of Matter: Elements, Compounds, and Mixtures', 'పదార్థ స్వభావం: మూలకాలు, సమ్మేళనాలు మరియు మిశ్రమాలు'),
  ('40772af4-7b16-469d-b359-1d879d07ec22', 'bba478bd-b1fc-4e19-9eb2-9b422186acf4', null, 9, 'The Amazing World of Solutes, Solvents, and Solutions', 'ద్రావితాలు, ద్రావణులు మరియు ద్రావణాల అద్భుత ప్రపంచం'),
  ('55a477b8-4645-49af-8379-fefbd0805f47', 'bba478bd-b1fc-4e19-9eb2-9b422186acf4', null, 10, 'Light: Mirrors and Lenses', 'కాంతి: దర్పణాలు మరియు కటకాలు'),
  ('7adac8b7-caa6-4702-99f5-6f3d15672b86', 'bba478bd-b1fc-4e19-9eb2-9b422186acf4', null, 11, 'Keeping Time with the Skies', 'ఆకాశంతో కాలాన్ని లెక్కించడం'),
  ('4bd9db63-e8a0-4e9c-aae5-e58bf394b9c3', 'bba478bd-b1fc-4e19-9eb2-9b422186acf4', null, 12, 'How Nature Works in Harmony', 'ప్రకృతి సామరస్యంగా ఎలా పనిచేస్తుంది'),
  ('ec1ab078-84fc-4876-96cb-ee91e9f6f637', 'bba478bd-b1fc-4e19-9eb2-9b422186acf4', null, 13, 'Our Home: Earth, a Unique Life-Sustaining Planet', 'మన ఇల్లు: జీవానికి ఆధారమైన ప్రత్యేక గ్రహం భూమి'),
  ('06bb8dd1-f32f-4799-acee-cd134c649461', '8abac2ab-7d05-4a15-957a-abc0bfe7e17e', 1, 1, 'Natural Resources and Their Use', 'సహజ వనరులు మరియు వాటి వినియోగం'),
  ('f600b767-811c-4124-bbcb-73b4426f13c3', '8abac2ab-7d05-4a15-957a-abc0bfe7e17e', 1, 2, 'Reshaping India''s Political Map', 'భారత రాజకీయ పటం పునర్నిర్మాణం'),
  ('e756346f-48f2-403b-a680-a6e0e33bab06', '8abac2ab-7d05-4a15-957a-abc0bfe7e17e', 1, 3, 'The Rise of the Marathas', 'మరాఠాల ఆవిర్భావం'),
  ('fd805b83-3004-499c-a80c-7c9fee67ce98', '8abac2ab-7d05-4a15-957a-abc0bfe7e17e', 1, 4, 'The Colonial Era in India', 'భారతదేశంలో వలస పాలనా కాలం'),
  ('36a067ae-3a1b-4eca-aa07-c5e993ae7d4a', '8abac2ab-7d05-4a15-957a-abc0bfe7e17e', 1, 5, 'Universal Franchise and India''s Electoral System', 'సార్వత్రిక వయోజన ఓటు హక్కు మరియు భారత ఎన్నికల వ్యవస్థ'),
  ('bcdce2f9-47ae-4592-896a-2840d280ada1', '8abac2ab-7d05-4a15-957a-abc0bfe7e17e', 1, 6, 'The Parliamentary System: Legislature and Executive', 'పార్లమెంటరీ వ్యవస్థ: శాసన మరియు కార్యనిర్వాహక వ్యవస్థలు'),
  ('ff51d893-4a17-4efa-941c-667b4192bbbc', '8abac2ab-7d05-4a15-957a-abc0bfe7e17e', 1, 7, 'Factors of Production', 'ఉత్పత్తి కారకాలు'),
  ('024e7c16-a7fd-4b4d-89d7-1e28808ba794', '8abac2ab-7d05-4a15-957a-abc0bfe7e17e', 2, 1, 'World Geography: Some Glimpses', 'ప్రపంచ భూగోళశాస్త్రం: కొన్ని సంగ్రహావలోకనాలు'),
  ('07d0a1d5-2472-4107-9c6e-5dba4e1e4b9a', '8abac2ab-7d05-4a15-957a-abc0bfe7e17e', 2, 2, 'India''s Long Road to Independence', 'స్వాతంత్ర్యానికి భారతదేశపు సుదీర్ఘ ప్రయాణం'),
  ('5efd17f3-8d48-47e1-a549-85c57f7dc63e', '8abac2ab-7d05-4a15-957a-abc0bfe7e17e', 2, 3, 'A Journey Through Indian Architecture', 'భారతీయ వాస్తుశిల్పం గుండా ఒక ప్రయాణం'),
  ('0528b4f8-088d-4a47-a76e-f0404230de0e', '8abac2ab-7d05-4a15-957a-abc0bfe7e17e', 2, 4, 'The Role of the Judiciary in Our Society', 'మన సమాజంలో న్యాయవ్యవస్థ పాత్ర'),
  ('b85e793b-b6f8-4a2e-b583-b47585a056f1', '8abac2ab-7d05-4a15-957a-abc0bfe7e17e', 2, 5, 'Citizenship: Rights and Duties', 'పౌరసత్వం: హక్కులు మరియు విధులు'),
  ('0d7c7bac-aab0-43ee-af0a-8fccadca8607', '8abac2ab-7d05-4a15-957a-abc0bfe7e17e', 2, 6, 'Dynamics of Population', 'జనాభా గతిశీలత'),
  ('487406ef-c6f8-4584-b50c-47ce758e7c56', '8abac2ab-7d05-4a15-957a-abc0bfe7e17e', 2, 7, 'India''s Urban Landscape', 'భారతదేశ పట్టణ స్వరూపం'),
  ('cf14419f-7bf4-442f-8ebd-add94582a3ad', '8abac2ab-7d05-4a15-957a-abc0bfe7e17e', 2, 8, 'Cultural Currents: 13th to 17th Centuries', 'సాంస్కృతిక ప్రవాహాలు: 13వ నుండి 17వ శతాబ్దాలు'),
  ('a35a1785-febb-4ac8-b8be-0ce918962ff7', '76640a71-58a4-4eb4-91e9-110dc3887f85', null, 1, 'The Wit that Won Hearts', 'హృదయాలను గెలిచిన చమత్కారం'),
  ('ec04773d-f199-49fa-98cc-76a6856e8126', '76640a71-58a4-4eb4-91e9-110dc3887f85', null, 2, 'A Concrete Example', 'ఒక స్పష్టమైన ఉదాహరణ'),
  ('372c2fae-bf80-4da2-9011-f16ca11fce70', '76640a71-58a4-4eb4-91e9-110dc3887f85', null, 3, 'Wisdom Paves the Way', 'జ్ఞానం దారి చూపుతుంది'),
  ('90b78337-a21e-4f36-8b05-2f3365edad71', '76640a71-58a4-4eb4-91e9-110dc3887f85', null, 4, 'A Tale of Valour: Major Somnath Sharma and the Battle of Badgam', 'శౌర్య గాథ: మేజర్ సోమనాథ్ శర్మ మరియు బద్గాం యుద్ధం'),
  ('be5bcf87-ef08-4ee2-b760-ef74b2218a75', '76640a71-58a4-4eb4-91e9-110dc3887f85', null, 5, 'Somebody''s Mother', 'ఎవరో ఒకరి తల్లి'),
  ('1908f199-9dfa-4025-ac07-4cdcc4b25dd9', '76640a71-58a4-4eb4-91e9-110dc3887f85', null, 6, 'Verghese Kurien – I Too Had A Dream', 'వర్గీస్ కురియన్ – నాకూ ఒక కల ఉంది'),
  ('d3657b9b-5ede-4f07-9bfd-c983577864c1', '76640a71-58a4-4eb4-91e9-110dc3887f85', null, 7, 'The Case of the Fifth Word', 'ఐదవ పదం కేసు'),
  ('96800712-0e1b-4fe3-9f38-4525b264fcd0', '76640a71-58a4-4eb4-91e9-110dc3887f85', null, 8, 'The Magic Brush of Dreams', 'కలల మాయా కుంచె'),
  ('19859013-1713-4bec-bdef-1e81038b2ba0', '76640a71-58a4-4eb4-91e9-110dc3887f85', null, 9, 'Spectacular Wonders', 'అద్భుతమైన వింతలు'),
  ('eacfedfd-bbc0-4600-9b50-d0c2f9f873d7', '76640a71-58a4-4eb4-91e9-110dc3887f85', null, 10, 'The Cherry Tree', 'చెర్రీ చెట్టు'),
  ('8138f4d0-de7d-42b2-8108-f431913f6763', '76640a71-58a4-4eb4-91e9-110dc3887f85', null, 11, 'Harvest Hymn', 'పంట గీతం'),
  ('21ebcdc3-1f44-4eb2-9070-0b65c795bbf3', '76640a71-58a4-4eb4-91e9-110dc3887f85', null, 12, 'Waiting for the Rain', 'వాన కోసం ఎదురుచూపు'),
  ('654f3b24-74ef-4522-acbf-1ee6e22273d0', '76640a71-58a4-4eb4-91e9-110dc3887f85', null, 13, 'Feathered Friend', 'రెక్కల నేస్తం'),
  ('ed1e0ebb-c051-40f9-ac1c-1803ab13ecdb', '76640a71-58a4-4eb4-91e9-110dc3887f85', null, 14, 'Magnifying Glass', 'భూతద్దం'),
  ('b5eded51-9449-4f20-9739-814b2920e53e', '76640a71-58a4-4eb4-91e9-110dc3887f85', null, 15, 'Bibha Choudhuri: The Beam of Light that Lit the Path for Women in Indian Science', 'బిభా చౌధురి: భారతీయ విజ్ఞానంలో మహిళలకు దారి చూపిన కాంతి కిరణం');

update public.materials m set chapter_id = v.id
from (values
  ('mathematics', 'ch-1', 'fd1a1746-8957-47cb-9b32-d4c8b731e251'::uuid),
  ('mathematics', 'ch-2', '5ebf0a9c-c4dd-48b5-956a-6f6c34c3d9ba'::uuid),
  ('mathematics', 'ch-3', 'c4cb089c-814f-491c-9cef-e10a0c4090df'::uuid),
  ('mathematics', 'ch-4', '48e5f8be-78d4-4810-9c24-8903f956928f'::uuid),
  ('mathematics', 'ch-5', '9331210e-d728-4909-96f1-0b7684168c8d'::uuid),
  ('mathematics', 'ch-6', '39f7ceb9-b1d6-45ac-a863-a6434f336665'::uuid),
  ('mathematics', 'ch-7', '9c5f9b5b-f47b-49e8-9c62-62e37dddc09c'::uuid),
  ('mathematics', 'ch-8', '56a2c699-cc52-476f-8f01-fd0d6208dc3d'::uuid),
  ('mathematics', 'ch-9', '177d3995-c9e3-48bd-a3d0-af139dbd0e33'::uuid),
  ('mathematics', 'ch-10', 'b7f5a4d8-8cef-4f6b-a978-8773347488f8'::uuid),
  ('mathematics', 'ch-11', '2f88ea95-c5d6-436a-b59b-e96f43f53e55'::uuid),
  ('mathematics', 'ch-12', 'ce198df3-535f-4312-84d9-91a666d5f895'::uuid),
  ('mathematics', 'ch-13', '2001b6bd-472d-424d-a40e-d8cbf1d9a723'::uuid),
  ('mathematics', 'ch-14', 'e2b91981-e5f4-4e88-9848-7025a7b52543'::uuid),
  ('science', 'ch-1', '1e5abb21-e02c-4c17-a8fa-32ad8f9c0d5f'::uuid),
  ('science', 'ch-2', 'feb6001b-c44c-4b3a-9920-673d08ab7c2c'::uuid),
  ('science', 'ch-3', 'f21bb225-aea8-4e69-9313-e638209b5085'::uuid),
  ('science', 'ch-4', '15658218-2c36-4a54-b897-7f45eaea963c'::uuid),
  ('science', 'ch-5', '06245da8-21a3-4310-ac1c-54362f9f6217'::uuid),
  ('science', 'ch-6', 'caef304e-c820-4f05-99d1-e00e548653da'::uuid),
  ('science', 'ch-7', 'd5fca58d-25eb-4e18-bba8-5a784b5479a3'::uuid),
  ('science', 'ch-8', '4bfbbdd1-6315-4262-bded-e3f14bdd5067'::uuid),
  ('science', 'ch-9', '40772af4-7b16-469d-b359-1d879d07ec22'::uuid),
  ('science', 'ch-10', '55a477b8-4645-49af-8379-fefbd0805f47'::uuid),
  ('science', 'ch-11', '7adac8b7-caa6-4702-99f5-6f3d15672b86'::uuid),
  ('science', 'ch-12', '4bd9db63-e8a0-4e9c-aae5-e58bf394b9c3'::uuid),
  ('science', 'ch-13', 'ec1ab078-84fc-4876-96cb-ee91e9f6f637'::uuid),
  ('social-science', 'ch-1', '06bb8dd1-f32f-4799-acee-cd134c649461'::uuid),
  ('social-science', 'ch-2', 'f600b767-811c-4124-bbcb-73b4426f13c3'::uuid),
  ('social-science', 'ch-3', 'e756346f-48f2-403b-a680-a6e0e33bab06'::uuid),
  ('social-science', 'ch-4', 'fd805b83-3004-499c-a80c-7c9fee67ce98'::uuid),
  ('social-science', 'ch-5', '36a067ae-3a1b-4eca-aa07-c5e993ae7d4a'::uuid),
  ('social-science', 'ch-6', 'bcdce2f9-47ae-4592-896a-2840d280ada1'::uuid),
  ('social-science', 'ch-7', 'ff51d893-4a17-4efa-941c-667b4192bbbc'::uuid),
  ('social-science', 'ch-8', '024e7c16-a7fd-4b4d-89d7-1e28808ba794'::uuid),
  ('social-science', 'ch-9', '07d0a1d5-2472-4107-9c6e-5dba4e1e4b9a'::uuid),
  ('social-science', 'ch-10', '5efd17f3-8d48-47e1-a549-85c57f7dc63e'::uuid),
  ('social-science', 'ch-11', '0528b4f8-088d-4a47-a76e-f0404230de0e'::uuid),
  ('social-science', 'ch-12', 'b85e793b-b6f8-4a2e-b583-b47585a056f1'::uuid),
  ('social-science', 'ch-13', '0d7c7bac-aab0-43ee-af0a-8fccadca8607'::uuid),
  ('social-science', 'ch-14', '487406ef-c6f8-4584-b50c-47ce758e7c56'::uuid),
  ('social-science', 'ch-15', 'cf14419f-7bf4-442f-8ebd-add94582a3ad'::uuid),
  ('english', 'ch-1', 'a35a1785-febb-4ac8-b8be-0ce918962ff7'::uuid),
  ('english', 'ch-2', 'ec04773d-f199-49fa-98cc-76a6856e8126'::uuid),
  ('english', 'ch-3', '372c2fae-bf80-4da2-9011-f16ca11fce70'::uuid),
  ('english', 'ch-4', '90b78337-a21e-4f36-8b05-2f3365edad71'::uuid),
  ('english', 'ch-5', 'be5bcf87-ef08-4ee2-b760-ef74b2218a75'::uuid),
  ('english', 'ch-6', '1908f199-9dfa-4025-ac07-4cdcc4b25dd9'::uuid),
  ('english', 'ch-7', 'd3657b9b-5ede-4f07-9bfd-c983577864c1'::uuid),
  ('english', 'ch-8', '96800712-0e1b-4fe3-9f38-4525b264fcd0'::uuid),
  ('english', 'ch-9', '19859013-1713-4bec-bdef-1e81038b2ba0'::uuid),
  ('english', 'ch-10', 'eacfedfd-bbc0-4600-9b50-d0c2f9f873d7'::uuid),
  ('english', 'ch-11', '8138f4d0-de7d-42b2-8108-f431913f6763'::uuid),
  ('english', 'ch-12', '21ebcdc3-1f44-4eb2-9070-0b65c795bbf3'::uuid),
  ('english', 'ch-13', '654f3b24-74ef-4522-acbf-1ee6e22273d0'::uuid),
  ('english', 'ch-14', 'ed1e0ebb-c051-40f9-ac1c-1803ab13ecdb'::uuid),
  ('english', 'ch-15', 'b5eded51-9449-4f20-9739-814b2920e53e'::uuid)
) as v(subject, chapter, id)
where m.subject = v.subject and m.chapter = v.chapter;

-- Files whose chapter couldn't be matched are removed from the list (their storage files stay).
delete from public.materials where chapter_id is null;
alter table public.materials alter column chapter_id set not null;
drop index if exists public.materials_chapter_idx;
alter table public.materials drop column subject, drop column chapter;
create index materials_chapter_idx on public.materials (chapter_id, created_at);
