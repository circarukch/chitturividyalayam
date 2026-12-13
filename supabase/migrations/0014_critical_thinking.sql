-- STEP 2 of adding Critical Thinking. Run AFTER the website update is live (step 1 = 0013_teaching_plan.sql).
-- Adds ONE new subject, "Critical Thinking", to Grade 8, with 10 starter chapters. Each chapter has a
-- teaching plan the AI tutors teach from (in English, Telugu or Hindi). Admins can edit every word later
-- on Subjects & Chapters > Critical Thinking > Edit chapter.
-- Only ADDS rows. Never changes or deletes any existing subject, chapter, file, lesson or account.
-- Run once in Supabase: SQL Editor > New query > paste > Run. Safe to run again (adds nothing the second time).

do $$
declare
  g uuid;
  s uuid := 'c7a1e5d2-3b4f-4c8e-9a61-0d2f8b7e5c13';
  n int;
begin
  -- Grade 8: the grade made when grades were added, otherwise the one grade named "Grade 8".
  select id into g from public.grades where id = '0b8a4c1e-8d2f-4f5a-9c39-2a7e6d1f0808';
  if g is null then
    select count(*) into n from public.grades where name ilike 'grade 8';
    if n <> 1 then
      raise exception 'Stopped: found % grades named Grade 8 (expected 1). Nothing was added.', n;
    end if;
    select id into g from public.grades where name ilike 'grade 8';
  end if;

  if exists (select 1 from public.subjects where id = s) then
    raise notice 'Critical Thinking is already there. Nothing was added.';
    return;
  end if;

  insert into public.subjects (id, grade_id, name_en, name_te, book, icon, position)
  values (s, g, 'Critical Thinking', 'విమర్శనాత్మక ఆలోచన', 'Chitturi Vidyalayam''s own course', '',
          coalesce((select max(position) from public.subjects where grade_id = g), 0) + 1);

  insert into public.chapters (id, subject_id, part, number, title_en, title_te, teaching_plan) values

  ('c7a1e5d2-0001-4c8e-9a61-0d2f8b7e5c13', s, null, 1, 'What Is Critical Thinking?', 'విమర్శనాత్మక ఆలోచన అంటే ఏమిటి?', $p$
This subject is the school's own course, not an NCERT textbook. It helps students think clearly, fairly and carefully, a skill most schools do not teach directly.

## What the student should be able to do after this chapter
- Say in their own words what critical thinking is: thinking carefully about what to believe and what to do, using reasons and evidence.
- Tell the difference between critical thinking and simply criticising or finding fault.
- Name the habits of a good thinker: curiosity, asking for reasons, checking evidence, being open to changing one's mind, and being fair to others.

## Key ideas to teach
1. Everyone thinks, but not every thought is careful. We often believe things because many people say them, because they are repeated, or because we want them to be true.
2. Critical thinking asks three simple questions: What exactly is being said? Why should I believe it? What else could be true?
3. "Critical" here means careful judging, like a cricket umpire who checks the replay before deciding, not someone who just complains.
4. A good thinker is willing to say "I was wrong" when the evidence shows it. This is a strength, not a weakness.
5. Critical thinking is useful everywhere: in studies, in buying things, in friendships, in reading the news, and in deciding what to do with one's time.

## Everyday Indian examples to use
- A shopkeeper says "Buy one, get one free!" Is it really cheaper than buying two of a smaller pack at the next shop?
- A classmate says "Everyone in our class has a phone." Is it really everyone?
- An old saying: "If a cat crosses your path, your work will fail." How could we check whether that is true?

## Activity to do together
Give three short statements ("This toothpaste is used by 9 out of 10 dentists", "It always rains when I forget my umbrella", "Mangoes are the best fruit") and ask the student, for each one: What is being said? What reason is given? How could we check it?

## Mistake students often make
Thinking that critical thinking means disagreeing with everything, or being rude to elders. Explain that it means asking for reasons politely and respectfully, and accepting good reasons when they are given.
$p$),

  ('c7a1e5d2-0002-4c8e-9a61-0d2f8b7e5c13', s, null, 2, 'Asking Good Questions', 'మంచి ప్రశ్నలు అడగడం', $p$
This subject is the school's own course, not an NCERT textbook.

## What the student should be able to do after this chapter
- Understand that asking questions is the starting point of all learning and discovery.
- Tell a closed question (yes or no, one fact) from an open question (how, why, what if).
- Use the "5 Ws and 1 H" (Who, What, When, Where, Why, How) to understand any situation.
- Ask follow-up questions that go deeper, including "How do you know?" and "What would change your mind?"

## Key ideas to teach
1. Scientists, detectives and journalists all start with questions. C. V. Raman wondered why the sea looks blue; that question led to the Raman effect and a Nobel Prize.
2. Closed questions get short answers ("Is it raining?"). Open questions start thinking ("Why does it rain more in Kerala than in Rajasthan?"). Both are useful, at the right time.
3. The 5 Ws and 1 H help us see the whole picture of any news, story or problem.
4. The "Why" ladder: asking "why?" several times gets to the real reason behind a problem. Example: "I was late." Why? "The bus was late." Why? "I missed the first bus." Why? "I woke up late." Why? "I slept late watching videos." Now we have found the real cause.
5. A good question is clear, about one thing, and possible to answer by looking for evidence.

## Everyday Indian examples to use
- Reading a newspaper headline: "Water shortage in the city". Who is affected? Since when? Why? What is being done?
- Asking a doctor or pharmacist politely: "What is this medicine for, and how long should I take it?" (as an example of a good question, not medical advice).

## Activity to do together
Show a simple situation: "Ravi's plants on the balcony are drying up even though he waters them every day." Ask the student to write five questions about it, then sort them into open and closed. Discuss which question would help Ravi most.

## Mistake students often make
Feeling shy about asking questions in class, thinking it shows they are weak. Explain that the best students and scientists ask the most questions, and that one student's question usually helps the whole class.
$p$),

  ('c7a1e5d2-0003-4c8e-9a61-0d2f8b7e5c13', s, null, 3, 'Facts, Opinions and Claims', 'వాస్తవాలు, అభిప్రాయాలు, వాదనలు', $p$
This subject is the school's own course, not an NCERT textbook.

## What the student should be able to do after this chapter
- Tell a fact (can be checked and proven true or false) from an opinion (a personal view, feeling or preference).
- Recognise a claim: a statement someone wants us to believe, which may or may not be backed by evidence.
- Spot words that signal opinions: best, worst, beautiful, boring, should, I feel, I think.
- Understand that opinions are not wrong, but strong opinions still need good reasons.

## Key ideas to teach
1. A fact can be checked: "The Godavari is the second longest river in India." We can look it up in a trusted atlas.
2. An opinion is a personal view: "The Godavari is the most beautiful river." Others may disagree, and both can be fair.
3. Some sentences mix both: "Hyderabad, the capital of Telangana, has the tastiest biryani." The first part is a fact, the second part is an opinion.
4. A claim is something presented as true. Advertisements, speeches and social media posts are full of claims. We should ask: What is the evidence?
5. A reasoned opinion is better than a bare opinion. "I think we should plant more trees in our school, because the playground gets very hot and trees give shade" is stronger than "Trees are good."

## Everyday Indian examples to use
- Advertisement: "India's No. 1 health drink!" Number one by what measure? Who measured it?
- Cricket talk: "Our team scored 320 runs" (fact) versus "Our team is unbeatable" (opinion).

## Activity to do together
Give eight sentences from daily life (weather, cricket, food, school, advertisements). The student marks each as Fact, Opinion or Mixed, and for each fact says how it could be checked.

## Mistake students often make
Thinking that something is a fact just because it is written in a confident way, printed, or said by many people. A fact is about whether it can be checked, not how confidently it is said.
$p$),

  ('c7a1e5d2-0004-4c8e-9a61-0d2f8b7e5c13', s, null, 4, 'Who Says So? Checking Sources and Forwards', 'ఎవరు చెప్పారు? సమాచార మూలాలను పరీక్షించడం', $p$
This subject is the school's own course, not an NCERT textbook.

## What the student should be able to do after this chapter
- Ask "Who says so, and how do they know?" about any piece of information.
- Judge whether a source is trustworthy: is it an expert, is it first-hand, does it have a reason to mislead?
- Recognise the warning signs of a false message or forward.
- Know simple steps to check before believing or sharing, and to ask a trusted adult when unsure.

## Key ideas to teach
1. Every piece of information comes from somewhere: a person, a book, a website, a video. That is its source.
2. Good sources: people who saw it themselves (first-hand), experts in that subject, official bodies (for example the India Meteorological Department for weather, or the school office for exam dates), and well-known textbooks.
3. Ask whether the source gains something if we believe it. A company selling a product will praise it.
4. Warning signs of a false forward: no name of who wrote it, "Forward this to 10 people", lots of capital letters and exclamation marks, a shocking claim, "the media is hiding this", an old photo used for a new event.
5. Check before sharing: Is it reported by more than one reliable source? Is the date right? Ask a parent or teacher. If unsure, do not forward. Sharing false news can hurt real people.

## Everyday Indian examples to use
- In 2016 a message spread that the new 2000 rupee note had a GPS chip inside it. It was not true, but many people believed and forwarded it. Ask: what could people have checked?
- A message says "School is closed tomorrow due to heavy rain!" Who should we check with? (The school's official message or the class teacher.)

## Activity to do together
Show three made-up forwards (one obviously false, one true and official-looking, one unclear). The student lists the warning signs in each and decides: believe, check first, or ignore.

## Mistake students often make
Believing something because a relative or friend sent it. The person who forwards a message is usually not its source; they may have been fooled too. Be kind but careful.
$p$),

  ('c7a1e5d2-0005-4c8e-9a61-0d2f8b7e5c13', s, null, 5, 'Spotting Hidden Assumptions', 'దాగి ఉన్న ఊహలను గుర్తించడం', $p$
This subject is the school's own course, not an NCERT textbook.

## What the student should be able to do after this chapter
- Explain what an assumption is: something we take for granted as true without saying or checking it.
- Find the unstated assumption behind an argument or decision.
- Understand that assumptions are not always wrong, but they should be noticed and checked.
- Notice assumptions about people (stereotypes) and why they are unfair.

## Key ideas to teach
1. Every argument has a visible part (what is said) and a hidden part (what is assumed). Like an iceberg, the hidden part is often bigger.
2. Example: "Priya scored 98 in maths, so she must be good at science too." Hidden assumption: being good at maths means being good at science. Is that always true?
3. Example: "This coaching centre is the best because it is the most expensive." Hidden assumption: higher price means better quality.
4. A simple test: ask "What must be true for this to make sense?" The answer is the assumption.
5. Assumptions about groups of people (based on where they come from, their language, whether they are a boy or a girl) are called stereotypes. They are unfair because each person is different. Keep this part gentle and respectful.

## Everyday Indian examples to use
- "Let us leave at 9 to reach the station by 9:30." Assumption: there will be no traffic jam.
- "My friend did not reply to my message, so she must be angry with me." Assumption: she has seen the message and chose not to reply. Maybe her phone is off.

## Activity to do together
Give five short arguments. For each, the student writes the hidden assumption and then says one way to check whether it is true.

## Mistake students often make
Thinking that finding an assumption proves the argument wrong. It does not; it only shows what needs to be checked. Many assumptions turn out to be reasonable.
$p$),

  ('c7a1e5d2-0006-4c8e-9a61-0d2f8b7e5c13', s, null, 6, 'Cause and Effect', 'కారణం మరియు ఫలితం', $p$
This subject is the school's own course, not an NCERT textbook.

## What the student should be able to do after this chapter
- Explain cause (why something happens) and effect (what happens because of it).
- Understand that one effect can have many causes, and one cause can have many effects.
- Understand that two things happening together does not prove that one causes the other (correlation is not causation).
- Recognise "it happened after, so it happened because" thinking, and look for other explanations.

## Key ideas to teach
1. Cause and effect links events: heavy rain (cause) leads to flooded roads (effect). Science, history and daily life are full of these chains.
2. Chains of causes: deforestation leads to soil erosion, which leads to silt in rivers, which leads to floods.
3. Many causes: a student's exam result depends on study time, sleep, health, understanding of the topic and even the questions asked.
4. Together is not the same as because: ice cream sales and cases of sunburn both go up in summer. Ice cream does not cause sunburn; hot sunny weather causes both. This "hidden third cause" is very common.
5. "After, so because": "I wore my lucky pen and got good marks, so the pen brought me marks." The real cause is more likely the studying. Look for a better explanation and test it.
6. A fair test (as in science): change one thing at a time and keep everything else the same.

## Everyday Indian examples to use
- More umbrellas are sold in the monsoon and more people get colds in the monsoon. Do umbrellas cause colds?
- A farmer's crop grew better after a new fertiliser. What else could have changed that year (rain, seeds, sunlight)?

## Activity to do together
Give four pairs of things that happen together. For each, the student decides: does one cause the other, is there a hidden third cause, or is it just chance? Then design a fair test for one of them.

## Mistake students often make
Jumping to the first cause that comes to mind, or believing one single cause explains a big event. Encourage asking "What else could have caused this?"
$p$),

  ('c7a1e5d2-0007-4c8e-9a61-0d2f8b7e5c13', s, null, 7, 'Traps in Reasoning', 'తర్కంలో ఉచ్చులు', $p$
This subject is the school's own course, not an NCERT textbook.

## What the student should be able to do after this chapter
- Understand that some arguments sound convincing but have a weak link in their reasoning. These are called fallacies.
- Recognise six common traps by name and by example.
- Respond to a weak argument politely by pointing at the gap in reasoning, not by attacking the person.

## Key ideas to teach (one example each, kept age-appropriate)
1. Everyone is doing it (bandwagon): "All my friends have this game, so it must be good." Popular is not the same as good or true.
2. Attacking the person instead of the idea: "Don't listen to Arjun's idea for the science fair, he failed in Hindi." His Hindi marks have nothing to do with whether the idea is good.
3. Only two choices (false choice): "Either you join the cricket team or you are not a sports person." There are many other sports and options.
4. Hasty generalisation: "I met two rude people from that town, so everyone there is rude." Two people are too few to judge a whole town.
5. Slippery slope: "If I let you watch TV for ten minutes, you will watch all night, fail your exams and ruin your life." Each step is not certain to follow.
6. Appeal to the wrong authority: "A famous film star says this shampoo makes you score better in exams." Being famous in films does not make someone an expert on shampoo or exams.

## Everyday Indian examples to use
Use advertisements, playground arguments and family conversations, as above. Keep the tone light and friendly.

## Activity to do together
"Spot the trap": give six short arguments in random order. The student names the trap in each and rewrites one of them as a fair argument with a real reason.

## Mistake students often make
Using these names to "win" arguments or to mock others. The aim is to think better ourselves and to discuss kindly. Also, an argument with a trap may still have a true conclusion; it just has not been supported well.
$p$),

  ('c7a1e5d2-0008-4c8e-9a61-0d2f8b7e5c13', s, null, 8, 'Seeing Other Points of View', 'ఇతరుల దృష్టికోణాన్ని చూడటం', $p$
This subject is the school's own course, not an NCERT textbook.

## What the student should be able to do after this chapter
- Understand that the same situation can look different to different people, because of their position, needs and experiences.
- Explain someone else's point of view fairly, even when they disagree with it.
- Listen first, then respond, in a discussion.
- Understand that seeing another view is not the same as giving up one's own.

## Key ideas to teach
1. The story of the blind men and the elephant: each touched one part and was sure the elephant was like a rope, a wall or a pillar. Each was partly right; none saw the whole.
2. Where you stand changes what you see: the number 6 seen from the other side of the table looks like 9.
3. A real issue with many sides: a new road is to be built through a village. The farmer whose field is taken, the shopkeeper who will get more customers, the student who will reach school faster, and the old man who loves the banyan tree that will be cut all see it differently. Walk through each person's view.
4. The "fair summary" test: before disagreeing with someone, say their view back in a way they would agree with.
5. Good listening: do not interrupt, ask questions to understand, and notice feelings as well as facts.

## Everyday Indian examples to use
- A family deciding where to go for the holidays: each member wants something different. How can everyone's view be heard?
- Should our school have a longer lunch break? The views of students, teachers, the canteen staff and parents.

## Activity to do together
Take the new road example (or a school example). The student writes two lines from the point of view of three different people, then writes what a fair solution might look like.

## Mistake students often make
Thinking that the person who speaks loudest or most confidently must be right, or that understanding someone means agreeing with them.
$p$),

  ('c7a1e5d2-0009-4c8e-9a61-0d2f8b7e5c13', s, null, 9, 'Solving Everyday Problems', 'రోజువారీ సమస్యల పరిష్కారం', $p$
This subject is the school's own course, not an NCERT textbook.

## What the student should be able to do after this chapter
- Use a simple five-step method to solve problems: Understand, Ideas, Choose, Act, Review.
- Break a big problem into smaller parts.
- Think of more than one possible solution before choosing.
- Learn from a solution that did not work.

## Key ideas to teach
1. Understand the problem: what exactly is wrong? Use the 5 Ws (from chapter 2). Many problems are solved just by stating them clearly.
2. Ideas: list as many possible solutions as you can without judging them yet. Even odd ideas can lead to good ones.
3. Choose: compare the ideas. Which is possible, safe, cheap and fair to everyone? What could go wrong?
4. Act: try the chosen solution, with a plan of who does what and by when.
5. Review: did it work? If not, what did we learn? Go back to step 1 or 2. Failure is information.
6. Break big problems into small ones: "My room is always messy" becomes books, clothes and school bag, each with a simple fix.

## Everyday Indian examples to use
- The class water filter has a long queue every break. Walk through all five steps (for example a second filter, staggered breaks by section, students bringing bottles from home).
- A student cannot finish homework on time. Break it down: is it too much work, too many distractions, or not understanding the topic?
- Our colony has a lot of plastic waste. What small steps could children take?

## Activity to do together
The student picks a real small problem from their own day (with the tutor's help), and writes one line for each of the five steps.

## Mistake students often make
Jumping straight to the first solution without understanding the problem, or giving up after the first try. Remind them of the Review step.
$p$),

  ('c7a1e5d2-0010-4c8e-9a61-0d2f8b7e5c13', s, null, 10, 'Making Good Decisions', 'మంచి నిర్ణయాలు తీసుకోవడం', $p$
This subject is the school's own course, not an NCERT textbook.

## What the student should be able to do after this chapter
- Understand that a good decision is one made carefully with the information available, even if the result is not always perfect.
- Use simple tools: a pros-and-cons list, and asking "What happens next, and after that?"
- Notice how feelings, hurry and pressure from friends can affect decisions.
- Know when a decision is big enough to involve a parent or teacher.

## Key ideas to teach
1. Pros and cons: list the good and bad points of each choice. Some points matter more than others, so give them weight.
2. Think ahead: "If I choose this, what happens next week? Next year?" Example: spending all pocket money on snacks today versus saving for a cricket bat.
3. Opportunity cost: choosing one thing means giving up another. An hour of mobile games is an hour not spent on a hobby, sleep or friends.
4. Feelings and hurry: decisions made when very angry, tired or rushed are often poor. Pausing and "sleeping on it" helps.
5. Peer pressure: friends may push us to do things. A good thinker asks "Is this my choice, or am I doing it only because others are?" Saying no politely is a skill.
6. Big decisions (about safety, health, money, or anything that worries you) should always be talked over with a parent or a trusted teacher.

## Everyday Indian examples to use
- Choosing between joining the school drama club and the science club, which meet at the same time.
- Deciding how to spend 500 rupees received as a birthday gift.
- A friend asks to copy your homework. What are the choices, and what happens after each?

## Activity to do together
The student makes a pros-and-cons table for one of the examples, gives each point a weight from 1 to 3, and decides. Then the tutor asks what new information could change the decision.

## Mistake students often make
Judging a decision only by how it turned out. A careful decision can have bad luck, and a careless one can be lucky. Judge the thinking, and learn from both.
$p$);

  -- Tidy the blank line at the start and end of each plan.
  update public.chapters set teaching_plan = btrim(teaching_plan, E'\n ') where subject_id = s;

  raise notice 'Added Critical Thinking with 10 chapters to Grade 8.';
end $$;

-- Check: should list Critical Thinking and its 10 chapters.
select s.name_en as subject, c.number, c.title_en, char_length(c.teaching_plan) as plan_letters
from public.subjects s join public.chapters c on c.subject_id = s.id
where s.id = 'c7a1e5d2-3b4f-4c8e-9a61-0d2f8b7e5c13'
order by c.number;
