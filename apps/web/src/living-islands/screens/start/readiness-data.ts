/* ------------------------------------------------------------------------------------------------
 * The readiness checks' types, bands and labels (no answers here, so the app can import this file).
 * William's first check (38 questions, Level 1 and 2 maths) and the final check (the "endline"). Same bands as his
 * backend: under 50% getting started, under 80% on track, else ahead.
 * In the app the API marks the answers (api/readiness.ts maps its result). The preview's bundled forms, its
 * browser marking and the sample answers live in readiness-sample.ts (port slice 5, audit F-02).
 * ---------------------------------------------------------------------------------------------- */
import type { Question } from "../../content/types";
import { ISLANDS } from "../../course";

export interface CheckQuestion extends Question {
  /** Topic group, e.g. "g3-sec1-n1" (Level 1, N1) or "g3-sec2-g4" (Level 2, G4). */
  group: string;
}

export interface CheckForm {
  title: string;
  minutes: number;
  form_key?: string;
  items: CheckQuestion[];
}

export type Band = "getting_started" | "on_track" | "ahead";
export const BAND: Record<Band, string> = { getting_started: "Getting started", on_track: "On track", ahead: "Ahead" };
export const bandOf = (pct: number): Band => (pct < 50 ? "getting_started" : pct < 80 ? "on_track" : "ahead");

export interface TopicLabel { code: string; level: 1 | 2; title: string }
export function topicLabel(g: string): TopicLabel {
  const level = g.includes("sec2") ? 2 : 1, code = (g.split("-").pop() ?? g).toUpperCase();
  /* the course's own topic titles (the same as the diagnostic's; the API sends its titles with each result) */
  return { code, level, title: ISLANDS.find((i) => i.code === code && i.level === level)?.title ?? code };
}

export interface GroupScore {
  g: string; got: number; max: number; pct: number; wrong: string[];
  /** The topic's label from the API result (the app); without it, topicLabel(g). */
  t?: TopicLabel;
}
/** A topic group's label: the API's when the result came from the API, else the course's. */
export const labelOf = (x: { g: string; t?: TopicLabel }): TopicLabel => x.t ?? topicLabel(x.g);
export interface Recommendation {
  g: string; t: TopicLabel;
  /** The lesson to start with, from the API (the app); the preview finds it by island and index. */
  lessonKey?: string;
  /** Index into ISLANDS, or -1. */
  isl: number;
  /** Lesson index on that island. */
  lk: number;
  lesson: string; pct: number; got: number; max: number;
}
export interface ReadinessResult {
  got: number; max: number; pct: number; band: Band;
  groups: GroupScore[];
  recs: Recommendation[];
  start: Recommendation | undefined;
  strengths: TopicLabel[];
}
export type Answers = string[][];

export const emptyAnswers = (form: CheckForm): Answers => form.items.map((q) => q.parts.map(() => ""));
export const isAnswered = (a: string[] | undefined) => !!a && a.some((v) => v.trim() !== "");

export const partMax = (p: Question["parts"][number]) => p.marks ?? (p.solution ?? []).reduce((a, s) => a + (s.mark_value ?? 0), 0);
export function islandFor(t: TopicLabel): number {
  return ISLANDS.findIndex((I) => I.code === t.code && I.level === t.level);
}

export interface FinalResult { got: number; max: number; pct: number; band: Band; groups: GroupScore[] }
export interface CompareRow { g: string; t: TopicLabel; pa: number; pb: number; d: number }
export interface Comparison { rows: CompareRow[]; up: number; down: number; same: number; gains: CompareRow[]; work: CompareRow[]; delta: number }
/** First against final, topic by topic (prototype egCompare). */
export function compare(a: { groups: GroupScore[]; pct: number }, b: { groups: GroupScore[]; pct: number }): Comparison {
  const map = new Map<string, { a?: GroupScore; b?: GroupScore }>();
  a.groups.forEach((x) => map.set(x.g, { a: x }));
  b.groups.forEach((x) => map.set(x.g, { ...(map.get(x.g) ?? {}), b: x }));
  const rows = [...map.entries()].map(([g, r]) => {
    const pa = r.a?.pct ?? 0, pb = r.b?.pct ?? 0;
    return { g, t: r.b?.t ?? r.a?.t ?? topicLabel(g), pa, pb, d: pb - pa };
  });
  const up = rows.filter((r) => r.d > 0).length, down = rows.filter((r) => r.d < 0).length;
  const gains = rows.slice().sort((x, y) => y.d - x.d).filter((r) => r.d > 0).slice(0, 3);
  const work = rows.slice().sort((x, y) => x.pb - y.pb || x.d - y.d).slice(0, 3);
  return { rows, up, down, same: rows.length - up - down, gains, work, delta: Math.round((b.pct - a.pct) * 10) / 10 };
}

/** William's diagnostic_recommendations._reason(), word for word (prototype plReason). */
export function reasonFor(pct: number): string {
  if (pct < 50) return "Start here to rebuild the foundation shown by this readiness check.";
  if (pct < 80) return "Practise this next to turn partial understanding into reliable marks.";
  return "This was your lowest topic score, so use this lesson as a stretch review.";
}

/* ---------- the clearer results page (decided 3 Nov 2026, from the RevisionDojo research) ---------- */

export type TopicStatus = "not_yet" | "close" | "ready";
export const TOPIC_STATUS: Record<TopicStatus, string> = { not_yet: "Not yet", close: "Close", ready: "Ready" };
/** Same cut-offs as the bands: under 50% not yet, under 80% close, else ready. */
export const statusOf = (pct: number): TopicStatus => (pct < 50 ? "not_yet" : pct < 80 ? "close" : "ready");

/** Every topic is Ready: the report has no weak spot to name (glitch maths #8). */
export const noWeakSpot = (r: { groups: GroupScore[] }) => r.groups.length > 0 && r.groups.every((g) => statusOf(g.pct) === "ready");

/** The tutor's read: 2 to 3 plain sentences on where the student stands and what to do first. */
export function tutorsRead(r: ReadinessResult): string {
  const start = r.start ?? r.recs[0], pct = Math.round(r.pct);
  if (noWeakSpot(r)) return `You're ahead: ${pct}% of the marks, and every topic is ready. There is no weak spot to fix first, so keep your marks fresh with practice. This shows where to start; it doesn't predict the scholarship result.`;
  const one = r.band === "ahead"
    ? `You're ahead: ${pct}% of the marks. Level 1 is mostly secure, so the Level 2 topics are where your next marks are.`
    : r.band === "on_track"
      ? `You're on track: ${pct}% of the marks, and ${r.strengths.length === 1 ? "1 topic is" : `${r.strengths.length} topics are`} already ready.`
      : `You've made a start: ${pct}% of the marks. Lots of this is still new, which is normal at the start of the course.`;
  const two = start ? ` Your biggest fix is ${start.t.title} (${start.got} of ${start.max} marks): fix it first and the topics built on it get easier.` : "";
  return `${one}${two} This shows where to start; it doesn't predict the scholarship result.`;
}
