/* ------------------------------------------------------------------------------------------------
 * Lesson and question content from the learning API (port foundation, 3 Dec 2026). Pure: no React, no fetching.
 * Shared by the lesson, practice, checkpoint and readiness slices
 * (docs/plan/platform/LIVING_ISLANDS_WIRING_SLICES_2_TO_6.md, section 0.3).
 *
 * The API never sends answers to the browser (audit F-02): a question part says only what input to show, and
 * `comparison_mode` is "server". Hints and the worked solution arrive later, from the hint and give-up endpoints,
 * and are attached here when the screen has them. lib/answer-check.ts checkAnswer() must not be called on these.
 * ---------------------------------------------------------------------------------------------- */
import type { components } from "@/lib/api/schema";

import type { AssetResolver } from "../components/blocks";
import type { ContentBlock, Lesson, LessonSection, Question, QuestionPart } from "../content/types";

export type ApiQuestion = components["schemas"]["PublicQuestionResponse"];
export type ApiDiagnosticQuestion = components["schemas"]["DiagnosticQuestionResponse"];
export type ApiHint = components["schemas"]["HintResponse"];
export type ApiSolution = components["schemas"]["SolutionResponse"];
export type ApiLesson = components["schemas"]["LessonResponse"];
type ApiSection = ApiLesson["sections"][number];

/** Marked on the server: the client never has the answer. */
export const SERVER_MARKED = "server";

/** The content blocks a hint or solution step carries. The API types them loosely; they are the same blocks as a
 *  question's prompt (math-content.tsx validates them when it draws). */
const blocksOf = (value: unknown): ContentBlock[] => (Array.isArray(value) ? (value as ContentBlock[]) : []);

/** A solution step: either { content: blocks } or a bare list of blocks. */
function stepBlocks(step: Record<string, unknown>): ContentBlock[] {
  return Array.isArray(step.content) ? blocksOf(step.content) : [];
}

/**
 * One question from the API, as the screens draw it.
 * `hints`: the stages unlocked so far (in order). `solution`: the worked solution once the server released it.
 * Diagnostic questions have no outcome or hints; they map the same way.
 */
export function questionFromApi(
  q: ApiQuestion | ApiDiagnosticQuestion,
  extra: { hints?: ApiHint[]; solution?: ApiSolution } = {},
): Question {
  const parts: QuestionPart[] = [...q.parts].sort((a, b) => a.position - b.position).map((p) => {
    const hints = (extra.hints ?? [])
      .map((h) => ({ stage: h.stage, content: blocksOf(h.parts.find((x) => x.position === p.position)?.content) }))
      .filter((h) => h.content.length > 0)
      .sort((a, b) => a.stage - b.stage);
    const solved = extra.solution?.parts.find((x) => x.position === p.position);
    return {
      label: p.label ?? null,
      prompt: blocksOf(p.prompt),
      marks: p.marks,
      response: { type: p.response_type, comparison_mode: SERVER_MARKED, ...(p.exact_form ? { exact: true } : {}) },
      placeholder: p.input_placeholder,
      ...(hints.length ? { hints } : {}),
      ...(solved ? { solution: solved.steps.map((step, i) => ({ position: i + 1, content: stepBlocks(step) })) } : {}),
    };
  });
  return {
    key: q.stable_key,
    revision: q.revision,
    title: q.title,
    difficulty: q.difficulty,
    calc: q.calculator_allowed,
    marks: q.total_marks,
    ...("primary_outcome" in q ? { outcome: q.primary_outcome } : {}),
    stem: blocksOf(q.stem),
    parts,
  };
}

function sectionFromApi(s: ApiSection): LessonSection {
  switch (s.type) {
    case "explanation":
    case "summary":
      return { stable_key: s.stable_key, type: s.type, title: s.title, blocks: blocksOf(s.blocks) };
    case "worked_example":
      return {
        stable_key: s.stable_key,
        type: "worked_example",
        title: s.title,
        prompt: blocksOf(s.prompt),
        steps: [...s.steps].sort((a, b) => a.position - b.position).map((step) => ({ position: step.position, content: blocksOf(step.content) })),
        ...(s.verification_note ? { verification_note: s.verification_note } : {}),
      };
    case "active_recall":
      return { stable_key: s.stable_key, type: "active_recall", title: s.title, prompt: blocksOf(s.prompt), responseType: s.response_type, ...(s.exact_form ? { exact: true } : {}) };
  }
}

/** A lesson from the API. Sections keep the API's order. "Check yourself" carries no answer or feedback. */
export function lessonFromApi(l: ApiLesson): Lesson {
  return {
    key: l.stable_key,
    unit: l.unit_key,
    title: l.title,
    status: l.content_status,
    summary: l.summary,
    minutes: l.estimated_minutes,
    objectives: l.objectives,
    required_practice: l.practice.question_count,
    sections: [...l.sections].sort((a, b) => a.position - b.position).map(sectionFromApi),
  };
}

/** True when the lesson has notes to show (the API says "pending" while they are written or reviewed). */
export const lessonHasNotes = (l: Pick<ApiLesson, "learning_material_state" | "sections">) =>
  l.learning_material_state === "ready" && l.sections.length > 0;

/**
 * Diagrams for one lesson or question, through the app's authenticated asset route (the same URL
 * components/math-content.tsx builds). Feed it to AssetContext.Provider around the screen.
 */
export function assetResolver(
  kind: "lesson" | "question",
  stableKey: string,
  assets: readonly { asset_key: string; alt_text: string }[],
): AssetResolver {
  const byKey = new Map(assets.map((a) => [a.asset_key, a]));
  return (key) => {
    const a = byKey.get(key);
    return a ? { src: `/api/v1/content-assets/${kind}/${encodeURIComponent(stableKey)}/${encodeURIComponent(a.asset_key)}`, alt: a.alt_text } : null;
  };
}

/** One resolver over several questions (a practice paper or checkpoint shows many at once). */
export function questionsAssetResolver(questions: readonly Pick<ApiQuestion, "stable_key" | "assets">[]): AssetResolver {
  const resolvers = questions.map((q) => assetResolver("question", q.stable_key, q.assets));
  return (key) => {
    for (const r of resolvers) {
      const hit = r(key);
      if (hit) return hit;
    }
    return null;
  };
}
