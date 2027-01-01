/* ------------------------------------------------------------------------------------------------
 * Tutoring (phase 21, approved by Alvaro on 2 Nov 2026: A104, A106, A107, "tutor tools only work inside the app").
 * Pure rules, no React: packs and their end dates, sessions left, booking checks, when the private rating prompt
 * shows, the meeting links NextScholar makes, homework items and a student's weak topics for the tutor.
 *
 *   Packs        Try 1 (use within 2 weeks), 4 (1 month), 8 (2 months), 12 "to test day" (3 months), and an
 *                Interview pack of 2 or 3 mock interviews. Prices are not set yet. Each pack includes app access
 *                for the pack's period. Sessions belong to the family: any tutor on our list, switch any time.
 *   Ratings      private (only NextScholar sees scores) and optional: after the first session with each new tutor,
 *                then about every 4th session (4 sessions after the last prompt). One prompt per session.
 *   Safety       sessions run on Zoom or Google Meet with links NextScholar creates; messages go in one WhatsApp
 *                group per family (parent + tutor + a NextScholar number). No private tutor-to-child chats.
 * // NEW: the backend has none of this yet (packs, bookings, ratings, homework and tutor reports).
 * ---------------------------------------------------------------------------------------------- */
import { ISLANDS } from "../../course";
import { finishedLessons, type MathsSpot } from "../review/retry-rules";
import { LEVELS, masteryAt, slipShort, type MasteryLog } from "../review/mastery";

/* ---------------- packs ---------------- */

export type PackId = "try1" | "pack4" | "pack8" | "pack12" | "interview2" | "interview3";

export interface Pack {
  id: PackId;
  /** Live tutoring sessions (or mock interviews) in the pack. */
  sessions: number;
  /** How long the pack lasts: days or months from the day it is bought. */
  period: { days: number } | { months: number };
  kind: "lessons" | "interview";
}

export const PACKS: Pack[] = [
  { id: "try1", sessions: 1, period: { days: 14 }, kind: "lessons" },
  { id: "pack4", sessions: 4, period: { months: 1 }, kind: "lessons" },
  { id: "pack8", sessions: 8, period: { months: 2 }, kind: "lessons" },
  { id: "pack12", sessions: 12, period: { months: 3 }, kind: "lessons" },
  /* the interview pack's period is our assumption (1 month), to confirm with Alvaro */
  { id: "interview2", sessions: 2, period: { months: 1 }, kind: "interview" },
  { id: "interview3", sessions: 3, period: { months: 1 }, kind: "interview" },
];

export const packById = (id: PackId): Pack => PACKS.find((p) => p.id === id)!;

/** Prices are not set yet (2 Nov 2026), so every pack shows this instead of a number. */
export const PRICE_TBC = { en: "Price to be set", id: "Harga belum ditentukan" } as const;

/* ---------------- dates (ISO "YYYY-MM-DD", whole days, UTC) ---------------- */

const toDate = (iso: string) => new Date(`${iso}T00:00:00Z`);
const toIso = (d: Date) => d.toISOString().slice(0, 10);
export const dayOf = (iso: string) => Math.floor(toDate(iso.slice(0, 10)).getTime() / 86400000);

export function addDays(iso: string, n: number): string {
  const d = toDate(iso); d.setUTCDate(d.getUTCDate() + n); return toIso(d);
}

/** Adds whole months; a day that doesn't exist in the new month goes to its last day (31 Jan + 1 month = 28 Feb). */
export function addMonths(iso: string, n: number): string {
  const d = toDate(iso), day = d.getUTCDate();
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1));
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  t.setUTCDate(Math.min(day, last));
  return toIso(t);
}

/** The last day the pack (and the app access it includes) can be used: bought on 3 Nov, 1 month: 3 Dec. */
export function packEnds(pack: Pack, bought: string): string {
  return "days" in pack.period ? addDays(bought, pack.period.days) : addMonths(bought, pack.period.months);
}

/** Days from today to the pack's last day (0 on the last day, negative once it has ended). */
export const daysLeft = (ends: string, today: string) => dayOf(ends) - dayOf(today);

/* ---------------- sessions ---------------- */

export type SessionState = "booked" | "done" | "cancelled";
export interface TutorSession {
  id: string;
  tutorId: string;
  /** "2026-11-07T10:00" (Jakarta time, WIB). */
  at: string;
  state: SessionState;
  kind?: "lesson" | "interview";
  /** The pack it was booked from (that pack's bought date). Untagged sessions count by date. */
  pack?: string;
}

/** The family's pack: which one and when it was bought. */
export interface FamilyPack { packId: PackId; bought: string }

