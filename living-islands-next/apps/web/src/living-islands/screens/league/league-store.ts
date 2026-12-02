/* ------------------------------------------------------------------------------------------------
 * Phase 22: the League's state for the preview (in memory, like student-store and signup-store).
 * In the app: // NEW (league API: the week's group, points, cheers, the student's nickname and avatar).
 *   nickname, avatar   from the safe lists (league-rules.ts), chosen in Settings or on the League screen
 *   showMe             the student's own "Show me in the league" (null: not chosen, on once the league is on)
 *   week               "sample": Dimas's Reef week; "new": the week after the end-of-week card (or a new student)
 *   earnedWeek/Today   league points this session (after the daily cap), added to the sample's
 *   sent, received     cheers (preset only)
 *   ended              the end-of-week card showing (Demo menu)
 * Who may take part comes from the parent's switch in familyStore and the child's age (useLeagueAccess).
 * ---------------------------------------------------------------------------------------------- */
import { useSyncExternalStore } from "react";

import { familyStore, useFamily, type FamilyState } from "../signup/signup-store";
import { ageFrom } from "../signup/signup-rules";
import { today } from "../../lib/dates";
import {
  addCapped, canCheer, leagueAccess, nextDivision, nicknameChoices, pointsFor, showsMe, weekStart,
  type AvatarId, type LeagueAccess, type SentCheer, type WeekResult,
} from "./league-rules";
import { SAMPLE_AVATAR, SAMPLE_DIVISION, SAMPLE_NICKNAME, SAMPLE_RECEIVED, SAMPLE_YOU } from "./league-data";
import { useStoreSelector, guardWrite, registerStudentStore } from "../../lib/store";

export interface LeagueState {
  nickname: string;
  avatar: AvatarId;
  showMe: boolean | null;
  week: "sample" | "new";
  division: number;
  earnedWeek: number;
  earnedToday: number;
  sent: SentCheer[];
  received: typeof SAMPLE_RECEIVED;
  ended: WeekResult | null;
  /** bumps when the cap is reached, so the shell shows its line once */
  capHit: number;
}

const START: LeagueState = {
  nickname: SAMPLE_NICKNAME, avatar: SAMPLE_AVATAR, showMe: null, week: "sample", division: SAMPLE_DIVISION,
  earnedWeek: 0, earnedToday: 0, sent: [], received: SAMPLE_RECEIVED, ended: null, capHit: 0,
};
let state: LeagueState = START;
const subs = new Set<() => void>();
function set(next: LeagueState) { guardWrite("leagueStore"); state = next; subs.forEach((f) => f()); }

/** The league's "today": the app's today (lib/dates), or the Monday after it once a new week has started. */
export const leagueToday = (s: LeagueState): Date => {
  if (s.week === "sample") return today();
  const m = weekStart(today());
  return new Date(m.getFullYear(), m.getMonth(), m.getDate() + 7);
};
export const dayKey = (d: Date) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
/** Your points this week and today (the sample's, plus this session's). */
export const youWeek = (s: LeagueState) => (s.week === "sample" ? SAMPLE_YOU.week : 0) + s.earnedWeek;
export const youToday = (s: LeagueState) => (s.week === "sample" ? SAMPLE_YOU.today : 0) + s.earnedToday;

/** Who may take part, from the family (the parent's switch, the child's age). No family yet: the sample's. */
export function accessFor(f: FamilyState): LeagueAccess {
  const c = f.child;
  const age = c ? ageFrom(c.month, c.year, today()) : 12;
  return leagueAccess(f.parent ? f.league : true, age);
}

export const leagueStore = {
  get: () => state,
  subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
  /** Back to the sample week (Demo: League: this week, Back to the sample). */
  reset() { set({ ...START }); },
  /** A brand new student: Harbour, a new week, a fresh nickname. */
  startFresh() { set({ ...START, week: "new", division: 0, nickname: nicknameChoices(7)[0]!, avatar: "turtle", received: [] }); },
  setShowMe(on: boolean) { set({ ...state, showMe: on }); },
  setName(nickname: string, avatar: AvatarId) { set({ ...state, nickname, avatar }); },
  /** Demo: show the end-of-week card. */
  endWeek(r: WeekResult) { set({ ...START, nickname: state.nickname, avatar: state.avatar, showMe: state.showMe, ended: r }); },
  /** "Start the new week" on the card: the division moves, points start at 0. */
  startNewWeek() {
    if (!state.ended) return;
    set({ ...state, week: "new", division: nextDivision(state.division, state.ended), ended: null, earnedWeek: 0, earnedToday: 0, sent: [], received: [] });
  },
  /**
   * The one way league points are earned (the shell's useLeagueEarn): right answers and skill steps up, up to the
   * daily cap, only while the student is in the league. Returns the points added.
   */
  earn(e: { correct?: number; levelsUp?: number }): number {
    const access = accessFor(familyStore.get());
    if (!showsMe(access, state.showMe) || state.ended) return 0;
    const raw = pointsFor(e);
    if (!raw) return 0;
    const r = addCapped(youToday(state), raw);
    if (!r.added && !r.justHitCap) return 0;
    set({ ...state, earnedToday: state.earnedToday + r.added, earnedWeek: state.earnedWeek + r.added, capHit: state.capHit + (r.justHitCap ? 1 : 0) });
    return r.added;
  },
  /** Send a preset cheer. Returns why not, or "ok". */
  cheer(to: string, cheer: string, me = "you"): ReturnType<typeof canCheer> {
    const day = dayKey(leagueToday(state));
    const ok = canCheer(state.sent, to, day, me);
    if (ok === "ok") set({ ...state, sent: [...state.sent, { to, cheer, day }] });
    return ok;
  },
};

export function useLeague(): LeagueState {
  return useSyncExternalStore(leagueStore.subscribe, leagueStore.get, leagueStore.get);
}
/** One part of the state; re-renders only when it changes (audit F-12, lib/store.ts). */
export function useLeagueSelector<T>(select: (s: LeagueState) => T): T {
  return useStoreSelector(leagueStore, select);
}
export function useLeagueAccess(): LeagueAccess {
  return accessFor(useFamily());
}

/* Cleared when the signed-in student changes (audit F-024, lib/store.ts). */
registerStudentStore("league", () => set({ ...START }));
