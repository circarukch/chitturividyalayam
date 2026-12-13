-- STEP 2 of adding Critical Thinking. Run AFTER the website update is live (step 1 = 0013_teaching_plan.sql).
-- Adds ONE new subject, "Critical Thinking", to Grade 8, with 10 starter chapters. Each chapter practises one
-- thinking skill on examples from Maths, Science, Social Science, English and general knowledge (GK). Each has a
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
  values (s, g, 'Critical Thinking', 'విమర్శనాత్మక ఆలోచన', 'Thinking skills through your subjects and GK', '',
          coalesce((select max(position) from public.subjects where grade_id = g), 0) + 1);

  insert into public.chapters (id, subject_id, part, number, title_en, title_te, teaching_plan) values

  ('c7a1e5d2-0001-4c8e-9a61-0d2f8b7e5c13', s, null, 1, 'What Is Critical Thinking?', 'విమర్శనాత్మక ఆలోచన అంటే ఏమిటి?', $p$
This subject is the school's own course, not an NCERT textbook. Each chapter teaches one thinking skill and practises it on examples from the student's school subjects (Maths, Science, Social Science, English) and general knowledge (GK). The thinking skill is the lesson; the subject and GK facts are what we practise it on. Keep every fact accurate and at a Grade 8 level.

## What the student should be able to do after this chapter
- Say in their own words what critical thinking is: thinking carefully about what to believe and what to do, using reasons and evidence.
- Tell critical thinking apart from simply criticising or finding fault.
- Name the habits of a good thinker: curiosity, asking for reasons, checking evidence, being ready to change one's mind, and being fair.

## Key ideas to teach
1. Critical thinking asks three questions: What exactly is being said? Why should I believe it? What else could be true?
2. "Critical" means careful judging, like a cricket third umpire who checks the replay before deciding.
3. Great thinkers changed their minds when evidence demanded it. For centuries people believed the Sun goes round the Earth, because that is what it looks like. Aryabhata (about 1,500 years ago) already suggested the Earth spins on its axis, and later astronomers like Copernicus and Galileo showed the Earth goes round the Sun.
4. Saying "I was wrong" when evidence shows it is a strength, not a weakness.

## Practise it on your subjects and GK
- Science: "Heavier things always fall faster." Most people believed this for almost 2,000 years because a great thinker, Aristotle, said so. Galileo tested it. Without air pushing back, a heavy and a light object fall together. What did Galileo do that others did not?
- Maths: "Multiplying always makes a number bigger." Check it with 10 × 1/2. One example against a rule is enough to break it.
- GK: "The Great Wall of China can be seen from the Moon with the naked eye." It cannot: it is very long but too narrow. Why do people keep repeating it?
- Social Science: a textbook gives a date; a film shows a different story about the same event. Which should we trust, and why?

## Activity to do together
Give four statements (one from Science, one from Maths, one from GK, one from everyday life). For each the student says: What is claimed? What reason is given? How could we check it?

## Mistake students often make
Thinking critical thinking means disagreeing with everything or being rude to elders. It means asking for reasons politely and accepting good reasons when they are given.
$p$),

  ('c7a1e5d2-0002-4c8e-9a61-0d2f8b7e5c13', s, null, 2, 'Asking Good Questions', 'మంచి ప్రశ్నలు అడగడం', $p$
This subject is the school's own course, not an NCERT textbook. Each chapter teaches one thinking skill and practises it on examples from the student's school subjects (Maths, Science, Social Science, English) and general knowledge (GK). Keep every fact accurate and at a Grade 8 level.

## What the student should be able to do after this chapter
- See that every discovery starts with a question.
- Tell closed questions (yes/no, one fact) from open questions (how, why, what if).
- Use the 5 Ws and 1 H (Who, What, When, Where, Why, How) to understand any topic or event.
- Ask follow-up questions such as "How do we know?" and "What would change our mind?"

## Key ideas to teach
1. Discoveries begin with questions. On a sea voyage in 1921, C. V. Raman wondered why the sea looks so blue. That question led to the Raman effect and India's first Nobel Prize in science (1930).
2. Closed questions check facts ("Is the Godavari longer than the Krishna?"). Open questions start thinking ("Why does Cherrapunji get so much more rain than Jaisalmer?").
3. The "why" ladder: keep asking "why?" to reach the root. Plants in a pot dry up. Why? Water drains away. Why? The soil is sandy. Why? ... until a real cause appears.
4. Definitions matter. "Which is the tallest mountain?" Mount Everest is the highest above sea level, but Mauna Kea in Hawaii is taller from its base on the sea floor. A clearer question gets a clearer answer.

## Practise it on your subjects and GK
- Social Science: use the 5 Ws and 1 H on the Dandi March (1930): who led it, what was it about, when, where, why salt, and how did it change the freedom struggle?
- Science: turn a fact into questions. "Plants make food in their leaves." How do we know? What do they need? What if a leaf is kept in the dark?
- Maths: a good question changes a problem. "Is 1 a prime number?" leads to "What exactly is the definition of a prime?"
- English: before reading a chapter, ask three questions from its title and check which ones the text answers.

## Activity to do together
Give a short GK paragraph (for example about the Chandrayaan-3 landing in 2023). The student writes five questions about it, marks each open or closed, and picks the one that would teach them the most.

## Mistake students often make
Feeling shy to ask questions in case they look weak. The best scientists ask the most questions, and one student's question usually helps the whole class.
$p$),

  ('c7a1e5d2-0003-4c8e-9a61-0d2f8b7e5c13', s, null, 3, 'Facts, Opinions and Claims', 'వాస్తవాలు, అభిప్రాయాలు, వాదనలు', $p$
This subject is the school's own course, not an NCERT textbook. Each chapter teaches one thinking skill and practises it on examples from the student's school subjects (Maths, Science, Social Science, English) and general knowledge (GK). Keep every fact accurate and at a Grade 8 level.

## What the student should be able to do after this chapter
- Tell a fact (can be checked and proved true or false) from an opinion (a personal view or preference).
- Recognise a claim: a statement someone wants us to believe, with or without evidence.
- Spot opinion words: best, worst, beautiful, boring, should, I feel.
- Understand that a false statement can still be a "fact-type" statement: it can be checked, and it turns out wrong.

## Key ideas to teach
1. Fact: "The Taj Mahal was built in Agra on the orders of Shah Jahan." It can be checked in history books. Opinion: "The Taj Mahal is the most beautiful building in the world." People may fairly disagree.
2. Mixed sentences: "Hyderabad, the capital of Telangana, has the tastiest biryani." First part fact, second part opinion.
3. Checkable is not the same as true. "Lightning never strikes the same place twice" is a fact-type statement, and it is false: tall buildings are struck many times a year.
4. A reasoned opinion is stronger than a bare one: "We should plant trees in the playground because the shade keeps it cooler" beats "Trees are nice."

## Practise it on your subjects and GK
- Science: sort these. "Water boils at 100 °C at sea level." (fact) "Science is the most interesting subject." (opinion) "Goldfish remember things for only three seconds." (fact-type, but false: experiments show they remember for months)
- Maths: "Every even number greater than 2 is the sum of two primes." This is a claim mathematicians believe but have not yet proved for all numbers. How is that different from a fact?
- Social Science: "Ashoka was the greatest ruler in Indian history." Fact or opinion? What facts would someone use to support it?
- English: in a newspaper article or a poem, underline facts in one colour and opinions in another.
- GK: advertisements: "India's No. 1 brand!" Number one by what measure, and who measured it?

## Activity to do together
Give ten mixed sentences from Science, History, Geography, sport and advertisements. The student marks each Fact, Opinion or Mixed, and says how each fact could be checked.

## Mistake students often make
Believing a sentence is a fact because it sounds confident, is printed, or is repeated often. A fact is about whether it can be checked, not how loudly it is said.
$p$),

  ('c7a1e5d2-0004-4c8e-9a61-0d2f8b7e5c13', s, null, 4, 'Who Says So? Checking Sources', 'ఎవరు చెప్పారు? సమాచార మూలాలను పరీక్షించడం', $p$
This subject is the school's own course, not an NCERT textbook. Each chapter teaches one thinking skill and practises it on examples from the student's school subjects (Maths, Science, Social Science, English) and general knowledge (GK). Keep every fact accurate and at a Grade 8 level.

## What the student should be able to do after this chapter
- Ask "Who says so, and how do they know?" about any information.
- Tell a primary source (made at the time, by someone who was there) from a secondary source (written later, using other sources), as historians do.
- Judge whether a source is trustworthy: expert or not, first-hand or not, any reason to mislead?
- Recognise the warning signs of a false message, and check before believing or sharing.

## Key ideas to teach
1. Historians work like detectives with sources. Ashoka's rock edicts are primary sources: his own words, carved in stone. For a long time nobody could read their Brahmi script, until James Prinsep deciphered it in 1837. A modern textbook chapter on Ashoka is a secondary source.
2. Every source has a point of view. Foreign travellers such as Megasthenes (from Greece) and Xuanzang (from China) left valuable accounts of India, but they saw it as visitors and sometimes misunderstood what they saw.
3. Good sources today: experts in that field, official bodies (the India Meteorological Department for weather, ISRO for space missions, the school office for exam dates) and well-known textbooks.
4. Warning signs of a false forward: no author, "forward to 10 people", shocking claims, lots of capital letters, an old photo used for a new event. In 2016 a message claimed the new 2000 rupee note had a GPS chip inside. It was false, but many people forwarded it.

## Practise it on your subjects and GK
- Social Science: for the Revolt of 1857, which tells us more about how ordinary soldiers felt: a letter written by a soldier at the time, or a British officer's report? What might each leave out?
- Science: a video says "This drink cures every illness." Who made it? Is the speaker a doctor? Is the result tested? (Health questions always go to a doctor or a trusted adult.)
- GK: a message says "School is closed tomorrow due to rain!" Who is the right source to check with?
- English: compare a news report with an opinion column on the same topic. Which one tells you its sources?

## Activity to do together
Show three made-up pieces of information (one clearly false forward, one official notice, one unclear). The student lists warning signs and decides: believe, check first, or ignore.

## Mistake students often make
Trusting a message because a friend or relative sent it. The sender is usually not the source and may have been fooled too.
$p$),

  ('c7a1e5d2-0005-4c8e-9a61-0d2f8b7e5c13', s, null, 5, 'Spotting Hidden Assumptions', 'దాగి ఉన్న ఊహలను గుర్తించడం', $p$
This subject is the school's own course, not an NCERT textbook. Each chapter teaches one thinking skill and practises it on examples from the student's school subjects (Maths, Science, Social Science, English) and general knowledge (GK). Keep every fact accurate and at a Grade 8 level.

## What the student should be able to do after this chapter
- Explain an assumption: something taken for granted without saying or checking it.
- Find the hidden assumption behind an argument, a rule or a decision.
- Understand that assumptions are not always wrong, but they should be noticed and tested.
- Notice assumptions about groups of people (stereotypes) and why they are unfair.

## Key ideas to teach
1. Like an iceberg, an argument has a visible part (what is said) and a bigger hidden part (what is assumed).
2. A simple test: ask "What must be true for this to make sense?" The answer is the assumption.
3. Science moves forward when someone questions an assumption. People once assumed plants get their food from the soil. About 400 years ago Jan van Helmont grew a willow tree in a weighed pot of soil for five years: the tree gained a lot of weight while the soil lost very little. The food had to come from somewhere else (today we know: air, water and sunlight, through photosynthesis).
4. Stereotypes are assumptions about people because of their region, language, or whether they are a boy or a girl. Each person is different. Keep this part gentle and respectful.

## Practise it on your subjects and GK
- Maths: "A number's square is always bigger than the number." Hidden assumption: the number is bigger than 1. Test with 1/2 and with 1.
- Maths: dots on a circle joined by lines make 1, 2, 4, 8, 16 regions. Most people assume the next is 32. It is actually 31. Spotting a pattern is not the same as proving it.
- Science: "It is cold in winter because the Earth is farther from the Sun." Hidden assumption: distance causes seasons. Actually the tilt of the Earth's axis does; the Earth is closest to the Sun in early January.
- Social Science: "A country with more factories is a better place to live." What is being assumed about what makes life good?
- English: in a story, a character assumes a stranger is a thief. What clues made them assume it, and were they right?

## Activity to do together
Give five short arguments from different subjects. For each, the student writes the hidden assumption and one way to test it.

## Mistake students often make
Thinking that finding an assumption proves the argument wrong. It only shows what needs checking; many assumptions turn out to be reasonable.
$p$),

  ('c7a1e5d2-0006-4c8e-9a61-0d2f8b7e5c13', s, null, 6, 'Cause and Effect', 'కారణం మరియు ఫలితం', $p$
This subject is the school's own course, not an NCERT textbook. Each chapter teaches one thinking skill and practises it on examples from the student's school subjects (Maths, Science, Social Science, English) and general knowledge (GK). Keep every fact accurate and at a Grade 8 level.

## What the student should be able to do after this chapter
- Explain cause (why something happens) and effect (what happens because of it).
- Understand that one effect can have many causes, and one cause many effects.
- Understand that two things happening together does not prove one causes the other.
- Know how a fair test (change one thing, keep the rest the same) finds real causes.

## Key ideas to teach
1. Chains of causes: cutting forests leads to soil erosion, silt in rivers, and floods.
2. Many causes: big historical events rarely have one cause. The Revolt of 1857 had political, economic, religious and military causes together.
3. A wrong cause can look right for centuries. Malaria was blamed on "bad air" (that is what "mal aria" means in Italian). In 1897, working in Secunderabad, Ronald Ross showed that mosquitoes carry the malaria parasite, and won the Nobel Prize in 1902.
4. Together is not because: ice cream sales and sunburn both rise in summer, but ice cream does not cause sunburn. Hot, sunny weather causes both. Look for the hidden third cause.
5. Fair test: in 1747 James Lind gave sailors with scurvy different treatments while keeping everything else the same. Only those given oranges and lemons got better. Today we know the cause is lack of vitamin C.

## Practise it on your subjects and GK
- Science: why do iron gates rust faster near the sea? Name the cause and design a fair test.
- Social Science: what were the causes and effects of the Salt Satyagraha (1930)? Draw them as a chain.
- Geography: why does the monsoon bring rain to India? Trace the chain from heating of land to moist winds to rain.
- Maths: in a class, students with more books at home score higher marks. Does buying books cause higher marks, or could something else explain both?
- GK: "I wore my lucky pen and got full marks." What is a better explanation, and how could we test it?

## Activity to do together
Give four pairs of things that happen together. The student decides: real cause, hidden third cause, or just chance, and designs a fair test for one.

## Mistake students often make
Jumping to the first cause that comes to mind, or believing one cause explains a big event. Always ask "What else could have caused this?"
$p$),

  ('c7a1e5d2-0007-4c8e-9a61-0d2f8b7e5c13', s, null, 7, 'Traps in Reasoning', 'తర్కంలో ఉచ్చులు', $p$
This subject is the school's own course, not an NCERT textbook. Each chapter teaches one thinking skill and practises it on examples from the student's school subjects (Maths, Science, Social Science, English) and general knowledge (GK). Keep every fact accurate and at a Grade 8 level.

## What the student should be able to do after this chapter
- Understand that some arguments sound convincing but have a weak link. These are called fallacies.
- Recognise six common traps by name and example.
- Answer a weak argument politely by pointing at the gap, not by attacking the person.

## Key ideas to teach (one example each, kept age-appropriate)
1. Everyone believes it (bandwagon): for a long time almost everyone believed the Sun goes round the Earth. Popular is not the same as true.
2. Wrong authority: "A famous cricketer says this app improves your exam marks." Being great at cricket does not make someone an expert on studying. Even a real expert can be wrong outside their field.
3. Attacking the person: "Don't listen to Arjun's science fair idea, he failed in Hindi." His Hindi marks say nothing about the idea.
4. Only two choices: "Either you are good at Maths or you are good at languages." Many people are good at both, or neither yet.
5. Jumping to a rule from too few cases: "2, 3, 5 and 7 are prime, so all odd numbers are prime." Try 9.
6. Slippery slope: "If we allow mobile phones in the library, soon nobody will read books and the library will close." Each step is not certain to follow.

## Practise it on your subjects and GK
- Maths: n × n + n + 41 gives a prime for n = 0, 1, 2 ... all the way to 39. Does that prove it always gives a prime? (Try n = 40.) Many examples are not a proof.
- Science: "My grandfather never exercised and lived to 95, so exercise is useless." Which trap is this?
- Social Science: in an election speech, find one trap and say what real reason is missing.
- English: advertisements and debate speeches are full of these traps. Find two in a debate on "Homework should be banned."
- GK: "Bulls get angry at the colour red." Many people believe it, but bulls react to the movement of the cloth, not its colour. Which trap made the myth spread?

## Activity to do together
"Spot the trap": six short arguments from different subjects in random order. The student names the trap in each, then rewrites one as a fair argument with a real reason.

## Mistake students often make
Using these names to "win" arguments or mock others. The aim is to think better ourselves. Also, an argument with a trap can still have a true conclusion; it just has not been supported well.
$p$),

  ('c7a1e5d2-0008-4c8e-9a61-0d2f8b7e5c13', s, null, 8, 'Seeing Other Points of View', 'ఇతరుల దృష్టికోణాన్ని చూడటం', $p$
This subject is the school's own course, not an NCERT textbook. Each chapter teaches one thinking skill and practises it on examples from the student's school subjects (Maths, Science, Social Science, English) and general knowledge (GK). Keep every fact accurate and at a Grade 8 level.

## What the student should be able to do after this chapter
- Understand that the same event can look different to different people, because of their position, needs and experiences.
- Explain someone else's view fairly, even while disagreeing.
- Listen first, then respond.
- Understand that seeing another view is not the same as giving up one's own.

## Key ideas to teach
1. The blind men and the elephant: each touched one part and was sure the elephant was like a rope, a wall or a pillar. Each was partly right; none saw the whole.
2. History is told from points of view. Events of 1857 were long called a "mutiny" in British accounts, while many Indians call it the First War of Independence. The same events, described from two sides.
3. A real issue with many sides: a dam on a river gives water and electricity to cities and farms downstream, but villages upstream may be flooded and families must move. Walk through each group's view fairly.
4. The fair summary test: before disagreeing, say the other person's view back in a way they would accept.

## Practise it on your subjects and GK
- English: retell a story or poem from the point of view of a different character. How does the story change?
- Social Science: how might a farmer, a factory owner and a city student each see a new highway through farmland?
- Science: some people want more coal power for cheap electricity; others want solar and wind for cleaner air. What does each side care about? What do they agree on?
- Maths: two students solve the same problem in different ways and both are right. Why is seeing another method useful?
- GK: sport. A run-out decision looks clear from one camera angle and doubtful from another. Why do umpires check several angles?

## Activity to do together
Take the dam example (or a school example). The student writes two lines from three different points of view, then suggests a fair solution.

## Mistake students often make
Thinking the loudest or most confident person must be right, or that understanding someone means agreeing with them.
$p$),

  ('c7a1e5d2-0009-4c8e-9a61-0d2f8b7e5c13', s, null, 9, 'Solving Problems Step by Step', 'సమస్యలను దశలవారీగా పరిష్కరించడం', $p$
This subject is the school's own course, not an NCERT textbook. Each chapter teaches one thinking skill and practises it on examples from the student's school subjects (Maths, Science, Social Science, English) and general knowledge (GK). Keep every fact accurate and at a Grade 8 level.

## What the student should be able to do after this chapter
- Use a five-step method: Understand, Ideas, Choose, Act, Review.
- Break a big problem into smaller parts.
- Look for a clever pattern instead of doing everything the long way.
- Learn from a solution that did not work.

## Key ideas to teach
1. Understand: what exactly is the problem, what is given, and what is asked? Many word problems are solved just by reading them carefully.
2. Ideas: list several possible approaches before judging any.
3. Choose and Act: pick the most promising approach and carry it out step by step.
4. Review: did it work? Check the answer makes sense. If not, learn and try again.
5. Look for patterns: a famous story says young Gauss was asked to add 1 to 100. He paired 1 + 100, 2 + 99, 3 + 98 ... 50 pairs of 101, so the total is 5,050.
6. Failure is information. Chandrayaan-2's lander crashed in 2019. ISRO studied what went wrong, improved the design, and Chandrayaan-3 landed safely near the Moon's south pole on 23 August 2023, a first for any country.

## Practise it on your subjects and GK
- Maths: a farmer has hens and cows, 20 heads and 56 legs. How many of each? Try guess-and-check, then a smarter method (if all 20 were hens, there would be 40 legs; each cow adds 2 more).
- Science: a plant in the classroom is wilting. Use the five steps to find out why (water, light, pot, pests) with a fair test.
- Social Science: the class water filter always has a long queue at break. Plan a solution the way a town plans water supply.
- English: writing an essay is a big problem. Break it into ideas, outline, paragraphs and checking.
- GK: Mangalyaan reached Mars orbit on India's first attempt in 2014, at a very low cost. What kinds of problems do you think the team had to solve?

## Activity to do together
The student picks one problem (a Maths puzzle or a small everyday problem) and writes one line for each of the five steps.

## Mistake students often make
Jumping to the first idea without understanding the problem, or giving up after one try. Remind them of the Review step.
$p$),

  ('c7a1e5d2-0010-4c8e-9a61-0d2f8b7e5c13', s, null, 10, 'Making Good Decisions', 'మంచి నిర్ణయాలు తీసుకోవడం', $p$
This subject is the school's own course, not an NCERT textbook. Each chapter teaches one thinking skill and practises it on examples from the student's school subjects (Maths, Science, Social Science, English) and general knowledge (GK). Keep every fact accurate and at a Grade 8 level.

## What the student should be able to do after this chapter
- Understand that a good decision is made carefully with the information available, even if the result is not always perfect.
- Use simple tools: a weighted pros-and-cons table, and asking "What happens next, and after that?"
- Understand opportunity cost: choosing one thing means giving up another.
- Notice how hurry, strong feelings and pressure from friends affect decisions, and know when to involve a parent or teacher.

## Key ideas to teach
1. Pros and cons with weights: not every point matters equally. Give each a weight from 1 to 3 and add up.
2. Think ahead: what happens next week, next year?
3. Opportunity cost (an idea from Economics): an hour of mobile games is an hour not spent on sleep, a hobby or friends.
4. Decisions need good information. Before a cyclone, officials decide whether to move people to safety using weather forecasts. Better forecasts and early evacuation have saved many lives on India's eastern coast in recent years.
5. Peer pressure: ask "Is this my choice, or am I doing it only because others are?" Saying no politely is a skill.
6. Big decisions (safety, health, money, or anything that worries you) should always be talked over with a parent or a trusted teacher.

## Practise it on your subjects and GK
- Maths: a 1-litre pack costs 60 rupees and a 500 ml pack costs 32 rupees. Which is the better buy, and when might the smaller pack still be the better choice?
- Science: choosing a light bulb. An LED costs more today but uses much less electricity and lasts longer. Work out which is cheaper over a year.
- Social Science: a village council has money for either a new school room or a new road. List the pros and cons for different people.
- English: in a story you have read, a character makes a choice. Was it a good decision with what they knew at the time?
- GK: elections are decisions made by millions of people. What information should a voter look for before deciding?

## Activity to do together
The student makes a weighted pros-and-cons table for one example, decides, and then the tutor asks what new information could change the decision.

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
