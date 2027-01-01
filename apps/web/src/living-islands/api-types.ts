/* Living Islands: what the API returns or the app saves (audit F-069, 2 Dec 2026). William: these are the shapes the
 * backend has to provide. Same convention as src/beta-kit/types.ts: `// API:` = the learning API already returns it,
 * `// NEW` = backend work still to do. Everything the screens derive for drawing (copy, tap rectangles, the hornbill's
 * spot, the journey and Up next cards) is a view model in map-builder.ts, built by buildMap() from these.
 * types.ts re-exports both, so existing imports keep working. The unused GatRule star count was dropped. */
import type { Player } from "@/beta-kit/types";

export type { Player };

/** The three subjects on the map. Code name "patterns" is shown to students as "GAT". */
export type Subject = "english" | "maths" | "patterns";

export const SUBJECT_ORDER: Subject[] = ["english", "maths", "patterns"];

/** How the home screen looks today (prototype Demo menu "Home screen"). */
export type HomeState = "normal" | "first" | "back" | "done"; // NEW: from streak and today's activity

/* ---------------- the course, as the learning API lists it ---------------- */

export type PlaceState = "done" | "current" | "open" | "locked";

/** A maths island. Same order and titles as the learning API's topic list. */
export interface MathsIsland {
  key: string; // API: topic key
  n: number;
  level: 1 | 2;
  code: string; // API: syllabus code, e.g. "N3"
  title: string; // API
  lessons: string[]; // API: lesson titles
  state: PlaceState; // API: derivable from LessonProgressResponse
  /** Current island only: lessons finished so far. */
  lessonsDone?: number; // API
  /** Staff view (MapProgress.maths.unlockAll): every lesson stop and the checkpoint are open. */
  allOpen?: boolean;
}

/** An English module (harbour stop). */
export interface EnglishModule {
  code: string; // NEW: English course
  title: string;
  lessons: number;
  stage: string;
  /** Still being reviewed, not open yet. */
  soon?: boolean;
  state: PlaceState;
  /** Current module only: the lesson you are on. */
  onLesson?: number;
}

/** A GAT rule islet. */
export interface GatRule {
  id: string;
  name: string;
  short: string;
  tag: "" | "Start" | "Hard";
  practised: boolean; // NEW: GAT progress
}

/* ---------------- progress (phase 3): the few numbers the whole map is drawn from ---------------- */

/** Everything the map needs to know about one student's progress. buildMap() turns it into a MapState. */
export interface MapProgress {
  maths: {
    /** Index of the island you are on (0 to 18). 19 = every island done (Singapore reached). */
    island: number; // API: derivable from LessonProgressResponse
    /** Lessons finished on that island. Equal to its lesson count = checkpoint open. */
    lessonsDone: number; // API
    /** The islands that are done, by index, when the API says so (port slice 1). Without it, every island before
     *  `island` counts as done (the preview's straight-line journey). With it, an island is done only if listed, so a
     *  course that unlocks its islands in another order than they are drawn is still shown truthfully. */
    done?: number[]; // API: units with every lesson learned and the checkpoint passed
    /** Staff accounts only, when the API's learning home says `unlock_all`: every island, lesson and checkpoint is
     *  open for checking. The server decides; the app only follows it. */
    unlockAll?: boolean; // API: LearningHomeResponse.unlock_all
  };
  english: {
    /** Index of the module you are on (0 to 9). */
    module: number; // NEW
    /** The lesson you are on in that module (1-based). */
    lesson: number; // NEW
    done: number[]; // NEW
    wordsMet: number;
    wordsDue: number;
    board: { label: string; done: boolean }[];
    /** The app has no word chest or harbour board yet (port slice 7a), so the map leaves them out. */
    hideWordTools?: boolean;
    /** The current module's lessons are learned and its checkpoint is open. */
    checkpoint?: boolean;
  };
  gat: {
    /** Rule ids practised so far. */
    practised: string[]; // NEW
    dailyDone: boolean; // NEW
  };
}

/** Where a student is on the maths islands: the part of MapProgress the review and mastery rules need. */
export type MathsSpot = MapProgress["maths"];

/* ---------------- the waitlist (the landing page form) ---------------- */
/* // NEW: a typed proposal only (audit F-023, decision 6, 2 Dec 2026). William decides the real contract: the route,
 * where "already on the list" is checked, rate limiting, and storing consent. InterestPage takes
 * `onJoin(req): Promise<WaitlistResult>`; without it the page keeps its pretend timer. See HANDOVER section 3. */

/** The grades the form offers (values of the "Child's grade now" select). */
export type WaitlistGrade = "sd5" | "sd6" | "smp7" | "smp8" | "other";

/** What the form sends when someone joins. */
export interface WaitlistRequest {
  /** who filled the form in; a student gives their parent's details */
  who: "parent" | "student";
  /** the parent's name, trimmed */
  name: string;
  /** the parent's WhatsApp number in E.164, e.g. "+6281234567890" (the page turns 0812..., 62..., 0062... into this) */
  whatsapp: string;
  grade: WaitlistGrade;
  /** ticked "I'd like to try the early version" */
  early: boolean;
  /** the privacy notice version the consent box agreed to (its "Updated" date, e.g. "2026-10-30") */
  consentVersion: string;
  /** when the consent box was sent, ISO 8601 from the browser; the server should also keep its own time */
  consentAt: string;
  /** the page language, so messages go out in English or Bahasa Indonesia */
  lang: "en" | "id";
  /** honeypot: a hidden field people never see. Always "" from a person; the server drops the request (and answers
   *  "joined", so a bot learns nothing) when it is not empty. */
  website: string;
  /** which link brought them, e.g. "instagram" (the privacy notice lists it). // NEW: not filled in yet */
  source?: string;
}

/** What the server answers. "full": joined for the alert, but the early version's group is full. "error": nothing
 *  was saved, so the page says "Could not send" and keeps the answers. */
export type WaitlistResult =
  | { status: "joined" | "already" | "full" }
  | { status: "error"; reason?: "network" | "rate-limited" | "invalid" | "server" };