export interface PackStatus {
  pack: Pack;
  ends: string;
  /** Sessions booked or done since the pack was bought (a booked session counts straight away). */
  used: number;
  /** Sessions still to book (0 once the pack has ended). */
  left: number;
  daysLeft: number;
  ended: boolean;
}

export function packStatus(fp: FamilyPack, sessions: TutorSession[], today: string): PackStatus {
  const pack = packById(fp.packId), ends = packEnds(pack, fp.bought);
  const used = sessions.filter((s) => s.state !== "cancelled" && (s.pack !== undefined ? s.pack === fp.bought : s.at.slice(0, 10) >= fp.bought)).length;
  const dl = daysLeft(ends, today), ended = dl < 0;
  return { pack, ends, used, left: ended ? 0 : Math.max(0, pack.sessions - used), daysLeft: dl, ended };
}

export type BookCheck = { ok: true } | { ok: false; why: "none-left" | "ended" | "past" | "after-end" | "taken" };

/** Can the family book this time? Sessions left, inside the pack's period, not in the past, not already taken. */
export function canBook(st: PackStatus, slot: string, now: string, taken: string[] = []): BookCheck {
  if (st.ended) return { ok: false, why: "ended" };
  if (st.left <= 0) return { ok: false, why: "none-left" };
  if (slot <= now) return { ok: false, why: "past" };
  if (dayOf(slot) > dayOf(st.ends)) return { ok: false, why: "after-end" };
  if (taken.includes(slot)) return { ok: false, why: "taken" };
  return { ok: true };
}

/** Upcoming sessions, soonest first. */
export const upcoming = (sessions: TutorSession[], now: string) =>
  sessions.filter((s) => s.state === "booked" && s.at > now).sort((a, b) => a.at.localeCompare(b.at));

/* ---------------- the private rating prompt (A107) ---------------- */

/** Prompts again once this many sessions have passed since the last prompt. */
export const RATE_EVERY = 4;

/** The done sessions that get the short, skippable rating prompt: the first session with each new tutor, then
 *  every 4th session after the last prompt (counted across tutors, in time order). */
export function ratingSessions(sessions: TutorSession[]): Set<string> {
  const done = sessions.filter((s) => s.state === "done").sort((a, b) => a.at.localeCompare(b.at));
  const met = new Set<string>(), out = new Set<string>();
  let since = 0;
  for (const s of done) {
    since++;
    if (!met.has(s.tutorId) || since >= RATE_EVERY) { out.add(s.id); since = 0; }
    met.add(s.tutorId);
  }
  return out;
}

/** The session to ask about now: the latest done session that gets a prompt and wasn't answered or skipped. */
export function ratingDue(sessions: TutorSession[], answeredOrSkipped: ReadonlySet<string>): TutorSession | null {
  const due = ratingSessions(sessions);
  const done = sessions.filter((s) => s.state === "done" && due.has(s.id) && !answeredOrSkipped.has(s.id)).sort((a, b) => b.at.localeCompare(a.at));
  return done[0] ?? null;
}

export interface RatingAnswer {
  sessionId: string;
  /** 1 to 5, or undefined when left out (every question is optional). */
  helpful?: 1 | 2 | 3 | 4 | 5;
  bookAgain?: boolean;
  uncomfortable?: boolean;
  /** What happened, when "anything uncomfortable" is yes. */
  note?: string;
}

/** An answer that says something felt uncomfortable is a safety report: it reaches NextScholar the same day. */
export const isSafetyFlag = (r: RatingAnswer) => r.uncomfortable === true;

/* ---------------- problem reports ---------------- */

export type ProblemKind = "safety" | "session" | "other";
/** Safety reports (private contact, anything uncomfortable) are read the same day; the rest within 2 working days. */
export const replyWithin = (k: ProblemKind) => (k === "safety" ? "same-day" : "2-working-days");

/* ---------------- meeting links (NextScholar makes them, never the tutor) ---------------- */

export type Provider = "meet" | "zoom";

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** A sample link for the session, the same every time for the same session. In the app the server makes a real
 *  meeting on NextScholar's own Zoom or Google account. // NEW */
export function meetingLink(sessionId: string, provider: Provider): string {
  let h = hash(sessionId);
  if (provider === "zoom") return `zoom.us/j/${String(8_000_000_000 + (h % 1_000_000_000))}`;
  const abc = "abcdefghijkmnopqrstuvwxyz";
  let s = "";
  for (let i = 0; i < 10; i++) { s += abc[h % abc.length]; h = Math.floor(h / abc.length) || hash(s + i); }
  return `meet.google.com/${s.slice(0, 3)}-${s.slice(3, 7)}-${s.slice(7, 10)}`;
}

