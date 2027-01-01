/* Builds everything the map shows from a student's progress (phase 3).
 * Same rules as prototype v25.28: island states, the journey and Up next cards, tab rings, where the hornbill stands,
 * and the tap areas (taken from the art's own geometry, so they always sit on the drawings).
 * In the app: call buildMap(player, progressFromApi). In the preview: the Demo menu edits the progress. */
import { ENGLISH_STOP_ART, GAT_ISLET_ART, MATHS_ISLAND_ART, SINGAPORE_ART } from "./art/region-art";
import { ISLANDS, MODULES, RULES } from "./course";
import { englishModule } from "./lib/english-index";
import { GAT_DAILY_MINUTES, GAT_DAILY_NAME } from "./lib/gat-curriculum-data";
import type { EnglishModule, GatRule, HomeState, MapProgress, MathsIsland, Player, Subject } from "./api-types";

/* ================================================================================================
 * View models (audit F-069, 2 Dec 2026): what buildMap() makes for the map from the API shapes in api-types.ts.
 * Copy, colours, tap rectangles and the hornbill's spot live here, never in the API. types.ts re-exports them.
 * ============================================================================================== */

export interface SubjectMeta {
  key: Subject;
  /** What students see. */
  label: string;
  /** Tab, chip and ring colour. */
  accent: string;
  /** A darker accent for fills that carry cream or white text (4.5:1 or more). */
  fill: string;
  /** The region's name on the map. */
  region: string;
}

/** The journey card in the top left of each region. */
export interface RegionHud {
  /** Small caps line, e.g. "Your journey · Level 1". */
  eyebrow: string;
  title: string;
  /** 0 to 1. */
  progress: number;
  line: string;
  actions: { label: string; target: "progress" | "plan" | "rules" | "words" | "english-essay" | "english-mocks" | "english-words" }[];
}

/** The "Up next" card in the top right of each region. */
export interface UpNext {
  eyebrow: string;
  title: string;
  detail: string;
  primary: { label: string; target: string };
  secondary?: { label: string; target: string };
  /** Shown as a ring + line under the title, e.g. "Today: 1 of 2 lessons". */
  today?: { done: number; total: number; label: string };
  /** Quiet "After this:" links under Continue, e.g. Review (5) and Today's 5 (set by the app shell). */
  after?: { label: string; target: string }[];
}

/** Where the standing hornbill sits in a region, in 1280 x 800 stage units (top left of its 200 x 210 box) and its size. */
export interface HornbillSpot {
  x: number;
  y: number;
  /** Width of the 200-unit drawing on the stage. */
  size: number;
  /** 1 = faces right, -1 = faces left. */
  face: 1 | -1;
}

export interface RegionState {
  subject: Subject;
  /** 0 to 1, drawn as the ring on the tab. */
  progress: number; // NEW: per-subject progress (maths: lessons proficient / total, already derivable from LessonProgressResponse)
  hud: RegionHud; // NEW: English and GAT summaries
  upNext: UpNext; // API (maths next_action) · NEW (English, GAT)
  hornbill: HornbillSpot;
  /** The things you can tap on this region's map. */
  places: MapPlace[];
  /** Maths only: one journey card per level of the island strip (Level 1, Level 2). */
  levels?: RegionHud[];
  /** Maths only: which level the hornbill is on (0 = Level 1, 1 = Level 2); the map opens there. */
  leg?: 0 | 1;
}

export interface MapState {
  player: Player;
  current: Subject;
  /** Normal day, first visit, back after a break (the hornbill is asleep), or done for today (dusk). */
  home?: HomeState;
  regions: Record<Subject, RegionState>;
}

/* ---------------- the map's tap targets (phase 2) ---------------- */

/** A tap area in stage units. Maths uses strip units (0 to 2560 wide, Level 2 starts at x = 1280). */
export interface Rect { x: number; y: number; w: number; h: number }

export type MapPlace =
  | { kind: "island"; hit: Rect; island: MathsIsland }
  | { kind: "finale"; hit: Rect; locked: boolean }
  | { kind: "module"; hit: Rect; module: EnglishModule }
  | { kind: "chest"; hit: Rect; wordsMet: number; wordsDue: number }
  | { kind: "board"; hit: Rect; tasks: { label: string; done: boolean }[] }
  | { kind: "islet"; hit: Rect; n: number; rule: GatRule }
  | { kind: "lighthouse"; hit: Rect }
  | { kind: "tidepools"; hit: Rect; dailyDone: boolean };

const TOTAL_ISLANDS = ISLANDS.length;
const LEVEL1 = ISLANDS.filter((i) => i.level === 1).length;

/** The standing hornbill is drawn 64 wide with its feet at 0.98 of its width below the box top. */
const spotAtFeet = ([x, y]: readonly [number, number], size = 64): HornbillSpot => ({ x: x - size / 2, y: y - size * 0.98, size, face: 1 });

/* ---------------- maths ---------------- */
import { mathsTally } from "./maths-tally";
export { mathsTally, type MathsTally } from "./maths-tally";

