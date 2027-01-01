/* ------------------------------------------------------------------------------------------------
 * The student the whole app is about, shared by every screen (QA fixes, 4 Nov 2026).
 * Before this, each screen kept its own copy: the name from sign-up never reached Me, the study plan was lost when you
 * left Plan, Settings and Plan disagreed about the test month, and a new child started with the sample student's
 * numbers. Now:
 *   profile  first name, full name, the hornbill's name, the track (Sec 1 or Sec 3 entry), the selection test month
 *            and the outfit. The first visit writes it; Me, Settings, Plan, the parent's report and the map read it.
 *   plan     the study plan settings (days, mix, made or not), kept when you leave the Plan page.
 *   fresh    a brand new account made in this preview: no sample XP, streak, Try again questions or words.
 *   toast    one short line the app shell shows over the main area (for buttons whose own screen closes).
 * The one "today" and the test-day helpers live in lib/dates.ts (re-exported here).
 * Kept in memory for the preview (like parent-store and signup-store). In the app: // NEW (student profile API).
 * ---------------------------------------------------------------------------------------------- */
import { createContext, useContext, useSyncExternalStore } from "react";

import { newPlayer, samplePlayer } from "./sample-player";

import { STAGE_INFO } from "./art/hornbill-art";
import { DEFAULT_TEST_MONTH } from "./lib/dates";
import { useStoreSelector } from "./lib/store";
import type { Player } from "./types";
import type { Look } from "./lib/look";

export type Track = "sec1" | "sec3";
/** "How ready do you feel?" (welcome questions): never seen the test, tried some questions, doing full papers, not sure. */
export type ReadyFeel = "new" | "tried" | "papers" | "unsure";

/* ---------------- dates ---------------- */

/* one source for dates (audit F-21): lib/dates.ts. Re-exported here because many screens import them from here. */
export { DEFAULT_TEST_MONTH, SAMPLE_TODAY_DATE, TEST_MONTHS, daysToTest, testDayFor, today } from "./lib/dates";

/* ---------------- the student ---------------- */

export interface StudentProfile {
  firstName: string;
  fullName: string;
  hornbillName: string;
  track: Track;
  testMonth: string;
  outfit: Player["equippedOutfit"];
  /** A new account made in this preview (after sign-up and the first visit): fresh numbers. */
  fresh: boolean;
  /** 4 Dec 2026: "How ready do you feel?" from the welcome questions; it picks the first card on Home. NEW: a profile
   *  field in the API, kept with the learning data and never used for marketing. */
  feel?: ReadyFeel;
  /** Phase 35: the look the student picked (lib/look.ts). Undefined = the default for the track (Sec 1 Explorer,
   *  Sec 3 Focus). NEW (W86): a profile field in the API. */
  look?: Look;
  /** Phase 35: in Focus the hornbill's outfits are hidden unless the student turns them on (A115, provisional). */
  focusOutfits?: boolean;
  /** Me > Settings: the 7 pm streak reminder (on unless turned off) and Holiday pause. NEW: profile fields in the API. */
  reminder?: boolean;
  holidayPause?: boolean;
}
export interface SavedPlan {
  days: boolean[]; mix: string; set: boolean;
  /** Lessons a study day, for the parent's report. */
  perDay?: number;
  /** Today's steps from the plan (not done yet), for the map's Today strip. Empty on a rest day. */
  today?: { label: string; sub: string; target: string }[];
  /** The progress `today` was worked out for (planKey); once you move on, the strip works it out itself again. */
  todayFor?: string;
}
export const planKey = (p: { maths: { island: number; lessonsDone: number }; english: { module: number; lesson: number }; gat: { dailyDone: boolean } }) =>
  `${p.maths.island}-${p.maths.lessonsDone}-${p.english.module}-${p.english.lesson}-${p.gat.dailyDone}`;
export interface StudentState { profile: StudentProfile; plan: SavedPlan | null; toast: { text: string; n: number } | null }

/** Dimas, the sample student (Level 7). He is Sec 1 entry, like the sample family at sign-up and his readiness report. */
export const SAMPLE_PROFILE: StudentProfile = { // NEW: sample until the API has it
  firstName: samplePlayer.displayName.split(" ")[0] ?? "Dimas",
  fullName: samplePlayer.displayName,
  hornbillName: "Enggi",
  track: "sec1",
  testMonth: DEFAULT_TEST_MONTH,
  outfit: samplePlayer.equippedOutfit,
  fresh: false,
};

