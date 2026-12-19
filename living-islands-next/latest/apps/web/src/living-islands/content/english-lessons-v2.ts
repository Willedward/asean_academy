// NEW (4 Dec 2026, English lesson rebuild): two sample lessons rebuilt for Alvaro to try, from the essay playbook
// (plans/english-essays/00-essay-teaching-playbook.md) and the lesson benchmark (design/lesson-benchmark-2026-12/):
// short text before the first task, a task in every part, two tasks with help (one more go and hints) then three
// on your own, feedback for every wrong option, and the student writes real sentences (lib/writing-check.ts).
// lib/english-course.ts reads these before William's copy, so the same lesson keys open the new versions.
// William's exit tickets (ex-l1-002, eg-l2-001) are kept as they are. All other text here is original (no book text).
// For William: if the team likes the shape, the same objects can move into backend_resources/english (W-list),
// with `writing` as a new response type or a lesson-only block.
import type { EnglishLesson, EnglishPart, EnglishQuestion, EnglishQuestionType, ExposurePool } from "../lib/english-course";

type Opt = [text: string, why: string];
const KEYS = ["A", "B", "C", "D"];

function choice(position: number, prompt: string, options: Opt[], right: number, hint: string, explanation: string): EnglishPart {
  return {
    position, prompt, hint, correct_explanation: explanation,
    response: {
      type: "single_choice", options: options.map(([text], i) => ({ key: KEYS[i]!, text })), correct_key: KEYS[right]!,
      choice_rationales: Object.fromEntries(options.map(([, why], i) => [KEYS[i]!, why])),
    },
  };
}
function many(position: number, prompt: string, options: Opt[], right: number[], hint: string, explanation: string): EnglishPart {
  return {
    position, prompt, hint, correct_explanation: explanation,
    response: {
      type: "multiple_response", options: options.map(([text], i) => ({ key: KEYS[i]!, text })), correct_keys: right.map((i) => KEYS[i]!),
      choice_rationales: Object.fromEntries(options.map(([, why], i) => [KEYS[i]!, why])),
    },
  };
}
function typed(position: number, prompt: string, answer: string, alts: string[], rationale: string, hint: string, explanation: string): EnglishPart {
  return {
    position, prompt, hint, correct_explanation: explanation,
    response: { type: "short_text", canonical_answer: answer, accepted_alternatives: alts, normalisation: { collapse_whitespace: true, case_sensitive: false, strip_terminal_punctuation: true }, rationale },
  };
}
function q(stable_key: string, outcome_code: string, title: string, question_type: EnglishQuestionType, exposure_pool: ExposurePool, instructions: string, parts: EnglishPart[], difficulty = 2): EnglishQuestion {
  return { stable_key, bank_key: "nextscholar-v2-sample", outcome_code, title, difficulty, question_type, exposure_pool, feedback_timing: "after_item", status: "draft", passage_ref: null, instructions, parts };
}

