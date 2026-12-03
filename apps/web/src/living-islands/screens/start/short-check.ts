/* ------------------------------------------------------------------------------------------------
 * The short public readiness check (phase 21, approved by Alvaro on 2 Nov 2026, A105; QA T3-16).
 * Taken from the public page before sign-up: 12 questions picked from William's first check (FIRST_FORM), maths
 * only, about 15 minutes. Nothing about the result shows before sign-up; after the parent creates the account, a
 * rough band shows ("Getting started / On track / Ahead"), and the full 38-question check inside the app gives the
 * topic detail.
 *
 * How the 12 are picked (SHORT_PICKS):
 *   - 12 different topic groups out of the 19: 7 Level 1 and 5 Level 2, so the foundation weighs a bit more.
 *   - Strands like the full form: 8 Number and algebra, 2 Geometry, 2 Statistics and probability.
 *   - Easy to harder: Level 1 before Level 2, fewer marks before more (orderShort). The 2-mark questions open,
 *     the 4-mark probability question closes.
 *   - No calculator questions, so a phone is enough.
 *   - Time: the full form is 112 marks in about 60 minutes; these 12 are 30 marks, so about 16 minutes, which the
 *     page rounds to "about 15 minutes" (shortMinutes, aboutMinutes).
 * Rough band (scoreShort): the same cut-offs as the full check and William's backend (under 50% of the marks
 * Getting started, under 80% On track, else Ahead). Skipped questions count as not yet learned. With 12 questions
 * the band is rough, so the card never shows topic bars, and it always says so (ROUGH_NOTE).
 * In the app: // NEW (a short form key, e.g. g3-sec1-2-math-short-v1, on GET /diagnostics/next for guests, and a
 * guest attempt that is joined to the child's account at sign-up). Answers stay 24 hours on the device (SAVE_HOURS).
 * ---------------------------------------------------------------------------------------------- */
import { bandOf, topicLabel, type Answers, type Band, type CheckForm, type CheckQuestion } from "./readiness-data";
import { FIRST_FORM, marksGot, sampleVals } from "./readiness-sample";

/** Indexes into FIRST_FORM.items (each a different topic group). */
export const SHORT_PICKS = [
  0, // L1 N1 prime numbers, 2 marks
  8, // L1 N4 average speed, 2
  32, // L1 S1 frequency, 2
  2, // L1 N2 ratio, 3
  18, // L1 N7 equations, 3
  14, // L1 N6 coordinates (midpoint, translation), 3
  23, // L1 G1 angles on a line, 3
  4, // L2 N2 map scale, 2
  12, // L2 N5 formula, 2
  16, // L2 N6 functions, 2
  24, // L2 G2 congruent triangles, 2
  37, // L2 S2 probability of an even product, 4
] as const;

/** Easy to harder: Level 1 first, then fewer marks first, then the order of the full form. */
export function orderShort(items: { q: CheckQuestion; i: number }[]): { q: CheckQuestion; i: number }[] {
  return items.slice().sort((a, b) => topicLabel(a.q.group).level - topicLabel(b.q.group).level || a.q.marks - b.q.marks || a.i - b.i);
}

const totalMarks = (f: CheckForm) => f.items.reduce((a, q) => a + q.marks, 0);

/** Minutes for a form, at the full first check's pace (its minutes over its marks). */
export function shortMinutes(f: CheckForm, full: CheckForm = FIRST_FORM): number {
  return Math.round((totalMarks(f) * full.minutes) / totalMarks(full));
}
/** What the page says: the nearest 5 minutes ("about 15 minutes"). */
export const aboutMinutes = (m: number) => Math.max(5, Math.round(m / 5) * 5);

export function buildShortForm(full: CheckForm = FIRST_FORM, picks: readonly number[] = SHORT_PICKS): CheckForm {
  const items = orderShort(picks.map((i) => ({ q: full.items[i]!, i }))).map((x) => x.q);
  const f: CheckForm = { title: "ASEAN Scholarship Mathematics short readiness check", minutes: 0, form_key: "g3-sec1-2-math-short-v1", items }; // NEW: form key
  return { ...f, minutes: aboutMinutes(shortMinutes(f, full)) };
}

export const SHORT_FORM: CheckForm = buildShortForm();

/* ---------- the rough band ---------- */

export interface ShortResult {
  band: Band;
  got: number;
  max: number;
  pct: number;
  answered: number;
  total: number;
}

/** Marks the short check. Skipped questions count as not yet learned. */
export function scoreShort(ans: Answers, form: CheckForm = SHORT_FORM): ShortResult {
  let got = 0, max = 0, answered = 0;
  form.items.forEach((q, k) => {
    const v = ans[k] ?? [];
    if (v.some((x) => x.trim() !== "")) answered++;
    got += marksGot(q, v);
    max += q.marks;
  });
  const pct = max ? Math.round((got / max) * 1000) / 10 : 0;
  return { band: bandOf(pct), got, max, pct, answered, total: form.items.length };
}

/** One line under the band, plain and honest. */
export const ROUGH_LINE: Record<Band, { en: string; id: string }> = {
  getting_started: { en: "A lot of this is still new, which is normal at the start. The course begins at the beginning.", id: "Banyak materi yang masih baru, dan itu wajar di awal. Kursusnya dimulai dari dasar." },
  on_track: { en: "A good base. Some topics are secure and some need practice.", id: "Dasar yang baik. Sebagian topik sudah kuat, sebagian perlu latihan." },
  ahead: { en: "Strong for this stage. The full check shows where the next marks are.", id: "Kuat untuk tahap ini. Cek lengkap menunjukkan di mana nilai berikutnya bisa didapat." },
};
export const ROUGH_NOTE = {
  en: "This is a rough band from a 15-minute check with 12 questions. The full check inside the app (38 questions, about an hour) shows every topic and where to start. Neither one predicts the scholarship result.",
  id: "Ini perkiraan kasar dari cek 15 menit dengan 12 soal. Cek lengkap di dalam aplikasi (38 soal, sekitar satu jam) menunjukkan setiap topik dan titik mulainya. Keduanya tidak memprediksi hasil beasiswa.",
};

/* ---------- saved on the device ---------- */

/** How long the answers stay on the device before sign-up. */
export const SAVE_HOURS = 24;
export const isStillSaved = (savedAt: number, now: number) => now - savedAt < SAVE_HOURS * 3600 * 1000;

/* ---------- sample answers (Demo menu) ---------- */

/** Which short-check questions the sample child gets right: most of Level 1, some of Level 2 (On track). */
// NEW: sample until the API has it
export const SAMPLE_SHORT_RIGHT = [0, 1, 2, 3, 4, 6, 7, 9];
export const sampleShortAnswers = (): Answers => SHORT_FORM.items.map((q, k) => sampleVals(q, SAMPLE_SHORT_RIGHT.includes(k)));
