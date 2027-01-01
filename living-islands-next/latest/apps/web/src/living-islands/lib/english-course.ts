/* ------------------------------------------------------------------------------------------------
 * William's English course, read from content/english-course.json (a read-only copy of his repo's
 * backend_resources/english/v1 at 865d47e, built by tools/english/build-content.py). Everything is draft.
 * Types follow his english_models.py (EnglishObjectiveQuestion, EnglishPassage, EnglishAssessmentForm, lessons).
 * In the app these come from his English API instead; only this file changes.
 * ---------------------------------------------------------------------------------------------- */
import raw from "../content/english-course.json";
import { LESSONS_V2, QUESTIONS_V2 } from "../content/english-lessons-v2"; // NEW (4 Dec 2026): rebuilt sample lessons, checked before William's copy
import type { WritingTask } from "./writing-check";

export type EnglishQuestionType = "vocabulary_in_context" | "grammar_usage" | "banked_cloze" | "open_cloze" | "reading_comprehension" | "editing" | "composition_planning" | "exam_strategy";
export type ExposurePool = "lesson_example" | "guided_practice" | "independent_practice" | "exit_ticket" | "retry_review" | "module_checkpoint" | "baseline_diagnostic" | "endline_diagnostic" | "full_mock" | "protected_reserve";

export interface ChoiceOption { key: string; text: string }
export interface SingleChoiceResponse { type: "single_choice"; options: ChoiceOption[]; correct_key: string; choice_rationales: Record<string, string> }
export interface MultipleResponse { type: "multiple_response"; options: ChoiceOption[]; correct_keys: string[]; choice_rationales: Record<string, string> }
export interface ShortTextResponse {
  type: "short_text"; canonical_answer: string; accepted_alternatives: string[];
  normalisation: { unicode_form?: string; collapse_whitespace?: boolean; case_sensitive?: boolean; strip_terminal_punctuation?: boolean };
  rationale: string;
}
export type EnglishResponse = SingleChoiceResponse | MultipleResponse | ShortTextResponse;
export interface EnglishPart { position: number; prompt: string; response: EnglishResponse; hint: string; correct_explanation: string }
export interface EnglishQuestion {
  stable_key: string; bank_key: string; outcome_code: string; title: string; difficulty: number;
  question_type: EnglishQuestionType; exposure_pool: ExposurePool; feedback_timing: "after_item" | "after_group";
  status: string; passage_ref?: { stable_key: string; revision: number } | null; instructions: string; parts: EnglishPart[];
}
export interface EnglishPassage { stable_key: string; title: string; text_type: string; paragraphs: string[]; attribution?: string; status: string }
export type LessonSectionType = "retrieval_warmup" | "explicit_model" | "worked_analysis" | "guided_practice" | "independent_application" | "error_classification" | "exit_ticket";
export interface LessonSection {
  position: number; section_type: LessonSectionType; title: string; content: string[]; question_keys: string[];
  /** NEW (4 Dec 2026): written tasks after the questions (rebuilt lessons only, lib/writing-check.ts). Not marked. */
  writing?: WritingTask[];
}
export interface EnglishLesson { stable_key: string; lesson_code: string; outcome_code: string; title: string; summary: string; estimated_minutes: number; status: string; sections: LessonSection[] }
export interface CatalogueLesson { position: number; lesson_code: string; stable_key: string; title: string; outcome_code: string; outcome: string; route_tags: ("full" | "core" | "sprint")[] }
export interface CatalogueModule { position: number; module_code: string; stage: string; title: string; purpose: string; lessons: CatalogueLesson[] }
export interface EnglishForm {
  form_key: string; form_type: "baseline" | "endline" | "endline_reserve" | "checkpoint" | "mock"; title: string; status: string;
  protected: boolean; tutoring_enabled: boolean; feedback_timing: "after_form"; expected_scored_part_count: number;
  task_part_distribution: Record<string, number>; question_keys: string[]; paired_form_key?: string; module_code?: string; mastery_lesson_keys?: string[];
}

interface Course {
  source: string;
  catalogue: { title: string; modules: CatalogueModule[]; exam_profile_key: string };
  lessons: Record<string, EnglishLesson>;
  questions: Record<string, EnglishQuestion>;
  passages: Record<string, EnglishPassage>;
  forms: Record<string, EnglishForm>;
}
const C = raw as unknown as Course;

