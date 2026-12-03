/* What the live league screen draws (port slice 11, 3 Dec 2026). No API types here, so the preview tooling can build
 * the screens that use it; api/league.ts (app-only) fills it. One weekly table: no divisions, zones, cheers or
 * per-answer points, because the backend has none. */

export interface LeagueRow { id: string; alias: string; xp: number; rank: number; you: boolean }

export interface LeagueView {
  title: string;
  /** False when staff excluded the account: it can leave, not join. */
  eligible: boolean;
  optedIn: boolean;
  /** The generated name others see, only while taking part. */
  alias: string | null;
  /** Private: shown to the learner whether or not they take part. */
  weekXp: number;
  dayXp: number;
  dayCap: number;
  /** This week's table, only while taking part. */
  table: { weekStart: string; timezone: string; rows: LeagueRow[] } | null;
}

export interface LiveLeague {
  /** Read the saved state (and the table while taking part). */
  load: () => Promise<LeagueView>;
  /** Save the learner's choice, then read the state back. */
  setOptIn: (on: boolean) => Promise<LeagueView>;
}
