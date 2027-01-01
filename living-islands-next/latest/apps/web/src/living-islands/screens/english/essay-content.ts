/* ------------------------------------------------------------------------------------------------
 * Essay writing content for E6 to E9.
 *   PROMPTS      William's own practice prompts, word for word, from his E6.1 and E9.1 questions
 *                (content/english-course.json: ex-l1-001, ex-l1-004, ex-l1-007, ex-l1-010, ex-l1-011).
 *   CRITERIA     the five criteria of the draft rubric (English plan v2, section 6.2), with short student labels.
 *   CHECKLISTS   "What a good answer mentions": SAMPLE lists written by Claude, to be written by William (W82).
 *   SAMPLE_*     a sample student essay with feedback comments and levels, and a model essay with comments.
 *                Both are original sample text written by Claude for the demo, not William's.
 * In the app the prompts, marks and comments come from the essay feedback API.
 * ---------------------------------------------------------------------------------------------- */
import type { CriterionKey, EssayComment, Marks } from "./essay-rules";
import { dk } from "../../lib/dark";

export interface EssayPrompt {
  key: string;
  /** William's question this prompt comes from */
  source: string;
  /** a short name for the choice card */
  name: string;
  text: string;
  /** the prompt in parts (E6.1 task decoding: topic, command, audience, must include) */
  parts: { label: string; text: string }[];
}

export const PROMPTS: Record<string, EssayPrompt> = {
  blog: {
    key: "blog", source: "ex-l1-001", name: "ASEAN Youth Learning Blog",
    text: "The ASEAN Youth Learning Blog asks students to share practical lessons. Write an article for secondary-school readers about one skill or idea you learned at school. Explain how you have used it, or could use it, in a different area of your life. Support your response with a specific example.",
    parts: [
      { label: "Topic", text: "One skill or idea you learned at school" },
      { label: "Your job", text: "Explain how you used it, or could use it, somewhere else in your life" },
      { label: "Reader", text: "Secondary-school readers of a blog article" },
      { label: "Must include", text: "One specific example" },
    ],
  },
  newsletter: {
    key: "newsletter", source: "ex-l1-007", name: "School newsletter",
    text: "Write for your school newsletter about one change you made after learning something in class. Explain the lesson, the action and the result, using a specific example.",
    parts: [
      { label: "Topic", text: "One change you made after a class lesson" },
      { label: "Your job", text: "Explain the lesson, what you did, and what happened" },
      { label: "Reader", text: "Students, teachers and parents who read the newsletter" },
      { label: "Must include", text: "One specific example" },
    ],
  },
  groupHabit: {
    key: "groupHabit", source: "ex-l1-010", name: "Student Skills Newsletter",
    text: "The Student Skills Newsletter asks for an article for secondary-school readers. Write about one habit you learned during a school group project. Explain how you have used it, or could use it, to solve a problem outside school. Support your explanation with one specific actual or realistic example.",
    parts: [
      { label: "Topic", text: "One habit from a school group project" },
      { label: "Your job", text: "Explain how it solved, or could solve, a problem outside school" },
      { label: "Reader", text: "Secondary-school readers of a newsletter" },
      { label: "Must include", text: "One real or realistic example" },
    ],
  },
  community: {
    key: "community", source: "ex-l1-011", name: "Neighbourhood Youth Website",
    text: "The Neighbourhood Youth Website invites articles for local teenage readers. Write about one idea learned in a school subject that you have used, or could use, to improve how people share a community space. Explain one specific actual or realistic situation and what the idea might achieve.",
    parts: [
      { label: "Topic", text: "One idea from a school subject" },
      { label: "Your job", text: "Show how it could help people share a community space" },
      { label: "Reader", text: "Local teenagers reading a website" },
      { label: "Must include", text: "One real or realistic situation, and what the idea might achieve" },
    ],
  },
  connection: {
    key: "connection", source: "ex-l1-004", name: "Learning that travels",
    text: "Write about one idea, skill or habit learned through a school activity that has helped, or could help, you in another part of life. Explain the connection.",
    parts: [
      { label: "Topic", text: "One idea, skill or habit from a school activity" },
      { label: "Your job", text: "Explain how it helps, or could help, in another part of life" },
      { label: "Reader", text: "Not given: write for a teacher marking the test" },
      { label: "Must include", text: "The connection between the two, explained" },
    ],
  },
};

/** The essay checkpoint's pair (QA T2-21, 4 Nov 2026): kept out of essay practice, so a student never meets the
 * checkpoint prompt first with the planning box and model essay. Our pick until William says which of his
 * prompts are checkpoint-only: "connection" (no reader given, like a test prompt) and "community". */
