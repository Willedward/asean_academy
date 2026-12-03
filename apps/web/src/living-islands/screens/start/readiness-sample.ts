/* ------------------------------------------------------------------------------------------------
 * The preview's readiness checks (port slice 5): the bundled forms with every answer, browser marking from the
 * prototype (newmod.js dgScore, egmod.js egScore), the Demo menu's sample answers and the bundled diagrams.
 * Preview only. The app's readiness routes never import this file: the API serves the forms without answers and
 * marks them (api/readiness.ts). It is on the marking guard's list until the preview no longer needs it.
 * ---------------------------------------------------------------------------------------------- */
import data from "../../content/sample-diagnostic.json";
import type { Question } from "../../content/types";
import { ISLANDS } from "../../course";
import { checkAnswer, texToPlain } from "../../lib/answer-check";
import {
  bandOf, islandFor, partMax, topicLabel,
  type Answers, type CheckForm, type FinalResult, type GroupScore, type ReadinessResult, type Recommendation,
} from "./readiness-data";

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


export const marksGot = (q: Question, vals: string[]) =>
  q.parts.reduce((a, p, j) => a + (checkAnswer(p.response, vals[j] ?? "") ? partMax(p) : 0), 0);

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

/** The final check's score (prototype egScore). */
export function scoreFinal(ans: Answers, form: CheckForm = FINAL_FORM): FinalResult {
  const { got, max, pct, groups } = groupsOf(form, ans);
  return { got, max, pct, band: bandOf(pct), groups };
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

