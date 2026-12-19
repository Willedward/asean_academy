/* ------------------------------------------------------------------------------------------------
 * The application helper's facts and rules (4 Dec 2026). No React here.
 *   MOE          the 2027 dates for Indonesia, the links, and the day we last checked them. The one place to edit them.
 *   READY        what to have beside you, and the papers MOE only asks for if the child is shortlisted
 *   PARTS        the ten parts of MOE's online form (from the 2026 applicant guide; MOE may change them for 2027)
 *   AFTER        what happens after Submit
 *   nextStep()   the one thing to do now; reminders() what we send and when
 * Sources, read on 4 Dec 2026: MOE's Indonesia page (updated 18 Nov 2026), MOE's "ASEAN Scholarship - Application
 * Procedures" questions, and the ASEAN Scholarships Applicant Guide 2026. Dates are MOE's "tentative" ones.
 * Rules kept: we never fill in or send MOE's form, and we store ticks only, never ID numbers or papers.
 * ---------------------------------------------------------------------------------------------- */
import type { Track } from "../signup/signup-store";

/** A calendar day, "2027-01-04". Days compare as text. */
export type Day = string;

export const MOE = {
  checked: "2026-12-04",
  page: "https://www.moe.gov.sg/financial-matters/awards-scholarships/asean-scholarship/indonesia",
  portal: "https://tgs.moe.gov.sg",
  email: "MOE_ASEAN_Scholarships@moe.gov.sg",
  opens: "2027-01-04",
  closes: "2027-02-22",
  /** Shortlisted families hear at least a week before the tests. */
  inviteBy: "2027-03-27",
  test1: "2027-04-03",
  test2: "2027-04-04",
  interview: "2027-05",
  result: "2027-06",
  arrive: "2027-11",
} as const;

/** The cities MOE names for the tests ("possible", if enough children there are shortlisted). */
export const TEST_CITIES = ["Bandung", "Batam", "Jakarta", "Makassar", "Medan", "Palembang", "Surabaya", "Yogyakarta"] as const;

/* ---------------- days ---------------- */

export const isoDay = (d: Date): Day => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const utc = (d: Day) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
/** Whole days from a to b (0 on the same day). */
export const daysBetween = (a: Day, b: Day) => Math.round((utc(b) - utc(a)) / 86400000);

const MON = {
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  id: ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"],
};
const WEEK = { en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], id: ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"] };
/** "4 January"; with `week` "Monday 4 January" (Indonesian: "Senin, 4 Januari"). A month alone ("2027-05") gives "May 2027". */
export function dayText(d: Day, lang: "en" | "id", week = false): string {
  const m = MON[lang][+d.slice(5, 7) - 1]!;
  if (d.length === 7) return `${m} ${d.slice(0, 4)}`;
  const t = `${+d.slice(8, 10)} ${m}`;
  if (!week) return t;
  const n = WEEK[lang][new Date(utc(d)).getUTCDay()]!;
  return lang === "id" ? `${n}, ${t}` : `${n} ${t}`;
}

/* ---------------- what the family keeps ---------------- */

export type ReadyId = "id" | "school" | "results" | "parent" | "email" | "best5" | "cities" | "birth" | "passport" | "slips";
/** `form`: facts the form asks for. `paper`: only asked for if the child is shortlisted. `child`: a job the child can do. */
export const READY: { id: ReadyId; group: "form" | "paper"; child?: boolean }[] = [
  { id: "email", group: "form" }, { id: "id", group: "form" }, { id: "school", group: "form" }, { id: "results", group: "form", child: true },
  { id: "parent", group: "form" }, { id: "best5", group: "form", child: true }, { id: "cities", group: "form" },
  { id: "birth", group: "paper" }, { id: "passport", group: "paper" }, { id: "slips", group: "paper", child: true },
];

export type PartId = "person" | "school" | "results" | "family" | "awards" | "ccas" | "centre" | "health" | "survey" | "declare";
/** MOE's own name for each part, as the portal shows it. */
export const PARTS: { id: PartId; moe: string }[] = [
  { id: "person", moe: "Personal particulars" }, { id: "school", moe: "Educational background" }, { id: "results", moe: "Examination results" },
  { id: "family", moe: "Family contacts" }, { id: "awards", moe: "Achievements and awards" }, { id: "ccas", moe: "Co-curricular activities" },
  { id: "centre", moe: "Selection test centre" }, { id: "health", moe: "Antecedent of applicant" }, { id: "survey", moe: "Survey" }, { id: "declare", moe: "Declaration" },
];

export type AfterId = "ack" | "invite" | "tests" | "papers" | "interview" | "result";
export const AFTER: AfterId[] = ["ack", "invite", "tests", "papers", "interview", "result"];

export interface Best { id: string; kind: "award" | "cca"; title: string; year: number; did: string }
export const BEST_MAX = 5;
export interface Channels { whatsapp: boolean; email: boolean }
export interface ApplicationState {
  ready: ReadyId[]; parts: PartId[]; after: AfterId[];
  /** The day the parent told us MOE's form was submitted. */
  submitted: Day | null;
  best: Best[];
  remind: Channels;
}

