"use client";
/* ------------------------------------------------------------------------------------------------
 * The learner's own data for the shell's pages (port slice 6, 3 Dec 2026). The app passes it on LiveApp.data and
 * the shell provides it here; pages read useLiveData() and fall back to their sample functions in the preview.
 * ---------------------------------------------------------------------------------------------- */
import { createContext, useContext } from "react";

import type { LiveLeague } from "../screens/league/league-view";
import type { MathsData } from "../screens/pages/me/data";

export interface LivePreferencesChange { hornbillName?: string; testMonth?: string }

/** The study plan kept on the account: days Monday first, and the subject mix. */
export interface LiveStudyPlan { days: boolean[]; mix: "balanced" | "maths" | "english" }

export interface LiveData {
  /** The server's calendar day, YYYY-MM-DD. */
  today: string;
  /** The Mixed problems islands the server has for this learner. `state` is the checkpoint's; `unlocked` and
   *  `lessonState` are the worked-example lesson's. */
  mixedIslands?: { year: number; state: string; lessonKey: string; unlocked: boolean; lessonState: string }[];
  /** The Me page's maths numbers (api/progress.ts mathsDataFromApi). */
  maths: MathsData;
  /** The learner's email (the Google account they sign in with). */
  email: string;
  /** Days the learner practised (YYYY-MM-DD, in the pilot timezone), for the week row and the calendar. */
  practiceDays: ReadonlySet<string>;
  /** Days in a row, from the practice days. */
  streakDays: number;
  /** Review questions due today (the study plan puts them first). */
  reviewDue: number;
  /** The learner's islands for the study plan: done ones, the one they are on, then the rest as the course opens them. */
  islandOrder: number[];
  /** Save the hornbill's name or the test month on the server, then update the screens. */
  savePreferences: (change: LivePreferencesChange) => Promise<void>;
  /** The league, only when the server says this learner has one (port slice 11: test learners only). */
  league?: LiveLeague;
  /** Which GAT this learner has: timed sets and practice ("live"), the synthetic tests ("preview"), or none yet. */
  gat?: "live" | "preview" | null;
}

export const LiveDataContext = createContext<LiveData | null>(null);
/** The learner's data in the app, or null in the preview (pages use their samples). */
export const useLiveData = () => useContext(LiveDataContext);
