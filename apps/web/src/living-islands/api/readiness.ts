/* ------------------------------------------------------------------------------------------------
 * The readiness check from the learning API (port slice 5, 3 Dec 2026). Pure: no React, no fetching.
 * The API serves the diagnostic form without answers, keeps the learner's saved answers and marks the check on the
 * server (audit F-02). These functions turn its session into the CheckFlow's form and run, the screen's answers
 * into what the API saves, and its result into the report's shapes (screens/start/readiness-data.ts).
 * ---------------------------------------------------------------------------------------------- */
import type { components } from "@/lib/api/schema";

import { ISLANDS } from "../course";
import type { CheckRun } from "../screens/start/check-flow";
import {
  bandOf,
  type Answers,
  type Band,
  type CheckForm,
  type CheckQuestion,
  type FinalResult,
  type GroupScore,
  type ReadinessResult,
  type Recommendation,
  type TopicLabel,
} from "../screens/start/readiness-data";
import { questionFromApi } from "./content";
import type { LiveIsland } from "./maths-map";

export type ApiDiagnosticSession = components["schemas"]["DiagnosticSessionResponse"];
export type ApiDiagnosticResult = components["schemas"]["DiagnosticResultResponse"];
export type ApiDiagnosticNext = components["schemas"]["DiagnosticNextResponse"];
type ApiItem = ApiDiagnosticSession["items"][number];

const BANDS: readonly Band[] = ["getting_started", "on_track", "ahead"];
/** Scores can be fractional (item weights): one decimal for display. */
const round1 = (n: number) => Math.round(n * 10) / 10;
const levelOf = (schoolLevel: string): 1 | 2 => (schoolLevel === "secondary_2" ? 2 : 1);

const byPosition = (session: ApiDiagnosticSession): ApiItem[] => [...session.items].sort((a, b) => a.position - b.position);
const partPositions = (item: ApiItem): number[] => [...item.question.parts].map((p) => p.position).sort((a, b) => a - b);

/** "baseline" is the first check, "endline" the final one. */
export const kindOf = (purpose: ApiDiagnosticSession["purpose"]): "first" | "final" => (purpose === "endline" ? "final" : "first");

/** The questions as CheckFlow draws them. Topic groups are not sent (only the server scores), so no topic pill. */
export function formFromApi(session: ApiDiagnosticSession): CheckForm {
  return {
    title: session.title,
    minutes: session.estimated_minutes,
    form_key: session.form_key,
    items: byPosition(session).map((item): CheckQuestion => ({ ...questionFromApi(item.question), outcome: item.outcome_code, group: "" })),
  };
}

/** The saved answers, one array per question in part order (empty strings where nothing is saved). */
export function savedAnswers(session: ApiDiagnosticSession): Answers {
  return byPosition(session).map((item) => partPositions(item).map((p) => item.saved_answers?.[String(p)] ?? ""));
}

/** Where the learner is: a fresh session opens on question 1; one with saved answers says "Welcome back". */
export function runFromApi(session: ApiDiagnosticSession): CheckRun {
  const items = byPosition(session);
  const ans = savedAnswers(session);
  const started = items.some((item) => item.saved_at);
  const firstOpen = ans.findIndex((a) => a.some((v) => v.trim() === ""));
  const n = firstOpen < 0 ? Math.max(0, items.length - 1) : firstOpen;
  if (session.state === "submitted") return { step: "marking", started: true, n, ans, share: false };
  return { step: started ? "intro" : "q", started, n, ans, share: false };
}

/** The API's position for question k (0-based, in form order). */
export const positionAt = (session: ApiDiagnosticSession, k: number): number | undefined => byPosition(session)[k]?.position;

/**
 * What the API saves for question k: every part keyed by its position, or null while a part is still empty (the
 * API only accepts a complete answer for a question).
 */
export function answersForApi(session: ApiDiagnosticSession, k: number, vals: readonly string[]): Record<string, string> | null {
  const item = byPosition(session)[k];
  if (!item) return null;
  const positions = partPositions(item);
  if (positions.some((_, j) => !(vals[j] ?? "").trim())) return null;
  return Object.fromEntries(positions.map((p, j) => [String(p), (vals[j] ?? "").trim()]));
}

function groupsFromApi(result: ApiDiagnosticResult): GroupScore[] {
  const missed = new Set(result.outcome_scores.filter((o) => o.percentage < 100).map((o) => o.outcome_code));
  return result.topic_scores.map((t) => ({
    g: t.topic_group_key,
    got: round1(t.score),
    max: round1(t.max_score),
    pct: Math.round(t.percentage),
    wrong: t.outcome_codes.filter((code) => missed.has(code)),
    t: { code: t.topic_code, level: levelOf(t.school_level), title: t.title },
  }));
}

const bandFrom = (result: ApiDiagnosticResult): Band =>
  (BANDS as readonly string[]).includes(result.band) ? (result.band as Band) : bandOf(result.percentage);

/** The final check's score in the report's shape. */
export function finalFromApi(result: ApiDiagnosticResult): FinalResult {
  return { got: round1(result.score), max: round1(result.max_score), pct: round1(result.percentage), band: bandFrom(result), groups: groupsFromApi(result) };
}

/**
 * The first check's report from the server's result. Recommendations keep the server's ranking and lesson; where to
 * start is the first Level 1 recommendation (the prototype's rule), else the top one. `islands` (from the course
 * maps) finds each lesson's number on its island; without it the lesson number is 1.
 */
export function readinessFromApi(result: ApiDiagnosticResult, islands: readonly LiveIsland[] = []): ReadinessResult {
  const groups = groupsFromApi(result);
  const recs: Recommendation[] = [...result.recommendations].sort((a, b) => a.rank - b.rank).map((r) => {
    const t: TopicLabel = { code: r.topic_code, level: levelOf(r.school_level), title: r.topic_title };
    const isl = ISLANDS.findIndex((i) => i.code === t.code && i.level === t.level);
    const lk = Math.max(0, islands.find((i) => i.unitKey === r.unit_key)?.lessons.findIndex((l) => l.key === r.lesson_key) ?? 0);
    return { g: r.topic_group_key, t, isl, lk, lesson: r.lesson_title, lessonKey: r.lesson_key, pct: Math.round(r.percentage), got: round1(r.score), max: round1(r.max_score) };
  });
  const start = recs.find((r) => r.t.level === 1) ?? recs[0];
  const strengths = groups.filter((g) => g.pct >= 80).map((g) => g.t!);
  return { got: round1(result.score), max: round1(result.max_score), pct: round1(result.percentage), band: bandFrom(result), groups, recs, start, strengths };
}