/* ============================== E7.1 Paragraph purpose ============================== */
const P = "EW7.1";
const e7: EnglishQuestion[] = [
  q("v2-e71-warm", P, "What is this paragraph's job?", "composition_planning", "lesson_example",
    "Read each paragraph, then answer.", [
      choice(1, "Read: “Our class sold kuih at the school fair. We wrote a job list two days before. Each of us knew what to bring and when to come. Nobody forgot the tablecloth or the cash box.” What is this paragraph's job?", [
        ["To describe what kuih is", "The paragraph names kuih once, but no sentence explains what it is."],
        ["To show how the job list helped us get ready", "Every sentence after the first is about the list and what it made possible."],
        ["To explain why school fairs are fun", "Nothing here says the fair was fun. The sentences are all about getting ready."],
        ["To list everything we sold at the fair", "Only kuih is named. The details are about jobs, not products."],
      ], 1, "Look at what most sentences talk about.", "Three of the four sentences are about the list and what it did. That is the job."),
      choice(2, "Read: “My grandmother's house in Bandung is my favourite place in the holidays. Its garden is full of mango trees we can climb. Bandung is the capital of West Java. In the evening we sit on the porch and listen to the rain.” Which sentence does not belong?", [
        ["Its garden is full of mango trees we can climb.", "This shows why the house is a favourite place, so it does the job."],
        ["In the evening we sit on the porch and listen to the rain.", "A calm evening on the porch is a reason to love the house. It belongs."],
        ["Bandung is the capital of West Java.", "Right. It is true, but it says nothing about why the house is a favourite."],
        ["My grandmother's house in Bandung is my favourite place in the holidays.", "This is the first sentence. It says the job, so it must stay."],
      ], 2, "The job is: why this house is a favourite place.", "A true fact is not enough. Every sentence must help the paragraph's one job."),
    ], 1),
  q("v2-e71-learn", P, "Purpose, proof, meaning", "composition_planning", "lesson_example",
    "Use the three parts of a paragraph to answer.", [
      choice(1, "The essay question is “What makes a good class monitor?” Which sentence is the best purpose sentence for a body paragraph?", [
        ["Last Tuesday our teacher came in ten minutes late.", "This is a detail from one day. It could be proof, but it does not say the job."],
        ["There are 32 students in my class.", "This is a fact about the class, not a point about a good monitor."],
        ["That is why I voted for Rina.", "This sounds like an ending. A purpose sentence comes first and says the point."],
        ["A good class monitor listens before deciding.", "Right. It makes one clear point that the next sentences can prove."],
      ], 3, "A purpose sentence makes a point. It is not a story detail.", "The purpose sentence names one point about the question. The rest of the paragraph proves it."),
      choice(2, "A paragraph ends: “That is why the job list mattered more than the money we made.” What is this sentence doing?", [
        ["Purpose: it says the paragraph's job", "Purpose comes first. This sentence looks back at what was already shown."],
        ["Proof: it gives a real detail", "There is no new detail here, only a judgement about the details."],
        ["Meaning: it says why the proof matters", "Right. “That is why” is a strong sign of a meaning sentence."],
      ], 2, "Does it add a new fact, or explain the facts already given?", "Meaning sentences often start with “That is why”, “So” or “This shows”."),
      choice(3, "Which detail is the best proof for “A good class monitor listens before deciding”?", [
        ["When two groups wanted the same wall for posters, Dimas asked both groups why before choosing.", "Right. One real moment shows the monitor listening first."],
        ["Dimas is tall and wears glasses.", "This describes how he looks. It does not show listening."],
        ["Class monitors are chosen every January.", "This is about the school's rules, not about listening."],
        ["Listening is very, very important in life.", "This is a general claim with no real detail, so it proves nothing."],
      ], 0, "Good proof is something that really happened, with names and actions.", "Proof is a real, specific moment. General claims like “very important” are not proof."),
    ], 2),
  q("v2-e71-worked", P, "Add to Sari's paragraph", "composition_planning", "lesson_example",
    "Use the paragraph about Sari from the worked example.", [
      choice(1, "A student wants to add one more proof sentence to the paragraph about Sari. Which one fits best?", [
        ["Sari and I have been friends since Primary 3.", "This is background. It does not show Sari telling the truth."],
        ["Later she told me my class speech was too long, and she was right.", "Right. It is a second real moment of Sari telling a hard truth."],
        ["Science is my hardest subject.", "This is about the writer, not about what a good friend does."],
        ["Sari lives near the mosque on our street.", "True, maybe, but it has nothing to do with honesty."],
      ], 1, "The job is: a good friend tells you the truth.", "Only add details that do the paragraph's job."),
      many(2, "The purpose sentence is “A good school canteen keeps food cheap.” Which TWO details are good proof?", [
        ["A plate of nasi goreng costs 8,000 rupiah, half the price outside.", "Right. A real price shows the food is cheap."],
        ["Students on small pocket money can still buy lunch every day.", "Right. It shows what cheap food makes possible."],
        ["The canteen was painted green in 2019.", "The colour of the walls says nothing about prices."],
        ["My favourite drink is es teh.", "This is about the writer's taste, not about cheap food."],
      ], [0, 1], "Which details are about price?", "Proof can be a number or a result. Both must be about the paragraph's point."),
    ], 2),
  q("v2-e71-help", P, "Try it with help", "composition_planning", "guided_practice",
    "Read the sentences, then answer. You get a hint and one more go if you need it.", [
      choice(1, "Read: “(1) On the morning of the trip, our bus broke down on the toll road. (2) We waited two hours in the heat. (3) Our teacher kept us calm with a quiz game. (4) When we finally reached the zoo, the orangutans were the first thing we saw. (5) One of them was holding a banana like a phone.” Where should a new paragraph start?", [
        ["Before sentence 2", "Sentences 1 to 3 all tell one part of the story: the breakdown and the wait."],
        ["Before sentence 3", "The quiz game is still part of the long wait, so the job has not changed."],
        ["Before sentence 4", "Right. The job changes from the wait to the zoo, so a new paragraph starts here."],
        ["Before sentence 5", "Sentence 5 is still about the first thing they saw at the zoo."],
      ], 2, "Find the sentence where the place and the job change.", "Start a new paragraph when the job changes: a new time, place, step or point."),
      typed(2, "The thesis is “A good leader is fair, patient and honest.” Body paragraph 2 is about a leader waiting calmly while a slow group finishes. Complete its purpose sentence with one word: “A good leader is ___.”", "patient", [],
        "Paragraph 2 repeats the second thesis point, in the same order as the thesis.", "Fair, patient, honest: which one is about waiting?", "Each topic sentence repeats one thesis point, in order. That keeps the essay easy to follow."),
    ], 2),
  q("v2-e71-alone", P, "On your own", "composition_planning", "independent_practice",
    "Answer on your own. No hints this time.", [
      choice(1, "These are the proof sentences: “It would have soft chairs and a big window. Talking would not be allowed. Anyone could read there for a whole break without being disturbed.” Which purpose sentence fits?", [
        ["Libraries are important for every school.", "Too general. It does not say what this paragraph will show."],
        ["My ideal library would have a quiet room for reading alone.", "Right. Chairs, silence and reading in peace all prove this point."],
        ["Reading helps you get better marks.", "The proof is about a quiet room, not about marks."],
        ["Our library opens at 7 a.m.", "This is a fact about a real library, not the ideal one."],
      ], 1, "", "The purpose sentence must cover every proof sentence. Here they are all about a quiet reading room."),
      choice(2, "The paragraph's job is “Helping at my uncle's warung taught me to count change quickly.” Which sentence breaks the job?", [
        ["Every Saturday I stood at the counter from nine to twelve.", "This sets up the experience, so it helps the job."],
        ["Customers often paid with big notes, and I had to give change fast.", "This is the heart of the proof. It belongs."],
        ["My uncle's warung also sells phone credit and petrol in bottles.", "Right. It is about the shop, not about learning to count change."],
        ["By the end of the holiday I could count change in my head.", "This shows the result of the job, so it belongs."],
      ], 2, "", "Cut details about the place or people if they do not help the one job."),
    ], 3),
  q("v2-e71-spot", P, "Name the mistake", "composition_planning", "independent_practice",
    "Each paragraph has one mistake. Choose its name.", [
      choice(1, "“My first day at secondary school was scary. I did not know anyone in my class. At lunch a girl called Ayu asked me to sit with her. The canteen sells mie ayam for 10,000 rupiah. By the end of the day I had one friend, and school felt less scary.”", [
        ["Two jobs", "The paragraph stays on one job: how a scary first day got better."],
        ["Extra fact", "Right. The price of mie ayam does not help show the day getting better."],
        ["No meaning", "The last sentence gives the meaning: school felt less scary."],
        ["Weak purpose", "The first sentence says the job clearly."],
      ], 1, "", "An extra fact is true but does not help. Cut it."),
      choice(2, "“There are 30 students in my class. A good classmate shares notes when you are sick. Last month Kevin sent me photos of his maths notes every day I was at home. Because of him, I did not fall behind.”", [
        ["Two jobs", "Everything after the first sentence is about one job: sharing notes."],
        ["Extra fact", "The first sentence is the problem, but it is in the purpose spot, so it is a weak start."],
        ["No meaning", "“Because of him, I did not fall behind” is the meaning."],
        ["Weak purpose", "Right. The paragraph starts with a fact. The real point is in sentence 2, so start there."],
      ], 3, "", "Start with the point, not a fact. Move “A good classmate shares notes when you are sick” to the front."),
      choice(3, "“Our football team practised every afternoon for the cup. We ran laps and passed the ball until dark. In the final we lost 2 to 1 on a penalty. After the match I started learning the guitar, and now I play at church every Sunday.”", [
        ["Two jobs", "Right. The paragraph jumps from the football cup to learning the guitar."],
        ["Extra fact", "The guitar part is not one extra fact. It is a whole new topic."],
        ["No meaning", "That is a problem too, but the bigger one is the jump to a new topic."],
        ["Weak purpose", "The first sentence clearly starts the football story."],
      ], 0, "", "When the job changes, start a new paragraph, or cut the second job."),
      choice(4, "“A good teacher explains things more than once. When I did not understand fractions, Bu Ratna drew pizzas on the board. Then she let me try three questions at her desk.”", [
        ["Two jobs", "All the sentences stay on one teacher explaining again."],
        ["Extra fact", "Every detail helps show the teacher explaining again."],
        ["No meaning", "Right. It stops after the proof. Add a line like “Because she tried again, I finally understood.”"],
        ["Weak purpose", "The first sentence makes a clear point."],
      ], 2, "", "Finish with one sentence that says why the proof matters."),
    ], 3),
];