export const CHECKPOINT_PROMPTS: [string, string] = ["connection", "community"];

/** Two prompts per stop, like the test's choice of two (English plan v2, 6.1). All of William's prompts so far
 * are reflective; the test pairs two different kinds, so narrative, descriptive and letter prompts are still to come.
 * Only the three practice prompts are used here (the checkpoint's two are kept back), so stops share them for now. */
export const MODULE_PROMPTS: Record<string, [string, string]> = {
  E6: ["blog", "newsletter"],
  E7: ["groupHabit", "blog"],
  E8: ["newsletter", "groupHabit"],
  E9: ["groupHabit", "newsletter"],
};
export const ESSAY_MODULES = Object.keys(MODULE_PROMPTS);
export function promptsFor(code: string): EssayPrompt[] {
  return (MODULE_PROMPTS[code] ?? MODULE_PROMPTS.E6!).map((k) => PROMPTS[k]!);
}
/** The essay checkpoint's two prompts: the reserved pair, minus any a practice stop now uses; when none are left,
 * the prompts practice uses least. */
export function checkpointPrompts(): EssayPrompt[] {
  const used = new Map<string, number>();
  Object.values(MODULE_PROMPTS).flat().forEach((k) => used.set(k, (used.get(k) ?? 0) + 1));
  const free = Object.keys(PROMPTS).filter((k) => !used.has(k));
  const keys = [...CHECKPOINT_PROMPTS.filter((k) => free.includes(k)), ...free.filter((k) => !CHECKPOINT_PROMPTS.includes(k))];
  const fill = Object.keys(PROMPTS).filter((k) => !keys.includes(k)).sort((a, b) => (used.get(a) ?? 0) - (used.get(b) ?? 0));
  return [...keys, ...fill].slice(0, 2).map((k) => PROMPTS[k]!);
}

export interface Criterion { key: CriterionKey; label: string; rubricName: string; ask: string; colour: { bg: string; strong: string; ink: string } }
/** Student labels are short; rubricName is the plan's own wording. The band descriptors are in the plan (6.2). */
export const CRITERIA: Record<CriterionKey, Criterion> = {
  task: { key: "task", label: "Task and ideas", rubricName: "Task fulfilment and ideas", ask: "Did you answer every part, with real detail?", colour: { bg: dk("#fde4dc", "#5a342a"), strong: dk("#f6b8a5", "#a35a45"), ink: dk("#8f3b23", "#ffb8a3") } },
  organisation: { key: "organisation", label: "Organisation", rubricName: "Organisation and cohesion", ask: "Does each paragraph have one job, and do they link?", colour: { bg: dk("#d4f0ea", "#1d5750"), strong: dk("#97dccd", "#2f8577"), ink: dk("#0e5f55", "#97dccd") } },
  vocabulary: { key: "vocabulary", label: "Vocabulary", rubricName: "Vocabulary and register", ask: "Are your words precise and right for the reader?", colour: { bg: dk("#fdecc4", "#58451c"), strong: dk("#f6cf74", "#8f6d1f"), ink: dk("#7a5208", "#f6cf74") } },
  grammar: { key: "grammar", label: "Sentences and grammar", rubricName: "Sentence control and grammar", ask: "Are sentences clear, correct and varied?", colour: { bg: dk("#e9e0f8", "#463a66"), strong: dk("#c8b4ee", "#7560a8"), ink: dk("#4d3388", "#cfbdf2") } },
  mechanics: { key: "mechanics", label: "Spelling and punctuation", rubricName: "Mechanics", ask: "Spelling, punctuation and paragraphs", colour: { bg: dk("#dbe9f7", "#28486b"), strong: dk("#a8c8ec", "#467bb0"), ink: dk("#1f4f82", "#a8c8ec") } },
};

/** "What a good answer mentions" for each prompt. SAMPLE lists by Claude; William writes the real ones (W82). */
export const CHECKLISTS: Record<string, string[]> = {
  blog: ["Names one skill or idea, and the lesson or subject it came from", "Moves to a different part of your life (home, a hobby, family, your neighbourhood)", "One specific example: what you did and what happened", "Explains why the skill helped, not just that it did", "Sounds like an article for students your age", "Ends with what you learned or would do next"],
  newsletter: ["Says what the class lesson was", "Describes the change you made, clearly", "Gives the result, honestly (it can be small)", "One specific example with real detail", "Sounds right for a school newsletter", "Ends with why the change mattered"],
  groupHabit: ["Names one habit and the group project where you learned it", "Describes a real or realistic problem outside school", "Shows step by step how the habit helped", "Explains what changed because of it", "Written for students your age", "Ends with the bigger lesson, not a new story"],
  community: ["Names one idea and the school subject it came from", "Picks one shared space (a court, a library, a market, a park)", "Describes what goes wrong there now", "Shows how the idea could fix it", "Says what it might achieve, without pretending it already happened", "Written for local teenagers"],
  connection: ["Names one idea, skill or habit and the school activity", "Tells one short, specific experience", "Explains what you understood from it", "Shows where else it helps, and how", "Uses 'could' or 'would' if it hasn't happened yet", "Ends by tying the two parts together"],
};