export const trackLabel = (t: Track) => (t === "sec1" ? "Sec 1 entry" : "Sec 3 entry");

/** The rank for a level (Applicant 1 to 4, Test-taker 5 to 9 ...). */
export function rankFor(level: number): Player["rankTitle"] {
  return STAGE_INFO.reduce<string>((r, s) => (level >= s.lv ? s.rank : r), STAGE_INFO[0].rank) as Player["rankTitle"];
}

/**
 * The player every screen shows: the sample student (or a brand new one), with the name, track and outfit from the
 * profile, the level the Demo menu picked, and the XP earned in this session added to both totals.
 */
export function playerFor(p: StudentProfile, o: { level?: number; xpGained?: number; streakDays?: number } = {}): Player {
  const base = p.fresh ? { ...newPlayer, xpTotal: 0, xpThisWeek: 0, xpIntoLevel: 0 } : samplePlayer;
  const level = o.level ?? base.level, gained = o.xpGained ?? 0;
  return {
    ...base,
    displayName: p.fullName,
    initials: p.fullName.split(/\s+/).map((w) => w[0] ?? "").join("").slice(0, 2).toUpperCase(),
    intake: trackLabel(p.track),
    level,
    rankTitle: rankFor(level),
    xpTotal: base.xpTotal + gained,
    xpThisWeek: base.xpThisWeek + gained,
    xpIntoLevel: Math.min(base.xpForLevel, base.xpIntoLevel + gained),
    streakDays: o.streakDays ?? base.streakDays,
    equippedOutfit: p.outfit,
  };
}

/* ---------------- daily quests from what happened today ---------------- */

export interface QuestLike { title: string; got: number; need: number; target: string }
export interface Session { answered: number; firstTry: number; lessons: number; cleared: number }
export const emptySession = (): Session => ({ answered: 0, firstTry: 0, lessons: 0, cleared: 0 });

/** Today's quests: the sample's progress so far plus what this session did. */
export function questsWith<Q extends QuestLike>(base: Q[], s: Session): Q[] {
  return base.map((q) => {
    const add = /answer/i.test(q.title) ? s.answered : /first try/i.test(q.title) ? s.firstTry : /lesson/i.test(q.title) ? s.lessons : /try again|review q/i.test(q.title) ? s.cleared : 0;
    return { ...q, got: Math.min(q.need, q.got + add) };
  });
}
export const questsDone = (qs: QuestLike[]) => qs.filter((q) => q.got >= q.need).length;

/* ---------------- the store ---------------- */

const START: StudentState = { profile: SAMPLE_PROFILE, plan: null, toast: null };
let state: StudentState = START;
const subs = new Set<() => void>();
function set(next: StudentState) { state = next; subs.forEach((f) => f()); }

export const studentStore = {
  get: () => state,
  subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
  /** Back to Dimas (Demo menu: Back to the sample). */
  reset() { set({ ...START, toast: state.toast }); },
  /** The first visit is finished: a new student with fresh numbers. */
  start(p: { firstName: string; hornbillName: string; track: Track; testMonth: string; feel?: ReadyFeel }) {
    const firstName = p.firstName.trim() || SAMPLE_PROFILE.firstName;
    set({ ...state, plan: null, profile: { firstName, fullName: firstName, hornbillName: p.hornbillName.trim() || "Enggi", track: p.track, testMonth: p.testMonth, feel: p.feel, outfit: null, fresh: true } });
  },
  /** Live mode: a real student from the learning API (name and track). Fresh numbers, because XP, streak and the
   *  rest have no endpoint yet. The hornbill's name and test month stay at the defaults until the profile API has them. */
  startLive(p: { firstName: string; fullName: string; track: Track }) {
    set({ ...state, plan: null, profile: { ...SAMPLE_PROFILE, firstName: p.firstName, fullName: p.fullName, track: p.track, outfit: null, fresh: true } });
  },
  setTestMonth(testMonth: string) { set({ ...state, profile: { ...state.profile, testMonth } }); },
  setOutfit(outfit: Player["equippedOutfit"]) { set({ ...state, profile: { ...state.profile, outfit } }); },
  /** Phase 35: Me > Settings > Look and the Demo menu. `undefined` goes back to the track's default. */
  setLook(look: Look | undefined) { set({ ...state, profile: { ...state.profile, look } }); },
  setFocusOutfits(on: boolean) { set({ ...state, profile: { ...state.profile, focusOutfits: on } }); },
  /** Me > Settings: the display name (blank is ignored), the streak reminder and Holiday pause. */
  setName(name: string) {
    const fullName = name.trim().replace(/\s+/g, " ");
    if (fullName) set({ ...state, profile: { ...state.profile, fullName, firstName: fullName.split(" ")[0]! } });
  },
  setSwitch(key: "reminder" | "holidayPause", on: boolean) { set({ ...state, profile: { ...state.profile, [key]: on } }); },
  /** Demo menu only: switch the sample student's track (the look follows unless one was picked). */
  setTrack(track: Track) { set({ ...state, profile: { ...state.profile, track } }); },
  setPlan(plan: SavedPlan | null) { set({ ...state, plan }); },
  /** A short line over the app (e.g. "Sent to your parent"). */
  toast(text: string) { set({ ...state, toast: { text, n: (state.toast?.n ?? 0) + 1 } }); },
  clearToast() { if (state.toast) set({ ...state, toast: null }); },
};