const e71: EnglishLesson = {
  stable_key: "e7-lesson-01", lesson_code: "E7.1", outcome_code: P, title: "Paragraph purpose",
  summary: "Give every paragraph one job: say the job, prove it with real details, then say why it matters.",
  estimated_minutes: 35, status: "draft",
  sections: [
    { position: 1, section_type: "retrieval_warmup", title: "What is this paragraph's job?",
      content: [
        "A paragraph is a box with one job. In an essay, each body paragraph does one job, and every sentence in it helps with that job.",
        "Tip: Before you write a paragraph, say its job in five words or fewer. For example: show how the list helped.",
      ], question_keys: ["v2-e71-warm"] },
    { position: 2, section_type: "explicit_model", title: "Purpose, proof, meaning",
      content: [
        "Purpose: the first sentence says the paragraph's job. This is the topic sentence. It repeats one point from your thesis.",
        "Proof: the next two or three sentences give real details. Say what happened, what you saw, a number or a short example.",
        "Meaning: the last sentence says why the proof matters and links back to the question.",
        "Do not start a new job halfway through. When the job changes, start a new paragraph.",
      ], question_keys: ["v2-e71-learn"] },
    { position: 3, section_type: "worked_analysis", title: "Watch one paragraph do its job",
      content: [
        "The question is “What makes a good friend?” Thesis point 2 is: a good friend tells you the truth.",
        "Purpose: “A good friend tells you the truth, even when it is hard to hear.” This repeats thesis point 2.",
        "Proof: “Last term I wanted to copy Sari's science homework. She said no and offered to explain it at recess. I was annoyed, but I passed the next quiz on my own.” One real moment, told in order.",
        "Meaning: “A friend who only says yes would not have helped me learn.” This answers the question again.",
        "Do not add a fact just because it is true. “Sari sings in the school choir” is true, but it does not show honesty.",
      ], question_keys: ["v2-e71-worked"] },
    { position: 4, section_type: "guided_practice", title: "Finish a paragraph",
      content: ["Two questions and one short piece of writing. If you get one wrong, you get a hint and another go."],
      question_keys: ["v2-e71-help"],
      writing: [{
        key: "v2-e71-w-meaning",
        prompt: "This paragraph has no last sentence: “Our job list helped us get ready for the fair. Each of us knew what to bring and when to come. Nobody forgot the tablecloth or the cash box.” Write the meaning sentence. Say why the list mattered, using because or so.",
        starters: ["The list helped us because", "Because of the list,", "So on the day of the fair,"],
        min_words: 8, min_sentences: 1,
        needs: [{ label: "because or so", any: ["because", "so", "that is why", "this meant"], message: "Join your idea with because or so, so the reader sees why the list mattered." }],
        watch: [
          { pattern: "\\b(list|it)\\s+help\\b", message: "The fair is in the past, so write “helped”, not “help”." },
          { pattern: "\\bwe (sell|bring|forget|come)\\b", message: "This happened in the past: sold, brought, forgot, came." },
        ],
        checklist: ["My sentence says why the list mattered, not just what happened.", "It does not start a new story or a new job.", "It is one or two sentences and ends with a full stop."],
        models: [
          "The list helped us because everyone knew their job, so we were ready on time.",
          "Because of the list, the morning of the fair was calm instead of rushed.",
          "So the list did more than remind us. It turned four busy people into one team.",
        ],
        model_note: "All three look back at the proof and say what it shows. None of them adds a new event.",
      }] },
    { position: 5, section_type: "independent_application", title: "Write your own paragraph",
      content: ["Now without help: two questions, then a whole short paragraph of your own."],
      question_keys: ["v2-e71-alone"],
      writing: [{
        key: "v2-e71-w-paragraph",
        prompt: "Essay question: “A place that matters to you.” Your thesis point for this paragraph is: the place makes me feel calm. Write one paragraph of 3 to 5 sentences. Use purpose, proof and meaning.",
        starters: ["is the place where I feel calm.", "Every time I go there,", "That is why"],
        min_words: 40, min_sentences: 3,
        needs: [{ label: "calm", any: ["calm", "peaceful", "relaxed", "quiet", "calmer"], message: "The job is to show the place makes you feel calm. Say calm (or peaceful, quiet, relaxed) in your first sentence." }],
        watch: [
          { pattern: "\\bvery,? very\\b", message: "Say it once. One exact word is stronger than “very very”." },
          { pattern: "\\b(he|she|it)\\s+(make|feel|look|smell|sound)\\b", message: "After he, she or it, a present verb needs -s: it makes, she feels." },
        ],
        checklist: ["My first sentence says the job: this place makes me calm.", "My middle sentences give real details: what I see, hear or do there.", "Every sentence helps that one job. I cut anything that does not.", "My last sentence says why it matters to me."],
        models: [
          "The terrace of our neighbourhood mosque is the place where I feel calm. After Maghrib, the tiles are still warm and the street noise fades. I sit with my back against a pillar and listen to the old men talking softly. Even after a test, my thoughts slow down there. That is why I go there whenever my head feels too full.",
          "The school field before seven o'clock is where I feel calm. The grass is wet, the sky is pale pink and nobody is shouting yet. I walk one slow lap and plan my day in my head. By the time the bell rings, I feel ready instead of rushed.",
        ],
        model_note: "Purpose first, then real details you can see or hear, then one line on why it matters. About 60 words each.",
      }] },
    { position: 6, section_type: "error_classification", title: "Name the paragraph problem",
      content: [
        "Two jobs: the paragraph starts a second job halfway. Split it, or cut the second job.",
        "Extra fact: a true detail that does not help the job. Cut it.",
        "No meaning: the paragraph stops after the proof. Add one line that says why it matters.",
        "Weak purpose: the first sentence is a fact, not a point. Start with the point.",
      ], question_keys: ["v2-e71-spot"] },
    { position: 7, section_type: "exit_ticket", title: "Control the paragraph route",
      content: ["Last check: the plan for an essay about running a charity sale. Read the task, answer all six, then check."],
      question_keys: ["ex-l1-002"] },
  ],
};