/** Questions that get ideas flowing (E6.2: experience, observation, school learning, a realistic scenario). */
export const IDEA_STARTERS = [
  "Which subject, club or project taught you something you still use?",
  "Where outside school did it come in handy? Home, family, a hobby, your street.",
  "What exactly did you do? Picture one moment.",
  "What happened because of it? What did it teach you?",
];

export interface SampleEssay { promptKey: string; title: string; paragraphs: string[]; comments: EssayComment[] }
export interface MarkedEssay extends SampleEssay {
  marks: Marks;
  /** the plan's feedback sequence (6.3): two strengths, one content priority, one language priority,
   * one revision task and one goal for the next prompt */
  strengths: [string, string];
  contentPriority: string;
  languagePriority: string;
  revision: string;
  nextGoal: string;
}

/** A sample student essay on the blog prompt, with feedback comments and levels. SAMPLE text. */
export const SAMPLE_STUDENT: MarkedEssay = {
  promptKey: "blog",
  title: "The list that saved our stall",
  paragraphs: [
    "Have you ever forget something important because you were in a hurry? In science class, our teacher Mr Hadi taught us to make a checklist before every experiment. At first I thought it was boring, but this simple habit helped me a lot outside school.",
    "In science, we had to test which paper towel soaks up the most water. Before we started, we wrote every step on a list: measure 50 ml of water, cut each towel the same size, start the timer. Because we followed the list, our results was fair and we did not need to repeat the test.",
    "Last month my class ran a food stall at our schools charity day. I was in charge of the drinks. The night before, I made a checklist like in science: cups, ice, straws, the cash box and a sign with prices. In the morning my friend Bayu was very stressed because he forgot the plates for his stall. I checked my list and saw everything was there. We even lent him some cups. The stall was very good and we sold all the drinks before lunch.",
    "A checklist is good because it lets your brain think about the important things instead of remembering small things. Now I use one when I pack for camp and before tests.",
    "In conclusion, a checklist is a small habit but it make a big difference. If you want to be less stressed, try writing one tonight.",
  ],
  comments: [
    { id: "s1", criterion: "task", kind: "good", quote: "my class ran a food stall", note: "A real, specific example from a different part of your life. That is exactly what the prompt asks for." },
    { id: "s2", criterion: "task", kind: "fix", quote: "Now I use one when I pack for camp and before tests.", note: "Listing more places doesn't add much. Explain why the list helped at the stall instead: what would have gone wrong without it?" },
    { id: "s3", criterion: "organisation", kind: "good", quote: "At first I thought it was boring, but", note: "Your opening sets up a change, from bored to convinced. That gives the whole essay a direction." },
    { id: "s4", criterion: "organisation", kind: "fix", quote: "A checklist is good because", note: "This paragraph jumps in. Link it back to the stall first, for example: \"That morning showed me why a checklist works.\"" },
    { id: "s5", criterion: "organisation", kind: "fix", quote: "In conclusion,", note: "You don't need \"In conclusion\". Your last idea, try one tonight, is a strong ending on its own." },
    { id: "s6", criterion: "vocabulary", kind: "good", quote: "lets your brain think about the important things", note: "Plain and clear. A good choice for school readers." },
    { id: "s7", criterion: "vocabulary", kind: "fix", quote: "The stall was very good", note: "\"Very good\" is vague. Say what happened: \"Our stall ran smoothly\" tells the reader more." },
    { id: "s8", criterion: "grammar", kind: "good", quote: "Before we started, we wrote every step on a list", note: "Starting with \"Before we started\" changes the rhythm. Nice sentence variety." },
    { id: "s9", criterion: "grammar", kind: "fix", quote: "Have you ever forget", note: "After \"have you ever\", use \"forgotten\"." },
    { id: "s10", criterion: "grammar", kind: "fix", quote: "our results was fair", note: "\"Results\" is plural, so \"our results were fair\"." },
    { id: "s11", criterion: "grammar", kind: "fix", quote: "it make a big difference", note: "\"It makes\". Verbs after he, she or it end in -s." },
    { id: "s12", criterion: "mechanics", kind: "good", quote: "measure 50 ml of water, cut each towel the same size, start the timer", note: "Commas in a list, used correctly." },
    { id: "s13", criterion: "mechanics", kind: "fix", quote: "schools charity day", note: "The day belongs to the school, so it needs an apostrophe: school's." },
  ],
  marks: { task: 3, organisation: 2, vocabulary: 2, grammar: 2, mechanics: 3 },
  strengths: ["You stuck to one habit and one real example, so the essay stays on the prompt.", "Your science paragraph explains the steps clearly enough to copy."],
  contentPriority: "Paragraph 4: explain why the checklist helped at the stall, using what happened to Bayu.",
  languagePriority: "Check your verbs: forget or forgotten, was or were, make or makes.",
  revision: "Rewrite paragraph 4 so it starts from the stall and says what you learned. Three or four sentences is enough.",
  nextGoal: "On your next essay, read each verb with its subject before you hand in.",
};

