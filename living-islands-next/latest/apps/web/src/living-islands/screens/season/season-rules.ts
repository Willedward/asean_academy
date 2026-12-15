/* Rules for the pages around the test (phase 43): "Can my child apply?", the test-day kit, waiting, the result, Plan B.
 * No React. Facts: MOE's Indonesia page (updated 18 Nov 2026) and MOE's selection process questions, read on 4 Dec 2026. */
import { BORN, MOE, type Day } from "../application/application-rules";
import type { Track } from "../signup/signup-store";

export const MAILING_LIST = "https://form.gov.sg/612d8c5fccbd2e00120b2ce8";
export const MOE_TESTS = "https://www.moe.gov.sg/faq?categoryid=640D828E8B9B479A8CFBEE6C24EC495E";
export const MOE_AEIS = "https://www.moe.gov.sg/international-students/aeis";

/* ---------------- can my child apply? ---------------- */

export const GRADES = ["SD 5", "SD 6", "SMP 1", "SMP 2", "SMP 3", "other"] as const;
export type Grade = (typeof GRADES)[number];
const GRADES_FOR: Record<Track, Grade[]> = { sec1: ["SD 6", "SMP 1"], sec3: ["SMP 2", "SMP 3"] };

export interface Answers { born: Day; grade: Grade; indonesian: boolean; sgSchool: boolean }
export type Verdict =
  | { kind: "yes"; track: Track }
  /** The child is too young or in a lower grade than any route: a later year. */
  | { kind: "later" }
  | { kind: "no"; why: ("nation" | "sg" | "old" | "mismatch")[] };

const inRange = (t: Track, d: Day) => d >= BORN[t].from && d <= BORN[t].to;
/** MOE's published basic rules for 2027: nationality, birth date and grade. Not results or English: MOE judges those. */
export function canApply(a: Answers): Verdict {
  const why: ("nation" | "sg" | "old" | "mismatch")[] = [];
  if (!a.indonesian) why.push("nation");
  if (a.sgSchool) why.push("sg");
  if (why.length) return { kind: "no", why };
  for (const t of ["sec1", "sec3"] as const) if (inRange(t, a.born) && GRADES_FOR[t].includes(a.grade)) return { kind: "yes", track: t };
  if (a.born < BORN.sec3.from) return { kind: "no", why: ["old"] };
  if (a.born > BORN.sec1.to || a.grade === "SD 5") return { kind: "later" };
  return { kind: "no", why: ["mismatch"] };
}
/** A real calendar day, or null (30 February). */
export function makeDay(y: number, m: number, d: number): Day | null {
  const x = new Date(Date.UTC(y, m - 1, d));
  return x.getUTCMonth() === m - 1 && x.getUTCDate() === d ? `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}` : null;
}

/* ---------------- the test day ---------------- */

/** MOE's order: all on one day. Minutes only where MOE gives them. */
export const DAY_ORDER: { id: "maths" | "lunch" | "english" | "break" | "gat"; min?: number }[] = [
  { id: "maths", min: 120 }, { id: "lunch" }, { id: "english", min: 80 }, { id: "break", min: 30 }, { id: "gat" },
];
export const PACK = ["email", "id", "pens", "calc", "food", "jacket", "map"] as const;
export type PackId = (typeof PACK)[number];

/* ---------------- after the test ---------------- */

export const OUTCOMES = ["waiting", "no-test", "no-interview", "no-award", "award", "plan-b"] as const;
export type OutcomeView = (typeof OUTCOMES)[number];
export const isOutcome = (x?: string): x is OutcomeView => !!x && (OUTCOMES as readonly string[]).includes(x);

/** What a child can still do, by grade now. MOE's 2028 birth dates aren't out, so "again" is always "if the dates allow". */
export function nextRoutes(track: Track, grade: Grade): ("again1" | "again3" | "aeis" | "home")[] {
  const r: ("again1" | "again3" | "aeis" | "home")[] = [];
  if (track === "sec1" && grade === "SD 6") r.push("again1");
  if (track === "sec1" || grade === "SMP 2") r.push("again3");
  return [...r, "home", "aeis"];
}
export const YEAR = MOE.opens.slice(0, 4);