/* ============================== E2.2 Agreement and reference ============================== */
const G = "EG2.2";
const e2: EnglishQuestion[] = [
  q("v2-e22-warm", G, "Find the subject", "grammar_usage", "lesson_example",
    "Choose or type the verb that matches the subject.", [
      choice(1, "My sister ___ to school by angkot.", [
        ["go", "Go is for I, you, we and they. My sister is one person, so add -s."],
        ["goes", "Right. One person in the present tense: goes."],
        ["going", "Going needs is in front of it: is going."],
        ["gone", "Gone needs has: has gone. It does not fit here."],
      ], 1, "Is “my sister” one person or more than one?", "One person or thing in the present tense takes -s: she goes, the bus leaves."),
      choice(2, "The students in my class ___ lunch at twelve.", [
        ["eats", "The subject is students, not class. Students is more than one, so no -s."],
        ["eat", "Right. Students is plural, so the verb has no -s."],
        ["eating", "Eating needs are in front of it: are eating."],
        ["is eat", "Never put is in front of a plain verb. Use eat or are eating."],
      ], 1, "Who eats lunch: the class, or the students?", "Find the real subject. “In my class” is extra information and does not change the verb."),
      typed(3, "Type the right verb: “Every morning my father ___ (drink) kopi before work.”", "drinks", [],
        "My father is one person and this happens every morning, so: drinks.", "Every morning means present tense. One person means -s.", "Habits use the present tense, and one person takes -s."),
    ], 1),
  q("v2-e22-learn", G, "Use the two checks", "grammar_usage", "lesson_example",
    "Use check 1 (match) and check 2 (point back).", [
      choice(1, "One of my friends ___ in Depok.", [
        ["live", "The subject is one, not friends. One takes -s."],
        ["lives", "Right. “One of” is singular: one lives."],
        ["are living", "Are is plural. The subject is one, so it would be is living."],
        ["living", "Living alone is not a full verb. It needs is in front."],
      ], 1, "What is the real subject: one, or friends?", "One of, each of, every and everyone all take a singular verb."),
      choice(2, "There ___ two new students in our class.", [
        ["is", "Is would be for one student. Here there are two."],
        ["are", "Right. After there, look ahead: two students, so are."],
        ["be", "Be is not used here. Choose is or are."],
        ["has", "Use there is or there are, never there has."],
      ], 1, "With there is or there are, look at the noun after the verb.", "There is one driver. There are three buses."),
      choice(3, "My mother bought a new phone. ___ is very fast.", [
        ["He", "He is for a boy or a man. The fast thing is the phone."],
        ["She", "She would mean my mother. Is my mother very fast? The phone is."],
        ["It", "Right. A thing takes it."],
        ["They", "They is for more than one. There is one phone."],
      ], 2, "What is very fast?", "He for a boy or man, she for a girl or woman, it for a thing, they for more than one."),
    ], 2),
  q("v2-e22-worked", G, "Fix it like the example", "grammar_usage", "lesson_example",
    "Use the steps from the worked example.", [
      choice(1, "The bag with all my books ___ very heavy.", [
        ["are", "Books is in the middle, but the subject is bag. One bag: is."],
        ["is", "Right. Skip “with all my books”. The bag is heavy."],
        ["be", "Be does not fit. Use is."],
        ["were", "Were is plural and past. The subject is one bag, now."],
      ], 1, "Cover the words between the subject and the verb.", "Words like with, of and in my class sit between the subject and the verb. They do not change it."),
      choice(2, "Which version makes it clear who won the prize?", [
        ["Mrs Lim told Sari that she had won the prize.", "She could be Mrs Lim or Sari. The reader cannot tell."],
        ["Mrs Lim told Sari, “You have won the prize.”", "Right. You can only mean Sari, so it is clear."],
        ["She told her that she had won the prize.", "Three pronouns and no names. This is even less clear."],
        ["Mrs Lim told Sari that she, she had won the prize.", "Repeating she does not help. Use a name or change the sentence."],
      ], 1, "Which version has only one person who could have won?", "When he or she could mean two people, use the name again or change the sentence."),
    ], 2),
  q("v2-e22-help", G, "Fix one word", "editing", "guided_practice",
    "Each sentence has one wrong word. Type the right word. You get a hint and one more go if you need it.", [
      typed(1, "“Each of the girls have a name tag.” Type the right verb.", "has", [],
        "Each is singular, so has, not have.", "The subject is each, not girls.", "Each of, one of, every and everyone take a singular verb."),
      typed(2, "“My brother play badminton every Sunday.” Type the right verb.", "plays", [],
        "My brother is one person and this is a habit: plays.", "Every Sunday is a habit. One person needs -s.", "In Bahasa Indonesia the verb stays the same. In English, one person in the present takes -s."),
      typed(3, "“My grandmother is very kind. He always gives us snacks.” Type the right word for He.", "She", [],
        "Grandmother is a woman, so she.", "Dia can be he or she. Which is right for a grandmother?", "Choose he or she on purpose. Check it every time you write about a person."),
    ], 2),
  q("v2-e22-alone", G, "On your own", "grammar_usage", "independent_practice",
    "Choose the correct sentence. No hints this time.", [
      choice(1, "Which sentence is correct?", [
        ["Everyone in the team want to win.", "Everyone is singular, so want needs -s."],
        ["Everyone in the team wants to win.", "Right. Everyone takes a singular verb."],
        ["Everyone in the team wanting to win.", "Wanting is not a full verb on its own."],
        ["Everyone in the team are want to win.", "Never put are in front of a plain verb."],
      ], 1, "", "Everyone, everybody, nobody and each take a singular verb."),
      choice(2, "Which sentence is correct?", [
        ["Ali and his sister walks to school.", "Two people joined by and are plural, so no -s."],
        ["Ali and his sister walk to school.", "Right. Ali and his sister are two people: walk."],
        ["Ali and his sister is walk to school.", "Never put is in front of a plain verb."],
        ["Ali and his sister walking to school.", "Walking needs are in front of it."],
      ], 1, "", "Two subjects joined by and take a plural verb."),
    ], 3),
  q("v2-e22-spot", G, "Name the mistake", "editing", "independent_practice",
    "Each sentence has one mistake. Choose its name.", [
      choice(1, "“My uncle sell fried bananas near the station.”", [
        ["Missing -s", "Right. My uncle is one person: sells."],
        ["Wrong match after of", "There is no of in this sentence."],
        ["Wrong he or she", "There is no he or she in this sentence."],
        ["Unclear pointer", "There is only one person, so nothing is unclear."],
      ], 0, "", "One person or thing in the present tense takes -s."),
      choice(2, "“The colour of the walls are blue.”", [
        ["Missing -s", "Close, but the verb is are. The real problem is matching the wrong noun."],
        ["Wrong match after of", "Right. The subject is colour, not walls: the colour is blue."],
        ["Wrong he or she", "There is no he or she here."],
        ["Unclear pointer", "There is no pronoun here."],
      ], 1, "", "Cover the words after of. The subject comes before them."),
      choice(3, "“Rizky and Fajar played football. He scored two goals.”", [
        ["Missing -s", "Played and scored are past tense, so no -s is needed."],
        ["Wrong match after of", "There is no of here."],
        ["Wrong he or she", "He is right for a boy. The problem is which boy."],
        ["Unclear pointer", "Right. He could be Rizky or Fajar. Use the name."],
      ], 3, "", "When he could mean two people, use the name again."),
      choice(4, "“Our new teacher, Bu Sinta, is strict, but he is fair.”", [
        ["Missing -s", "Is is already correct for one person."],
        ["Wrong match after of", "There is no of here."],
        ["Wrong he or she", "Right. Bu Sinta is a woman: she is fair."],
        ["Unclear pointer", "There is only one person, so it is clear who. It is the wrong word."],
      ], 2, "", "Check every he and she against the person it points to."),
    ], 3),
];

