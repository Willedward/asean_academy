/* ------------------------------------------------------------------------------------------------
 * Where a button goes while the port is under way (port slice 1, 3 Dec 2026). Pure: no React, no navigation.
 * The shell asks liveRoute(target) before it opens anything. The answer is:
 *   { href }  open this page of the app as it is today (the lesson, checkpoint and English pages are not ported yet)
 *   { say }   stay here and say this line (the screen does not exist in the app yet)
 *   null      the shell handles it itself (the map, zooming into an island, bare words it turns into full targets)
 * Each later slice removes its targets from here as its screens start reading the API.
 * ---------------------------------------------------------------------------------------------- */
import type { LearningHome, LiveIsland } from "./maths-map";

export type LiveAnswer = { href: string } | { say: string } | null;

export const COMING_SOON = "This part is still being built in the new look.";

/** The shell's pages that already read the API. Rail buttons for the others answer through liveRoute. */
export const LIVE_PAGES: ReadonlySet<string> = new Set(["map", "me", "plan", "streak"]); /* me, plan, streak: slice 6 */
/** The Me tabs that read the API (slice 6). Readiness, tutors and badges come with later slices. */
export const LIVE_ME_TABS: ReadonlySet<string> = new Set(["profile", "progress", "settings"]);
/** What this learner has beyond the standard screens, as the server says. `league`: slice 11. `gat`: timed tests, on the
 *  test routes only (slice 10). */
export interface LiveExtras { league?: boolean; gat?: boolean }
/** Whether a Me tab can open for this learner. */
export const liveMeTab = (tab: string, extras: LiveExtras = {}) => LIVE_ME_TABS.has(tab) || (tab === "league" && !!extras.league);

/** Targets the shell works out itself, also in the app: the map, an island, and bare words that become full targets. */
const SHELL_TARGETS = new Set(["map", "island", "lesson", "notes", "checkpoint", "checkpoint-answers", "new-session", "warm-up", "practise", "retry", "progress", "plan", "streak"]);

/** GAT buttons that can open the list of timed tests. Daily puzzles, lessons and drills have no backend. */
const GAT_TEST_TARGETS = new Set(["gat-home", "gat-mock", "rules"]);

const REVIEW_TARGETS = new Set(["review", "review-list", "try-again"]);

/** Pages of the app as it is today, for buttons whose screen is not ported yet. */
const TARGET_HREF: Record<string, string> = {
  readiness: "/diagnostics",
  "final-check": "/diagnostics",
  words: "/english",
  "words-review": "/english",
  board: "/english",
};

/** What the hornbill says for each of the API's lock reasons. */
const LOCK_LINES: Record<string, string> = {
  prerequisite_not_proficient: "Get the lesson before this one to Learned first.",
};

function lessonAnswer(island: LiveIsland | undefined, k: number): LiveAnswer {
  if (!island) return { say: COMING_SOON };
  if (!island.enrolled) return { say: "This level opens when it is added to your course." };
  const lesson = island.lessons[Math.min(k, island.lessons.length - 1)];
  if (!lesson) return { say: "This lesson is still being written." };
  if (!lesson.unlocked) return { say: LOCK_LINES[lesson.unlockReason ?? ""] ?? "Finish the lesson before it first." };
  /* port slice 2: the lesson opens in the new UI. One whose notes are not published yet still opens: it says so and
     its practice works. Practice and retry targets still go to the lesson, which starts the paper. */
  return { href: `/islands/lessons/${encodeURIComponent(lesson.key)}` };
}

function checkpointAnswer(island: LiveIsland | undefined, home: LearningHome | null): LiveAnswer {
  if (!island?.enrolled || !island.courseKey) return { say: COMING_SOON };
  const next = home?.next_action;
  if (next && (next.type === "start_checkpoint" || next.type === "resume_checkpoint") && next.unit_key === island.unitKey) return { href: next.href };
  /* the course page lists each unit's checkpoint and says why one is still locked */
  return { href: `/courses/${island.courseKey}` };
}

/** The answer for one target. `islands` and `home` come from liveMap() and the learning home. */
export function liveRoute(target: string, islands: LiveIsland[], home: LearningHome | null, extras: LiveExtras = {}): LiveAnswer {
  const [what = "", arg, arg2] = target.split(":");
  /* a page, or a Me tab, that does not read the API yet ("page:me:league") */
  if (what === "page") return arg && LIVE_PAGES.has(arg) && (arg !== "me" || !arg2 || liveMeTab(arg2, extras)) ? null : { say: COMING_SOON };
  const byKey = (key: string | undefined) => islands.find((i) => i.key === key);
  if ((what === "lesson" || what === "notes" || what === "practise" || what === "retry") && arg && arg2 !== undefined) return lessonAnswer(byKey(arg), Number(arg2) || 0);
  if ((what === "checkpoint" || what === "checkpoint-answers") && arg) return checkpointAnswer(byKey(arg), home);
  /* reviews that are due: the API's own retry session when it is the next action, else the Learn page that lists them */
  if (REVIEW_TARGETS.has(what)) return home?.next_action?.type === "retry_practice" ? { href: home.next_action.href } : { href: "/learn" };
  if (SHELL_TARGETS.has(what)) return null;
  /* the bare word opens Me > League; "league:promoted" and the like are the preview's demo states */
  if (target === "league" && extras.league) return null;
  if (extras.gat && GAT_TEST_TARGETS.has(what)) return { href: "/islands/gat" };
  if (TARGET_HREF[what]) return { href: TARGET_HREF[what] };
  if (what.startsWith("english")) return { href: "/english" };
  if (what === "sign-out") return { href: "/learn" };
  return { say: COMING_SOON };
}

/** True when the target opens something real (a page or a shell screen), so a link to it is worth showing. */
export function liveSupports(target: string, islands: LiveIsland[], home: LearningHome | null, extras: LiveExtras = {}): boolean {
  const answer = liveRoute(target, islands, home, extras);
  return answer === null || "href" in answer;
}