export const ENGLISH_SOURCE = C.source;
export const ENGLISH_MODULES: CatalogueModule[] = C.catalogue.modules;

export function englishModule(code: string): CatalogueModule | undefined {
  return ENGLISH_MODULES.find((m) => m.module_code === code);
}
/** The written lesson, or undefined while William's team is still writing it (15 of 51 on 2 Nov). */
export function englishLesson(key: string): EnglishLesson | undefined {
  return LESSONS_V2[key] ?? C.lessons[key]; // NEW: a rebuilt lesson replaces William's for the preview
}
export function englishQuestion(key: string): EnglishQuestion | undefined {
  return QUESTIONS_V2[key] ?? C.questions[key]; // NEW: the rebuilt lessons' own questions
}
export function englishPassage(key: string): EnglishPassage | undefined {
  return C.passages[key];
}
export function passageOf(q: EnglishQuestion): EnglishPassage | undefined {
  return q.passage_ref ? C.passages[q.passage_ref.stable_key] : undefined;
}
/** Both checkpoint forms (A, B) of a module. */
export function checkpointForms(moduleCode: string): EnglishForm[] {
  return Object.values(C.forms).filter((f) => f.form_type === "checkpoint" && f.module_code === moduleCode).sort((a, b) => a.form_key.localeCompare(b.form_key));
}
export function englishForm(key: string): EnglishForm | undefined {
  return C.forms[key];
}
/** Extra practice for a module after its lessons: the bank's practice and retry questions for the module's outcomes. */
export function modulePractice(moduleCode: string): EnglishQuestion[] {
  const m = englishModule(moduleCode);
  if (!m) return [];
  const outcomes = new Set(m.lessons.map((l) => l.outcome_code));
  const inLessons = new Set(Object.values({ ...C.lessons, ...LESSONS_V2 }).flatMap((l) => l.sections.flatMap((s) => s.question_keys)));
  return Object.values(C.questions).filter((q) => outcomes.has(q.outcome_code) && !inLessons.has(q.stable_key) && (q.exposure_pool === "independent_practice" || q.exposure_pool === "retry_review" || q.exposure_pool === "guided_practice"));
}

/** Plain-language names of William's question types (shown on the paper). */
export const QUESTION_TYPE_NAME: Record<EnglishQuestionType, string> = {
  vocabulary_in_context: "Vocabulary in context", grammar_usage: "Grammar", banked_cloze: "Banked cloze", open_cloze: "Open cloze",
  reading_comprehension: "Reading", editing: "Editing", composition_planning: "Planning a composition", exam_strategy: "Exam strategy",
};
/** Plain-language names of the 7 lesson sections (William's fixed lesson shape). */
export const SECTION_NAME: Record<LessonSectionType, string> = {
  retrieval_warmup: "Warm up", explicit_model: "Learn it", worked_analysis: "Worked example", guided_practice: "Try it with help",
  independent_application: "On your own", error_classification: "Spot the mistake", exit_ticket: "Check yourself",
};

/** Marks a short-text answer the way William's ShortTextResponse normalisation says. */
export function checkShortText(r: ShortTextResponse, given: string): boolean {
  const norm = (s: string) => {
    let t = s.normalize("NFKC");
    if (r.normalisation.collapse_whitespace !== false) t = t.replace(/\s+/g, " ").trim();
    if (r.normalisation.strip_terminal_punctuation) t = t.replace(/[.!?,;:]+$/, "");
    if (!r.normalisation.case_sensitive) t = t.toLowerCase();
    return t.replace(/[‘’]/g, "'");
  };
  const g = norm(given);
  return g.length > 0 && [r.canonical_answer, ...(r.accepted_alternatives ?? [])].some((a) => norm(a) === g);
}

/** The module a lesson belongs to (by its stable key) and the lesson's 1-based position in it. */
export function moduleOfLesson(lessonKey: string): { module: CatalogueModule; position: number } | undefined {
  for (const m of ENGLISH_MODULES) {
    const l = m.lessons.find((x) => x.stable_key === lessonKey);
    if (l) return { module: m, position: l.position };
  }
  return undefined;
}

/** The harbour stops' subtitles live in the small index (lib/english-index.ts) so the map can read them. */
export { MODULE_NICKNAME } from "./english-index";

/** Modules whose lessons are the steps of one routine the student repeats (shown as "The E3 routine"). */
export const ROUTINE_MODULES = new Set(["E3"]);