/** A model essay on the Student Skills Newsletter prompt, with comments on why it works. SAMPLE text by Claude. */
export const SAMPLE_MODEL: SampleEssay = {
  promptKey: "groupHabit",
  title: "Give everyone a job",
  paragraphs: [
    "When my group started our history poster in Year 6, all four of us tried to do everything. Two people drew the same map, nobody wrote the captions, and we finished late. Our teacher suggested one change: give every person one clear job and write it on a sticky note. That habit has since helped me with a problem far from the classroom.",
    "On the next project, the sticky notes changed everything. Ayu found the facts, Rizal drew, I wrote the captions and Dewi checked the spelling. Because each of us knew what we were responsible for, we stopped arguing about who should do what. We handed the poster in two days early.",
    "Last December, my family hosted my grandmother's seventieth birthday. On the morning of the party, the kitchen was chaos. My cousins were all washing the same plates while the rice was burning. Then I remembered the sticky notes. I wrote five jobs on scraps of paper: rice, drinks, chairs, plates and welcoming guests. Each cousin took one. Within twenty minutes the house was calm, and my grandmother arrived to a table that was ready.",
    "What I learned is that a group does not fail because people are lazy. It often fails because nobody knows where their job ends and someone else's begins. A clear job gives each person something to finish and something to be proud of.",
    "I still keep a small pad of sticky notes in my bag. The next time a group starts to panic, I will not shout instructions. I will simply hand out jobs, one person at a time.",
  ],
  comments: [
    { id: "m1", criterion: "task", kind: "good", quote: "That habit has since helped me with a problem far from the classroom.", note: "Answers the prompt head on: a school habit, used outside school. The reader knows where the essay is going." },
    { id: "m2", criterion: "task", kind: "good", quote: "I wrote five jobs on scraps of paper: rice, drinks, chairs, plates and welcoming guests.", note: "One specific example with real details, instead of a list of many events." },
    { id: "m3", criterion: "organisation", kind: "good", quote: "On the next project, the sticky notes changed everything.", note: "Each paragraph opens with its main point, so the reader always knows where they are." },
    { id: "m4", criterion: "organisation", kind: "good", quote: "What I learned is that", note: "Moves from the story to the idea behind it. This is the reflective hinge from E9.1." },
    { id: "m5", criterion: "organisation", kind: "good", quote: "I will simply hand out jobs, one person at a time.", note: "Ends by looking forward, not with \"In conclusion\" and a repeat of the opening." },
    { id: "m6", criterion: "vocabulary", kind: "good", quote: "the kitchen was chaos", note: "Short and vivid. One strong word does more than \"very messy\"." },
    { id: "m7", criterion: "vocabulary", kind: "good", quote: "where their job ends and someone else's begins", note: "Precise: it names the real problem in plain words." },
    { id: "m8", criterion: "grammar", kind: "good", quote: "Because each of us knew what we were responsible for, we stopped arguing", note: "A longer sentence with \"because\", fully under control." },
    { id: "m9", criterion: "grammar", kind: "good", quote: "Each cousin took one.", note: "A very short sentence after a long one adds punch." },
    { id: "m10", criterion: "mechanics", kind: "good", quote: "my grandmother's seventieth birthday", note: "Apostrophe for belonging, used correctly." },
    { id: "m11", criterion: "mechanics", kind: "good", quote: "Ayu found the facts, Rizal drew, I wrote the captions and Dewi checked the spelling.", note: "Commas separate the list neatly." },
  ],
};
