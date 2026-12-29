/* ------------------------------------------------------------------------------------------------
 * Where a button goes while the port is under way (port slice 1, 3 Dec 2026). Pure: no React, no navigation.
 * The shell asks liveRoute(target) before it opens anything. The answer is:
 *   { href }  open this page of the app as it is today (the lesson, checkpoint and English pages are not ported yet)
 *   { say }   stay here and say this line (the screen does not exist in the app yet)
 *   null      the shell handles it itself (the map, zooming into an island, bare words it turns into full targets)
 * Each later slice removes its targets from here as its screens start reading the API.
 * ---------------------------------------------------------------------------------------------- */
import { englishAnswer, type LiveEnglishModule } from "./english";
import type { LearningHome, LiveIsland } from "./maths-map";

export type LiveAnswer = { href: string } | { say: string } | null;

export const COMING_SOON = "This part is still being built in the new look.";

/** The shell's pages that already read the API. Rail buttons for the others answer through liveRoute. */
export const LIVE_PAGES: ReadonlySet<string> = new Set(["map", "try-again", "me", "plan", "practise", "streak"]);
/** The Me tabs that read the API (slice 6). Readiness, tutors and badges come with later slices. */
export const LIVE_ME_TABS: ReadonlySet<string> = new Set(["profile", "progress", "readiness", "settings"]);
/** What this learner has beyond the standard screens, as the server says. `league`: slice 11. `gat`: "live" has
 *  timed sets and practice by type, "preview" has the synthetic timed tests only (slice 10). */
export interface LiveExtras { league?: boolean; gat?: "live" | "preview" | null }
/** Whether a Me tab can open for this learner. */
export const liveMeTab = (tab: string, extras: LiveExtras = {}) => LIVE_ME_TABS.has(tab) || (tab === "league" && !!extras.league);

/** Targets the shell works out itself, also in the app: the map, an island, and bare words that become full targets. */
const SHELL_TARGETS = new Set(["map", "island", "lesson", "notes", "checkpoint", "checkpoint-answers", "new-session", "warm-up", "practise", "retry", "progress", "plan", "streak"]);

/** GAT buttons that can open the list of timed tests. Daily puzzles and lessons have no backend. */
const GAT_TEST_TARGETS = new Set(["gat-home", "gat-mock", "rules"]);

/* port slice 3b: the Try again list is a shell page on the real queue; "review" starts a review paper, which the app
   does itself (islands-app.tsx) because it needs the API */
const REVIEW_TARGETS = new Set(["review", "review-list", "try-again"]);

/** A practice session link from the API ("/practice/<id>") opens the paper in the new UI (port slice 3a). */
export function islandsHref(href: string): string {
  return href.startsWith("/practice/") || href.startsWith("/checkpoints/") ? `/home${href}` : href;
}

/** Pages of the app as it is today, for buttons whose screen is not ported yet. */
const TARGET_HREF: Record<string, string> = {
  readiness: "/home/readiness",
  "final-check": "/home/readiness",
  "question-reports": "/home/reports",
  "question-bank": "/home/question-bank",
  "english-mocks": "/home/english/mocks",
  "english-essay": "/home/english/essays",
  "english-words": "/home/english/words",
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
  return { href: `/home/lessons/${encodeURIComponent(lesson.key)}` };
}

function checkpointAnswer(island: LiveIsland | undefined, home: LearningHome | null): LiveAnswer {
  if (!island?.enrolled || !island.unitKey) return { say: COMING_SOON };
  /* port slice 4: the checkpoint runs in the new UI; the server enforces every rule below again */
  if (island.checkpoint.state === "passed") return { say: "This checkpoint is passed. Every lesson here is at least Learned." };
  if (island.checkpoint.questions === 0) return { say: "This island's checkpoint questions are still being written." };
  const next = home?.next_action;
  if (next?.type === "resume_checkpoint" && next.unit_key === island.unitKey) return { href: islandsHref(next.href) };
  if (island.checkpoint.state === "in_progress" && island.checkpoint.sessionId) return { href: `/home/checkpoints/${encodeURIComponent(island.checkpoint.sessionId)}` };
  if (island.lessonsDone < island.lessons.length) return { say: "Get every lesson on this island to Learned first." };
  return { href: `/home/checkpoints/start/${encodeURIComponent(island.unitKey)}` };
}

/** The answer for one target. `islands` and `home` come from liveMap() and the learning home. */
export function liveRoute(target: string, islands: LiveIsland[], home: LearningHome | null, extrasOrEnglish: LiveExtras | LiveEnglishModule[] = {}, englishModules: LiveEnglishModule[] = []): LiveAnswer {
  const extras = Array.isArray(extrasOrEnglish) ? {} : extrasOrEnglish;
  const english = Array.isArray(extrasOrEnglish) ? extrasOrEnglish : englishModules;
  const [what = "", arg, arg2] = target.split(":");
  /* a page, or a Me tab, that does not read the API yet ("page:me:league") */
  if (what === "page") return arg && LIVE_PAGES.has(arg) && (arg !== "me" || !arg2 || liveMeTab(arg2, extras)) ? null : { say: COMING_SOON };
  const byKey = (key: string | undefined) => islands.find((i) => i.key === key);
  if ((what === "lesson" || what === "notes" || what === "practise" || what === "retry") && arg && arg2 !== undefined) return lessonAnswer(byKey(arg), Number(arg2) || 0);
  if ((what === "checkpoint" || what === "checkpoint-answers") && arg) return checkpointAnswer(byKey(arg), home);
  if (REVIEW_TARGETS.has(what)) return null;
  if (SHELL_TARGETS.has(what)) return null;
  /* the bare word opens Me > League; "league:promoted" and the like are the preview's demo states */
  if (target === "league" && extras.league) return null;
  if (extras.gat && GAT_TEST_TARGETS.has(what)) return { href: "/home/gat" };
  /* practice by type starts from the same page */
  if (extras.gat === "live" && what === "gat-drill") return { href: "/home/gat" };
  if (TARGET_HREF[what]) return { href: TARGET_HREF[what] };
  if (what === "mock" && (arg === "english" || arg === "essay"))
    return { href: arg === "english" ? "/home/english/mocks" : "/home/english/essays" };
  /* English stops, lessons, practice, checkpoints and the check: slice 7. Nothing here leaves the new UI. */
  if (what.startsWith("english")) return english.length ? englishAnswer(target, english) ?? { say: COMING_SOON } : { say: "English couldn't be loaded. Try again in a moment." };
  return { say: COMING_SOON };
}

/** True when the target opens something real (a page or a shell screen), so a link to it is worth showing. */
export function liveSupports(target: string, islands: LiveIsland[], home: LearningHome | null, extrasOrEnglish: LiveExtras | LiveEnglishModule[] = {}, english: LiveEnglishModule[] = []): boolean {
  const answer = liveRoute(target, islands, home, extrasOrEnglish, english);
  return answer === null || "href" in answer;
}
