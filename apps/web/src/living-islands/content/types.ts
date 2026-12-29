/* Lesson and question content, in the learning API's shape (LessonResponse sections and blocks, question parts with
 * responses, hints and mark-scheme lines). The preview reads a snapshot of the repo's course content
 * (sample-course.json); in the app these come from getLesson() and the practice session endpoints. */
import type { ContentBlock } from "@/components/math-content";

export type { ContentBlock };

/** How an answer is checked. In the app, questions come from the API without their answers (audit F-02): the
 *  response only says what kind of input to show (`type`) and `comparison_mode` is "server". */
export interface AnswerSpec {
  type: string;
  comparison_mode: string;
  canonical_answer?: string | number;
  accepted_answers?: (string | number)[];
  canonical_expression?: string;
  canonical_latex?: string;
  unit?: string;
  variables?: string[];
  /** The answer is exact and may use √ and π (comparison mode exact_surd; the API's exact_form). */
  exact?: boolean;
}

export type LessonSection =
  | { stable_key: string; type: "explanation" | "summary"; title: string; blocks: ContentBlock[] }
  | { stable_key: string; type: "worked_example"; title: string; prompt: ContentBlock[]; steps: { position: number; content: ContentBlock[] }[]; verification_note?: string }
  /* "Check yourself". From the API there is no `response` or `feedback` (the server marks it and sends the feedback
     with the result); `responseType` says which input to show. The preview's snapshot has all three. */
  | { stable_key: string; type: "active_recall"; title: string; prompt: ContentBlock[]; response?: AnswerSpec; feedback?: ContentBlock[]; responseType?: "numeric" | "algebraic_expression"; exact?: boolean };

export interface Lesson {
  key: string;
  unit: string;
  title: string;
  /** "draft" until a former scholar has checked it. */
  status: string;
  summary: string;
  minutes: number;
  objectives: string[];
  required_practice?: number;
  sections: LessonSection[];
}

export interface QuestionPart {
  label: string | null;
  prompt: ContentBlock[];
  marks?: number;
  response: AnswerSpec;
  /** What the input box shows before typing, e.g. "Enter a number" (from the API). */
  placeholder?: string;
  hints?: { stage: number; content: ContentBlock[] }[];
  solution?: { position: number; content: ContentBlock[]; mark_type?: string | null; mark_value?: number | null }[];
}

export interface Question {
  key: string;
  /** The question's revision. An attempt must name the revision it answers (from the API; the preview has none). */
  revision?: number;
  title: string;
  difficulty: number;
  calc: boolean;
  marks: number;
  /** Syllabus outcome, e.g. "1.1" (checkpoint questions use it to point back to a lesson). */
  outcome?: string;
  stem: ContentBlock[];
  parts: QuestionPart[];
}

/** One island's checkpoint: two forms of real questions (a retry gets the other form). */
export interface CheckpointForms {
  code: string;
  forms: Question[][];
  /** Syllabus outcomes covered by each lesson on the island, in order. */
  outcomes: string[][];
}

export interface CourseContent {
  source: string;
  /** Lesson keys for each Level 1 island, in order (Level 2 is not written yet). */
  islands: string[][];
  lessons: Record<string, Lesson>;
  questions: Record<string, Question>;
  /** Practice questions per lesson key. */
  practice: Record<string, string[]>;
  /** Lesson diagrams (SVG markup) by asset key. */
  assets: Record<string, string>;
  /** Checkpoint forms for each Level 1 island, in order. */
  checkpoints: CheckpointForms[];
}

/** Where the map gets lesson content from: the API in the app, the snapshot in the preview. */
export interface CourseSource {
  /** The lesson for island `island` (0 to 18), lesson `k` (0-based), or null while it isn't written. */
  lesson: (island: number, k: number) => Lesson | null;
  /** `round` 0 is the lesson's paper; 1, 2, ... are "Practise again" papers with fresh questions. */
  practice: (lesson: Lesson, round?: number) => Question[];
  asset: (key: string) => { src: string; alt: string } | null;
  /** Checkpoint questions for island `island` on try number `attempt` (0, 1, ...), or null while none are written. */
  checkpoint?: (island: number, attempt: number) => { questions: Question[]; lessonFor: (q: Question) => number } | null;
  /** // NEW (phase 18): a "Practise again" paper (round 1+) mixed with earlier finished lessons; `spot` is where the
   *  student is on the maths map. Without it, Practise again stays on the one lesson. */
  mixed?: (island: number, k: number, round: number, spot: { island: number; lessonsDone: number }) => { q: Question; i: number; k: number; current: boolean }[];
}
