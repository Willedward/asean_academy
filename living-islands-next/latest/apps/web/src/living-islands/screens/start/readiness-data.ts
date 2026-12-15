/* ------------------------------------------------------------------------------------------------
 * The readiness checks: William's first check (38 questions, Level 1 and 2 maths) and the final check (the
 * "endline", form g3-sec1-2-math-endline-v1, 38 new questions on the same 19 topic groups), with the scoring from
 * the prototype (newmod.js dgScore, egmod.js egScore and egCompare). Same bands as his backend: under 50% getting
 * started, under 80% on track, else ahead.
 * In the app, GET /diagnostics/next and the attempt endpoints mark the answers; here the preview marks them with
 * the shared answer checker so the sample works offline.
 * ---------------------------------------------------------------------------------------------- */
import data from "../../content/sample-diagnostic.json";
import type { Question } from "../../content/types";
import { ISLANDS } from "../../course";
import { checkAnswer, texToPlain } from "../../lib/answer-check";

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

interface DiagnosticContent {
  source: string;
  groups: Record<string, { title: string }>;
  /** Level 1 islands in order, with the syllabus outcomes of each lesson (to point a weak topic at a lesson). */
  units: { code: string; lessons: { title: string; outcomes: string[] }[] }[];
  first: CheckForm;
  final: CheckForm;
  /** Diagrams (SVG markup) by asset key. */
  assets: Record<string, string>;
}

export const diagnostic = data as unknown as DiagnosticContent;
export const FIRST_FORM = diagnostic.first;
export const FINAL_FORM = diagnostic.final;

export type Band = "getting_started" | "on_track" | "ahead";
export const BAND: Record<Band, string> = { getting_started: "Getting started", on_track: "On track", ahead: "Ahead" };
export const bandOf = (pct: number): Band => (pct < 50 ? "getting_started" : pct < 80 ? "on_track" : "ahead");

export interface TopicLabel { code: string; level: 1 | 2; title: string }
export function topicLabel(g: string): TopicLabel {
  const level = g.includes("sec2") ? 2 : 1, code = (g.split("-").pop() ?? g).toUpperCase();
  return { code, level, title: diagnostic.groups[code]?.title ?? code };
}