function mathsRegion(p: MapProgress["maths"], home: HomeState = "normal"): RegionState {
  const cur = Math.max(0, Math.min(TOTAL_ISLANDS, p.island));
  const finished = cur >= TOTAL_ISLANDS;
  /* the API's list of done islands when there is one (port slice 1); otherwise every island before the current one */
  const isDone = (i: number) => finished || (p.done ? p.done.includes(i) && i !== cur : i < cur);
  const islands: MathsIsland[] = ISLANDS.map((isl, i) => ({
    ...isl,
    /* staff (the server's unlock_all): islands ahead are open instead of in the mist */
    state: isDone(i) ? "done" : i === cur ? "current" : p.unlockAll ? "open" : "locked",
    lessonsDone: i === cur ? Math.min(p.lessonsDone, isl.lessons.length) : undefined,
    ...(p.unlockAll ? { allOpen: true } : {}),
  }));
  const places: MapPlace[] = islands.map((island, i) => {
    const a = MATHS_ISLAND_ART[i]!;
    return { kind: "island", island, hit: { x: a.cx - a.W / 2, y: a.cy - a.H / 2 - 20, w: a.W, h: a.H + 40 } };
  });
  places.push({ kind: "finale", locked: !finished && !p.unlockAll, hit: { x: SINGAPORE_ART.x - 80, y: SINGAPORE_ART.y - 110, w: 150, h: 180 } });

  /* one count for the whole course (critique 8 Nov 2026): "2 of 19 islands done" agrees with "Island 3" and Me */
  const t = mathsTally(p);
  const levelHud = (lv: 1 | 2): RegionHud => ({
    eyebrow: `Your journey · Level ${lv}`,
    title: lv === 1 ? "Secondary 1" : "Secondary 2",
    progress: t.lessonsDone / t.lessonsTotal,
    line: `${t.islandsDone} of ${t.islandsTotal} islands done · ${t.pct}% of lessons`,
    actions: [{ label: "See my progress", target: "progress" }],
  });
  const levels = [levelHud(1), levelHud(2)];

  let upNext: UpNext;
  if (finished) {
    upNext = { eyebrow: "All 19 islands done", title: "Singapore harbour", detail: "You sailed the whole course. Keep sharp with review and mocks.", primary: { label: "Review", target: "review" } };
  } else {
    const isl = islands[cur]!, n = isl.lessons.length, d = isl.lessonsDone ?? 0;
    upNext = d >= n
      ? { eyebrow: "Up next · about 15 min", title: `Checkpoint · Island ${isl.n}`, detail: `All ${n} lessons done on ${isl.title}. Pass the checkpoint to sail on.`, primary: { label: "Take the checkpoint", target: `checkpoint:${isl.key}` }, today: { done: 2, total: 2, label: "Today: 2 of 2 lessons" } }
      : { eyebrow: "Up next · about 10 min", title: `Island ${isl.n} · ${isl.title}`, detail: `Lesson ${d + 1} of ${n}: ${isl.lessons[d]}`, primary: { label: "Continue", target: "lesson" }, today: { done: Math.min(1, d), total: 2, label: `Today: ${Math.min(1, d)} of 2 lessons` } };
  }
  /* the home screen states change the Up next card (prototype todayInner) */
  if (!finished) {
    const isl = islands[cur]!, n = isl.lessons.length, d = isl.lessonsDone ?? 0;
    if (home === "first") upNext = { eyebrow: "Up next · about 10 min", title: `Island ${isl.n} · ${isl.title}`, detail: `Lesson ${d + 1} of ${n}: ${isl.lessons[Math.min(d, n - 1)]}`, primary: { label: "Start your first lesson", target: "lesson" } };
    if (home === "back") upNext = { eyebrow: "Welcome back", title: "Good to see you again!", detail: "Your progress, XP and streak are all safe.", primary: { label: "Warm up · 5 min", target: "warm-up" }, secondary: { label: `Lesson ${d + 1}`, target: "lesson" } };
    if (home === "done") upNext = { eyebrow: "Done for today", title: "13 days in a row!", detail: "Come back tomorrow to keep your streak.", primary: { label: "Keep going anyway", target: "lesson" }, today: { done: 2, total: 2, label: "Daily goal: 2 of 2 lessons" } };
  }
  const leg: 0 | 1 = cur >= LEVEL1 ? 1 : 0;
  const hb = finished ? SINGAPORE_ART.hb : MATHS_ISLAND_ART[cur]!.hb;
  return {
    subject: "maths",
    progress: t.lessonsDone / t.lessonsTotal,
    hud: levels[0]!,
    levels,
    leg,
    upNext,
    hornbill: spotAtFeet(hb, home === "first" ? 46 : 64),
    places,
  };
}

