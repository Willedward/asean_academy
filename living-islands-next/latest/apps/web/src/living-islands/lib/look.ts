/* Phase 35 (1 Dec 2026): the two student looks, Explorer and Focus (design/grown-up-look-plan-2026-12.md).
 *
 * One app, two looks made from the same screens. The look is one attribute on the app root (data-look) plus one on
 * each screen saying which layer it belongs to (data-ui="study" or "world"); look.css reads both. Screens that need
 * different words or drawings read useLook() and the copy table below.
 *
 * - Default: Sec 1 entry starts on Explorer, Sec 3 entry on Focus. The student can switch any time in Me > Settings.
 * - The choice is saved on the student's profile (`look`). Undefined means "use the default for my track".
 * - Provisional (A113, A115, A116 not answered yet; Alvaro said go ahead on 1 Dec): outfits stay optional in Explorer
 *   and are hidden by default in Focus; the golden crown is a mastery reward, not a Top 3 reward.
 *
 * NEW (W86): one profile field `look: "explorer" | "focus"` in the API, defaulted from the track.
 */
import { createContext, useContext } from "react";

export type Look = "explorer" | "focus";
export type Track = "sec1" | "sec3";

export const LOOKS: { key: Look; name: string; line: string }[] = [
  { key: "explorer", name: "Explorer", line: "The island world with your hornbill and its outfits. Playful, but calm on study screens." },
  { key: "focus", name: "Focus", line: "A clean sea chart, plain words and small celebrations. Same lessons, same progress." },
];

/* Standardized 1 Dec 2026 (Alvaro): no switch any more. Every non-map screen uses the Focus (Sec 3) version and every
 * map screen uses the Explorer (Sec 1) version; celebrations and sound effects stay as they were in v36.
 * STUDY_LOOK is what screens get from LookContext (the shell provides it); WORLD_LOOK is the data-look on the app
 * root, which look.css and look-world.css read for the maps. The switchable version is git tag lin-phase35-two-looks. */
export const STUDY_LOOK: Look = "focus";
export const WORLD_LOOK: Look = "explorer";

/** Parked (the switchable version): the default per track. */
export const defaultLook = (track: Track): Look => (track === "sec3" ? "focus" : "explorer");
export const lookFor = (p: { track: Track; look?: Look }): Look => p.look ?? defaultLook(p.track);

/** The look the screens are drawn in. The preview shell provides it from the student's profile. */
export const LookContext = createContext<Look>(STUDY_LOOK);
export const useLook = () => useContext(LookContext);
export const useFocusLook = () => useContext(LookContext) === "focus";

/* ---------- words that change with the look (plan section 4.6) ---------- */

export interface LookCopy {
  practiseTitle: string;
  practiseSub: string;
  /** "5 questions are back today" */
  dueLine: (n: number) => string;
  startReview: (min: number) => string;
  hornbillGrew: (level: number) => string;
  onARoll: (days: number) => string;
  streakUnit: string;
}

const EXPLORER: LookCopy = {
  practiseTitle: "Keep your islands fresh",
  practiseSub: "Questions you got wrong come back after a few days, so they stick.",
  dueLine: (n) => (n === 1 ? "1 question is back today" : `${n} questions are back today`),
  startReview: (min) => `Start review · about ${min} min`,
  hornbillGrew: () => "Your hornbill grew!",
  onARoll: () => "On a roll",
  streakUnit: "day streak",
};

const FOCUS: LookCopy = {
  practiseTitle: "Review",
  practiseSub: "Missed questions come back after 1, 3, 7, 16 and 35 days.",
  dueLine: (n) => (n === 1 ? "1 question due today" : `${n} questions due today`),
  startReview: (min) => `Start review (${min} min)`,
  hornbillGrew: (level) => `Level ${level} reached`,
  onARoll: (days) => `${days} study days in a row`,
  streakUnit: "study days in a row",
};

export const lookCopy = (look: Look): LookCopy => (look === "focus" ? FOCUS : EXPLORER);
export const useLookCopy = () => lookCopy(useLook());