const e22: EnglishLesson = {
  stable_key: "e2-lesson-02", lesson_code: "E2.2", outcome_code: G, title: "Agreement and reference",
  summary: "Make every verb match its subject, and make every he, she, it and they point to the right person or thing.",
  estimated_minutes: 30, status: "draft",
  sections: [
    { position: 1, section_type: "retrieval_warmup", title: "Find the subject",
      content: [
        "In English the verb must match its subject. One person or thing in the present tense: add -s (she walks, the bus leaves). More than one: no -s (they walk, the buses leave).",
        "Tip: In Bahasa Indonesia the verb never changes (dia pergi, mereka pergi). In English it does, so this is a common slip for us. Look for it every time you check.",
      ], question_keys: ["v2-e22-warm"] },
    { position: 2, section_type: "explicit_model", title: "Two checks: match and point back",
      content: [
        "Check 1, match: find the real subject and make the verb match it. Words in between do not count. In “The box of pens is on the desk”, the subject is box, so the verb is is.",
        "Each, every, everyone and one of take a singular verb: Each of the boys has a locker. One of my friends lives in Depok.",
        "Two subjects joined by and take a plural verb: Rina and her brother are late. With there, look ahead: there is one driver, there are three buses.",
        "Check 2, point back: he for a boy or man, she for a girl or woman, it for a thing, they for more than one. Dia can be he or she, so choose on purpose.",
        "Do not use he or she when two people could match. Use the name again.",
      ], question_keys: ["v2-e22-learn"] },
    { position: 3, section_type: "worked_analysis", title: "Watch two sentences get fixed",
      content: [
        "Read: “The list of names are on the notice board.”",
        "Find the verb: it is are.",
        "Find the subject: ask what is on the board. Not the names, the list. A list is one thing.",
        "Make them match: “The list of names is on the notice board.”",
        "Read: “Budi told Andi that he was late.” Who was late? We cannot tell. Fix it: “Budi told Andi, ‘You are late.’”",
      ], question_keys: ["v2-e22-worked"] },
    { position: 4, section_type: "guided_practice", title: "Fix the slips",
      content: ["Three quick fixes, then you fix a short paragraph. If you get one wrong, you get a hint and another go."],
      question_keys: ["v2-e22-help"],
      writing: [{
        key: "v2-e22-w-fix",
        prompt: "This paragraph has four mistakes with matching and he or she. Fix them in the box. Change only what is wrong.",
        start_text: "My cousin Dewi live in Surabaya. Every holiday she visit us in Jakarta. Her brothers is younger than her. When Dewi arrives, he always brings kerupuk for everyone.",
        min_words: 25, min_sentences: 4,
        needs: [
          { label: "lives", any: ["lives"], message: "Sentence 1: Dewi is one person, so live needs -s." },
          { label: "visits", any: ["visits"], message: "Sentence 2: she is one person, so visit needs -s." },
          { label: "brothers are", any: ["brothers are", "brother is"], message: "Sentence 3: brothers is more than one, so is must change." },
        ],
        watch: [{ pattern: "\\bhe always\\b", message: "Sentence 4: Dewi is a girl, so use she, not he." }],
        checklist: ["Every he or she is right for the person.", "Every present verb after one person or thing has -s.", "I did not add any new mistakes."],
        models: ["My cousin Dewi lives in Surabaya. Every holiday she visits us in Jakarta. Her brothers are younger than her. When Dewi arrives, she always brings kerupuk for everyone."],
        model_note: "Four changes: lives, visits, are, she.",
      }] },
    { position: 5, section_type: "independent_application", title: "Write about your family",
      content: ["Now without help: two questions, then three sentences of your own."],
      question_keys: ["v2-e22-alone"],
      writing: [{
        key: "v2-e22-w-family",
        prompt: "Write 3 sentences about someone in your family and what they do every week. Use he or she at least once, and write in the present tense (every week, always, usually).",
        starters: ["Every week my", "He always", "She usually"],
        min_words: 20, min_sentences: 3,
        needs: [{ label: "he or she", any: ["he", "she"], message: "Use he or she at least once to point back to the person." }],
        watch: [
          { pattern: "\\b(he|she|my (mother|father|mum|dad|brother|sister|grandmother|grandfather|grandma|grandpa|aunt|uncle|cousin))\\s+(always\\s+|usually\\s+|often\\s+|also\\s+)?(go|play|cook|make|work|read|drive|watch|help|take|walk|eat|drink|teach|sell|clean|wash|study|like|want|get|come|call|visit|buy|wake|sleep|pray|ride|swim|run|bring|sing|listen|leave|sit|stay|fix|feed|sweep|love|need|tell|ask|give|send|write|draw|practise|practice|use|open|close|start|finish|wait)\\b", message: "After one person (he, she, my mother), a present verb needs -s: she cooks, he plays, my father works." },
          { pattern: "\\b(he|she)\\s+(have|do|don't)\\b", message: "With he or she, use has, does and doesn't." },
        ],
        checklist: ["Each he or she matches the person.", "Every verb after one person has -s (or is, has, does).", "My sentences say what the person does every week."],
        models: [
          "My grandfather wakes up at five every morning. He walks to the market and buys fresh tempe. On Sundays he teaches my little brother to play chess.",
          "My sister Nadia studies at a university in Bandung. She calls us every Friday night. She always asks what Mum cooked for dinner.",
        ],
      }] },
    { position: 6, section_type: "error_classification", title: "Name the slip",
      content: [
        "Missing -s: one person or thing, present tense, no -s. She walk becomes she walks.",
        "Wrong match after of: the verb matched the noun after of. The box of pens are becomes the box of pens is.",
        "Wrong he or she: the pronoun does not match the person. My aunt ... he becomes my aunt ... she.",
        "Unclear pointer: he, she or it could mean two things. Use the name again.",
      ], question_keys: ["v2-e22-spot"] },
    { position: 7, section_type: "exit_ticket", title: "Control five sentences",
      content: ["Last check: five sentences from the course. Answer all five, then check."],
      question_keys: ["eg-l2-001"] },
  ],
};

export const LESSONS_V2: Record<string, EnglishLesson> = { [e71.stable_key]: e71, [e22.stable_key]: e22 };
export const QUESTIONS_V2: Record<string, EnglishQuestion> = Object.fromEntries([...e7, ...e2].map((x) => [x.stable_key, x]));