/* ---------------- English ---------------- */
function englishRegion(p: MapProgress["english"]): RegionState {
  const mods: EnglishModule[] = MODULES.map((m, i) => ({
    ...m,
    state: p.done.includes(i) ? "done" : i === p.module ? "current" : m.soon ? "locked" : "open",
    onLesson: i === p.module ? p.lesson : undefined,
  }));
  const places: MapPlace[] = mods.map((module, i) => {
    const [x, y] = ENGLISH_STOP_ART[i]!.p;
    return { kind: "module", module, hit: { x: x - 70, y: y - 66, w: 140, h: 130 } };
  });
  if (!p.hideWordTools) places.push({ kind: "chest", hit: { x: 396, y: 670, w: 70, h: 80 }, wordsMet: p.wordsMet, wordsDue: p.wordsDue });
  if (!p.hideWordTools) places.push({ kind: "board", hit: { x: 560, y: 636, w: 84, h: 110 }, tasks: p.board });

  const m = mods[p.module]!, frac = (p.done.length + (p.lesson - 1) / m.lessons) / mods.length;
  const cl = englishModule(m.code)?.lessons.find((l) => l.position === p.lesson);
  const known: [string, string] | undefined = cl ? [cl.title, cl.outcome] : undefined;
  const [cx, cy] = ENGLISH_STOP_ART[p.module]!.p;
  return {
    subject: "english",
    progress: frac,
    hud: {
      eyebrow: `English · Stage ${m.stage}`,
      title: "Harbour town of words",
      progress: frac,
      line: `${p.done.length} of ${mods.length} modules done · ${m.code} ${m.title}, lesson ${p.lesson} of ${m.lessons}`,
      actions: p.hideWordTools ? [] : [{ label: `Word chest · ${p.wordsDue} to review`, target: "words" }],
    },
    upNext: {
      eyebrow: "Up next · English · about 30 min",
      title: known ? `${m.code}.${p.lesson} ${known[0]}` : `${m.code}.${p.lesson} · ${m.title}`,
      detail: known ? known[1] : `Lesson ${p.lesson} of ${m.lessons} in ${m.title}.`,
      primary: { label: "Continue", target: `english-lesson:${m.code}:${p.lesson}` },
      secondary: p.hideWordTools ? { label: "English check", target: "english-readiness" } : { label: "Open harbour board", target: "board" },
      ...(p.checkpoint ? {
        eyebrow: "Up next · English",
        title: `Checkpoint · ${m.code} ${m.title}`,
        detail: `Every lesson at this stop is learned. Pass the checkpoint to finish it.`,
        primary: { label: "Take the checkpoint", target: `english-checkpoint:${m.code}` },
      } : {}),
    },
    /* the hornbill stands on the shore of the module you are on */
    hornbill: { x: cx + 34, y: cy - 66, size: 64, face: 1 },
    places,
  };
}

/* ---------------- GAT ---------------- */
function gatRegion(p: MapProgress["gat"]): RegionState {
  const rules = RULES.map((r) => ({ ...r, practised: p.practised.includes(r.id) }));
  const places: MapPlace[] = rules.map((rule, i) => {
    const [x, y] = GAT_ISLET_ART[i]!.p;
    return { kind: "islet", n: i + 1, rule, hit: { x: x - 66, y: y - 60, w: 132, h: 120 } };
  });
  places.push({ kind: "lighthouse", hit: { x: 600, y: 300, w: 100, h: 200 } });
  places.push({ kind: "tidepools", hit: { x: 530, y: 660, w: 170, h: 90 }, dailyDone: p.dailyDone });
  const n = rules.filter((r) => r.practised).length, next = rules.find((r) => !r.practised);
  const upNext: UpNext = {
    eyebrow: "Up next · GAT",
    title: p.dailyDone ? `${GAT_DAILY_NAME} done` : GAT_DAILY_NAME,
    detail: next ? `Next lesson: ${next.name}. ${next.short}` : "Every lesson learned. Time for a mock in the lighthouse.",
    primary: p.dailyDone
      ? next ? { label: "Start the lesson", target: `gat-lesson:${next.id}` } : { label: "Mock", target: "gat-mock:2024" }
      : { label: `Start · ${GAT_DAILY_MINUTES} min`, target: "gat-daily" },
    secondary: p.dailyDone ? undefined : next ? { label: `Learn: ${next.name}`, target: `gat-lesson:${next.id}` } : { label: "Mock", target: "gat-mock:2024" },
  };
  return {
    subject: "patterns",
    progress: n / rules.length,
    hud: {
      eyebrow: "GAT · General Ability",
      title: "Pattern Atoll",
      progress: n / rules.length,
      line: `${n} of ${rules.length} lessons learned · mocks in the lighthouse`,
      actions: [{ label: "All lessons and mocks", target: "rules" }],
    },
    upNext,
    hornbill: { x: 694, y: 404, size: 60, face: 1 },
    places,
  };
}

export function buildMap(player: Player, progress: MapProgress, current: Subject = "maths", home: HomeState = "normal"): MapState {
  return { player, current, home, regions: { maths: mathsRegion(progress.maths, home), english: englishRegion(progress.english), patterns: gatRegion(progress.gat) } };
}