/* ---------------- where the family is ---------------- */

export type Phase = "before" | "open" | "missed" | "sent";
export function phaseOf(s: Pick<ApplicationState, "submitted">, today: Day): Phase {
  if (s.submitted) return "sent";
  return today < MOE.opens ? "before" : today <= MOE.closes ? "open" : "missed";
}

export type Step =
  | { kind: "ready"; id: ReadyId; left: number }
  | { kind: "wait" }
  | { kind: "part"; id: PartId; left: number }
  | { kind: "submit" }
  | { kind: "missed" }
  | { kind: "after"; id: AfterId }
  | { kind: "end" };
/** The one thing to do now. The papers never hold up the form: MOE asks for them later. */
export function nextStep(s: ApplicationState, today: Day): Step {
  const p = phaseOf(s, today);
  if (p === "missed") return { kind: "missed" };
  if (p === "sent") { const id = AFTER.find((x) => !s.after.includes(x)); return id ? { kind: "after", id } : { kind: "end" }; }
  if (p === "open") {
    const left = PARTS.filter((x) => !s.parts.includes(x.id));
    return left[0] ? { kind: "part", id: left[0].id, left: left.length } : { kind: "submit" };
  }
  const left = READY.filter((x) => x.group === "form" && !s.ready.includes(x.id));
  return left[0] ? { kind: "ready", id: left[0].id, left: left.length } : { kind: "wait" };
}

/** Where each date on the line stands. */
export const DATE_LINE = [
  { id: "opens", from: MOE.opens, to: MOE.opens }, { id: "closes", from: MOE.closes, to: MOE.closes }, { id: "tests", from: MOE.test1, to: MOE.test2 },
  { id: "interview", from: MOE.interview, to: MOE.interview }, { id: "result", from: MOE.result, to: MOE.result },
] as const;
export type DateId = (typeof DATE_LINE)[number]["id"];
export function dateState(id: DateId, today: Day): "past" | "next" | "later" {
  const over = (to: Day) => (to.length === 7 ? today.slice(0, 7) > to : today > to);
  const i = DATE_LINE.findIndex((x) => x.id === id), first = DATE_LINE.findIndex((x) => !over(x.to));
  return first < 0 || i < first ? "past" : i === first ? "next" : "later";
}

/* ---------------- reminders ---------------- */

export type ReminderId = "soon" | "opens" | "started" | "twoweeks" | "week" | "twodays" | "lastday" | "invite" | "eve" | "interview" | "result";
const BEFORE_SUBMIT: { id: ReminderId; on: Day }[] = [
  { id: "soon", on: "2026-12-21" }, { id: "opens", on: MOE.opens }, { id: "started", on: "2027-01-18" }, { id: "twoweeks", on: "2027-02-08" },
  { id: "week", on: "2027-02-15" }, { id: "twodays", on: "2027-02-20" }, { id: "lastday", on: MOE.closes },
];
const AFTER_SUBMIT: { id: ReminderId; on: Day }[] = [
  { id: "invite", on: MOE.inviteBy }, { id: "eve", on: "2027-04-02" }, { id: "interview", on: "2027-05-03" }, { id: "result", on: "2027-06-01" },
];
/** The messages still to come. Deadline messages stop once the parent says the form was submitted; a family that missed
 *  the deadline gets none. */
export function reminders(s: Pick<ApplicationState, "submitted">, today: Day): { id: ReminderId; on: Day }[] {
  const p = phaseOf(s, today);
  if (p === "missed") return [];
  return (p === "sent" ? AFTER_SUBMIT : [...BEFORE_SUBMIT, ...AFTER_SUBMIT]).filter((x) => x.on > today);
}

/* ---------------- the child's best 5 ---------------- */

/** Newest first, the order MOE asks for. */
export const newestFirst = (b: Best[]): Best[] => b.map((x, i) => [x, i] as const).sort((a, z) => z[0].year - a[0].year || a[1] - z[1]).map((x) => x[0]);
/** As plain text, to paste into MOE's form. */
export const bestText = (b: Best[]): string => newestFirst(b).map((x) => `${x.title} (${x.year})${x.did ? `. ${x.did}` : ""}`).join("\n");

/* ---------------- is the child the right age ---------------- */

/** MOE's birth dates for the 2027 exercise, both ends included. */
export const BORN: Record<Track, { from: Day; to: Day }> = { sec1: { from: "2013-01-02", to: "2016-01-01" }, sec3: { from: "2011-01-02", to: "2014-01-01" } };
/** We only know the month of birth, so a January birthday at either end needs the exact day: "check". */
export function ageFits(track: Track, month: number, year: number): "yes" | "no" | "check" {
  const r = BORN[track], mm = `${year}-${String(month).padStart(2, "0")}`;
  const first = `${mm}-01`, last = `${mm}-31`;
  if (last < r.from || first > r.to) return "no";
  return first >= r.from && last <= r.to ? "yes" : "check";
}