/** The family's one WhatsApp group: the parent, the tutor and a NextScholar number (never the child alone). */
export function groupName(child: string, tutor: string): string {
  return `NextScholar · ${child} · ${tutor}`;
}

/* ---------------- homework the tutor sets (inside the app only) ---------------- */

export type HomeworkKind = "lesson" | "paper" | "try-again";
export interface HomeworkPick { kind: HomeworkKind; island?: number; lesson?: number }
export interface HomeworkItem extends HomeworkPick {
  id: string;
  studentId: string;
  tutorId: string;
  /** "Lesson: Percentages greater than 100%". */
  title: string;
  /** What the app opens (a route target: "lesson:n3:2", "practise:n3:2", "review"). */
  target: string;
  note?: string;
  set: string;
  done?: boolean;
}

/** The title and the screen a homework pick opens. */
export function homeworkTarget(p: HomeworkPick): { title: string; sub: string; target: string } {
  if (p.kind === "try-again") return { title: "Review set", sub: "Today's review questions", target: "review" };
  const isl = ISLANDS[p.island ?? 0]!, k = p.lesson ?? 0, name = isl.lessons[k] ?? "";
  const sub = `Island ${isl.n} · ${isl.title}`;
  return p.kind === "lesson"
    ? { title: `Lesson: ${name}`, sub, target: `lesson:${isl.key}:${k}` }
    : { title: `Practice paper: ${name}`, sub, target: `practise:${isl.key}:${k}` };
}

export function makeHomework(p: HomeworkPick, o: { id: string; studentId: string; tutorId: string; set: string; note?: string }): HomeworkItem {
  const t = homeworkTarget(p);
  return { ...p, ...o, title: t.title, target: t.target, note: o.note?.trim() || undefined };
}

/** What the tutor can pick: lessons up to where the student is (the current island's next lesson included),
 *  practice papers only for lessons already done, and the Try again set. */
export function homeworkChoices(spot: MathsSpot, lessonCounts: number[]): HomeworkPick[] {
  const done = finishedLessons(spot, lessonCounts);
  const out: HomeworkPick[] = [];
  for (const [i, k] of done) out.push({ kind: "lesson", island: i, lesson: k });
  const isl = ISLANDS[spot.island];
  if (isl && spot.lessonsDone < isl.lessons.length) out.push({ kind: "lesson", island: spot.island, lesson: spot.lessonsDone });
  for (const [i, k] of done) out.push({ kind: "paper", island: i, lesson: k });
  out.push({ kind: "try-again" });
  return out;
}

/* ---------------- weak topics for the tutor (from the 5-level mastery) ---------------- */

export interface WeakTopic { i: number; k: number; title: string; island: string; level: string; slip: string | null; n: number }

/** The student's weakest finished lessons: lowest level first, slipped ones before others at the same level.
 *  Mastered lessons are never weak. */
export function weakTopics(spot: MathsSpot, lessonCounts: number[], log?: MasteryLog, max = 5): WeakTopic[] {
  return finishedLessons(spot, lessonCounts)
    .map(([i, k]) => {
      const m = masteryAt(spot, i, k, log), isl = ISLANDS[i]!;
      return { i, k, title: isl.lessons[k] ?? "", island: `Island ${isl.n} · ${isl.code}`, level: LEVELS[m.level], slip: slipShort(m), n: m.level * 2 - (m.slipFrom !== undefined ? 1 : 0) };
    })
    .filter((x) => x.level !== "Mastered")
    .sort((a, b) => a.n - b.n || a.i - b.i || a.k - b.k)
    .slice(0, max);
}

/* ---------------- the tutor's parent report ---------------- */

export interface ParentReport {
  id: string;
  sessionId: string;
  tutorId: string;
  studentId: string;
  at: string;
  did: string;
  wentWell: string;
  practise: string;
  next: string;
}

/** Every field of the report is needed before it can be sent (short is fine). */
export const reportReady = (r: Pick<ParentReport, "did" | "wentWell" | "practise" | "next">) =>
  [r.did, r.wentWell, r.practise, r.next].every((x) => x.trim().length >= 3);

/* ---------------- the mentor list ---------------- */

/** Mentors who teach a subject ("all": everyone), in the list's own order. */
export function mentorsFor<T extends { subjects: readonly string[] }>(list: readonly T[], subject: string): T[] {
  return list.filter((m) => subject === "all" || m.subjects.includes(subject));
}