export interface GroupScore { g: string; got: number; max: number; pct: number; wrong: string[] }
export interface Recommendation {
  g: string; t: TopicLabel;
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
export const marksGot = (q: Question, vals: string[]) =>
  q.parts.reduce((a, p, j) => a + (checkAnswer(p.response, vals[j] ?? "") ? partMax(p) : 0), 0);

export function islandFor(t: TopicLabel): number {
  return ISLANDS.findIndex((I) => I.code === t.code && I.level === t.level);
}

function groupsOf(form: CheckForm, ans: Answers) {
  const by: Record<string, GroupScore> = {};
  let got = 0, max = 0;
  form.items.forEach((q, k) => {
    const m = marksGot(q, ans[k] ?? []);
    got += m; max += q.marks;
    const g = (by[q.group] ??= { g: q.group, got: 0, max: 0, pct: 0, wrong: [] });
    g.got += m; g.max += q.marks;
    if (m < q.marks && q.outcome) g.wrong.push(q.outcome);
  });
  const groups = Object.values(by).map((x) => ({ ...x, pct: Math.round((x.got / x.max) * 100) }));
  const pct = Math.round((got / max) * 1000) / 10;
  return { got, max, pct, groups };
}

/** The first check's report (prototype dgScore): band, topics, the three weakest topics and where to start. */
export function scoreFirst(ans: Answers, form: CheckForm = FIRST_FORM): ReadinessResult {
  const { got, max, pct, groups } = groupsOf(form, ans);
  const ranked = groups.slice().sort((a, b) => a.pct - b.pct);
  const recOf = (x: GroupScore): Recommendation => {
    const t = topicLabel(x.g), isl = islandFor(t);
    let lesson = "", lk = 0;
    const unit = t.level === 1 && isl > -1 ? diagnostic.units[isl] : undefined;
    if (unit) {
      const o = x.wrong[0];
      unit.lessons.forEach((L, j) => { if (!lesson && o && L.outcomes.includes(o)) { lesson = L.title; lk = j; } });
      if (!lesson) { lesson = unit.lessons[0]?.title ?? ""; lk = 0; }
    } else if (isl > -1) lesson = ISLANDS[isl]?.lessons[0] ?? "";
    return { g: x.g, t, isl, lk, lesson, pct: x.pct, got: x.got, max: x.max };
  };
  const recs = ranked.slice(0, 3).map(recOf);
  const first1 = ranked.find((x) => topicLabel(x.g).level === 1);
  const start = first1 ? recOf(first1) : recs[0];
  const strengths = groups.filter((x) => x.pct >= 80).map((x) => topicLabel(x.g));
  return { got, max, pct, band: bandOf(pct), groups, recs, start, strengths };
}

export interface FinalResult { got: number; max: number; pct: number; band: Band; groups: GroupScore[] }
/** The final check's score (prototype egScore). */
export function scoreFinal(ans: Answers, form: CheckForm = FINAL_FORM): FinalResult {
  const { got, max, pct, groups } = groupsOf(form, ans);
  return { got, max, pct, band: bandOf(pct), groups };
}

export interface CompareRow { g: string; t: TopicLabel; pa: number; pb: number; d: number }
export interface Comparison { rows: CompareRow[]; up: number; down: number; same: number; gains: CompareRow[]; work: CompareRow[]; delta: number }
/** First against final, topic by topic (prototype egCompare). */
export function compare(a: { groups: GroupScore[]; pct: number }, b: { groups: GroupScore[]; pct: number }): Comparison {
  const map = new Map<string, { a?: GroupScore; b?: GroupScore }>();
  a.groups.forEach((x) => map.set(x.g, { a: x }));
  b.groups.forEach((x) => map.set(x.g, { ...(map.get(x.g) ?? {}), b: x }));
  const rows = [...map.entries()].map(([g, r]) => {
    const pa = r.a?.pct ?? 0, pb = r.b?.pct ?? 0;
    return { g, t: topicLabel(g), pa, pb, d: pb - pa };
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

/* ---------- sample answers (the Demo menu's "with sample answers") ---------- */

/** A correct answer for each part (prototype sampleVals), or "0" for a wrong one. */
export function sampleVals(q: Question, right: boolean): string[] {
  return q.parts.map((p) => {
    const r = p.response;
    if (!right) return "0";
    let a = String(r.canonical_answer || r.canonical_expression || texToPlain(r.canonical_latex ?? ""));
    if (r.comparison_mode === "prime_factorisation") a = texToPlain(r.canonical_latex ?? "");
    if (r.comparison_mode === "ordered_numeric_list") a = a.replace(/^\[|\]$/g, "");
    return a;
  });
}

// NEW: sample until the API has it (which first-check questions the sample student gets right)
export const SAMPLE_FIRST_RIGHT = [0, 1, 2, 4, 5, 6, 7, 8, 10, 11, 12, 14, 15, 16, 18, 19, 21, 22, 24, 26, 28, 30, 33];

export const sampleFirstAnswers = (): Answers => FIRST_FORM.items.map((q, k) => sampleVals(q, SAMPLE_FIRST_RIGHT.includes(k)));

/** A believable final check (prototype egSample): weak topics grow, middling ones edge up, one strong topic dips a little. */
export function sampleFinalAnswers(first: ReadinessResult): Answers {
  const bp: Record<string, number> = {};
  first.groups.forEach((x) => { bp[x.g] = x.pct; });
  let dip: string | null = null;
  const seen: Record<string, number> = {};
  return FINAL_FORM.items.map((q) => {
    const b = bp[q.group] ?? 50, isFirst = !seen[q.group];
    seen[q.group] = (seen[q.group] ?? 0) + 1;
    if (b === 100 && !dip) dip = q.group;
    const right = q.group === dip ? !isFirst : b >= 50 && b < 100 ? seen[q.group] !== 2 : true;
    return sampleVals(q, right);
  });
}

/** Diagrams for <Blocks> (wrap the check in AssetContext.Provider value={diagnosticAsset}). */
export function diagnosticAsset(key: string): { src: string; alt: string } | null {
  const svg = diagnostic.assets[key];
  if (!svg) return null;
  const alt = /<desc[^>]*>([\s\S]*?)<\/desc>/.exec(svg)?.[1] ?? /<title[^>]*>([\s\S]*?)<\/title>/.exec(svg)?.[1] ?? "Diagram";
  return { src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`, alt };
}

/* ---------- the clearer results page (decided 3 Nov 2026, from the RevisionDojo research) ---------- */

export type TopicStatus = "not_yet" | "close" | "ready";
export const TOPIC_STATUS: Record<TopicStatus, string> = { not_yet: "Not yet", close: "Close", ready: "Ready" };
/** Same cut-offs as the bands: under 50% not yet, under 80% close, else ready. */
export const statusOf = (pct: number): TopicStatus => (pct < 50 ? "not_yet" : pct < 80 ? "close" : "ready");

/** The tutor's read: 2 to 3 plain sentences on where the student stands and what to do first. */
export function tutorsRead(r: ReadinessResult): string {
  const start = r.start ?? r.recs[0], pct = Math.round(r.pct);
  const one = r.band === "ahead"
    ? `You're ahead: ${pct}% of the marks. Level 1 is mostly secure, so the Level 2 topics are where your next marks are.`
    : r.band === "on_track"
      ? `You're on track: ${pct}% of the marks, and ${r.strengths.length === 1 ? "1 topic is" : `${r.strengths.length} topics are`} already ready.`
      : `You've made a start: ${pct}% of the marks. Lots of this is still new, which is normal at the start of the course.`;
  const two = start ? ` Your biggest fix is ${start.t.title} (${start.got} of ${start.max} marks): fix it first and the topics built on it get easier.` : "";
  return `${one}${two} This shows where to start; it doesn't predict the scholarship result.`;
}