/** The whole student state. Prefer useStudentSelector (or the small hooks below) in screens: a screen that reads the
 *  whole state re-renders on every toast and plan change (audit F-12). */
export function useStudent(): StudentState {
  return useSyncExternalStore(studentStore.subscribe, studentStore.get, studentStore.get);
}
/** One part of the student state; the screen re-renders only when that part changes. The selector must return a
 *  value from the state or a primitive (not a new object or array each call). */
export function useStudentSelector<T>(select: (s: StudentState) => T): T {
  return useStoreSelector(studentStore, select);
}
export const useProfile = () => useStudentSelector((s) => s.profile);
export const useHornbillName = () => useStudentSelector((s) => s.profile.hornbillName);
export const useTestMonth = () => useStudentSelector((s) => s.profile.testMonth);
export const useFirstName = () => useStudentSelector((s) => s.profile.firstName);
/** Days in a row the student on screen has practised: the sample's streak, 0 for a new account (audit F-065: the week
 *  row reads it here, not from the sample data). // NEW: from the streak API */
export const useStreakDays = () => useStudentSelector((s) => (s.profile.fresh ? newPlayer.streakDays : samplePlayer.streakDays));

/** The line under "Start here" on the readiness results (QA T2-02: a Sec 3 entry child is not told "Sec 1 entry").
 *  Where a Sec 3 child starts while Sec 3 lessons come later is still Alvaro's decision; the course starts with Level 1. */
export const startHereLine = (t: Track) => (t === "sec1" ? "Sec 1 entry starts with Level 1, so begin here." : "Your course starts with Level 1, so begin here.");
export function useTrack(): Track { return useStudentSelector((s) => s.profile.track); }

/* ---------------- Try again counts (audit F-04) ---------------- */

/** Today's Try again numbers. One source: the app shell works them out during render from its Try again log (the same
 *  list the Try again page shows) and hands them down with TryAgainCountsContext. Screens read useTryAgainCounts().
 *  // NEW: in the app this comes from the progress API (or a selector over the progress store, audit F-03). */
export interface TryAgainCounts { due: number; scheduled: number; /** "today", "tomorrow", "in 3 days", or null when nothing is waiting. */ next: string | null }

/** The counts from the questions due today and the days until each later one comes back. */
export function tryAgainCounts(due: number, laterDays: number[]): TryAgainCounts {
  return { due, scheduled: due + laterDays.length, next: due ? "today" : nextBack(laterDays) };
}
export const TryAgainCountsContext = createContext<TryAgainCounts | null>(null);
/** Today's Try again counts (null outside the app shell, e.g. in a screen's own test). */
export const useTryAgainCounts = () => useContext(TryAgainCountsContext);

/** When the next Try again question comes back, from the days until each one ("tomorrow", "in 3 days"). */
export function nextBack(days: number[]): string | null {
  const d = Math.min(...days.filter((x) => x > 0));
  return !Number.isFinite(d) ? null : d === 1 ? "tomorrow" : `in ${d} days`;
}

/** "The next question comes back tomorrow." from the shell's Try again counts (QA T2-10: no fixed weekday). */
export function nextBackLine(t: TryAgainCounts | null): string {
  const n = t?.next && t.next !== "today" ? t.next : null;
  return n ? `The next question comes back ${n}.` : "New questions come back here after your next lesson.";
}
