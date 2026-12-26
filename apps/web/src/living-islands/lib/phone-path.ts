/* ------------------------------------------------------------------------------------------------
 * The phone and tablet map (phase 19): the 1280 x 800 region pictures don't fit a portrait screen, so each region
 * becomes a vertical sea path you scroll down, one place after another, with the hornbill on the place you are on.
 * This file is the pure part: which places go on the path, in which order and sections, which side of the path each
 * one sits on (a gentle zigzag), and the few words each one shows. screens/phone-map.tsx draws it.
 *   maths   Level 1 islands, then Level 2 islands and Singapore harbour
 *   English the 10 harbour stops; the word chest and harbour board sit above the path as two cards
 *   GAT     the rule islets; Today's 5 (tide pools) and the lighthouse (mocks) sit above the path as two cards
 * Indexes are positions in region.places, so a tap goes through the same tap() as the desktop map.
 * ---------------------------------------------------------------------------------------------- */
import type { MapPlace, PlaceState, RegionState } from "../types";
import { GAT_DAILY_MINUTES } from "./gat-curriculum-data";

/** Where a place sits across the path: -1 left, 0 middle, 1 right. */
export type PathSide = -1 | 0 | 1;

export interface PathNode {
  /** Index into region.places. */
  index: number;
  place: MapPlace;
  side: PathSide;
  /** The hornbill stands here. */
  here: boolean;
}

export interface PathSection {
  key: string;
  /** Small caps line above the section, e.g. "Level 1 · Secondary 1". */
  title: string;
  nodes: PathNode[];
}

export interface PhonePath {
  sections: PathSection[];
  /** Places shown as cards above the path (word chest, harbour board, tide pools, lighthouse), as place indexes. */
  extras: number[];
  /** Place index the hornbill stands on, or -1 (then it sits in the header). */
  here: number;
}

/** The zigzag: middle, right, middle, left, middle ... so the path swings gently down the screen. */
export const SIDES: readonly PathSide[] = [0, 1, 0, -1];
export const sideAt = (i: number): PathSide => SIDES[((i % SIDES.length) + SIDES.length) % SIDES.length]!;

/** done / current / open / locked for any place, so the path can colour it. */
export function placeState(p: MapPlace): PlaceState {
  switch (p.kind) {
    case "island": return p.island.state;
    case "finale": return p.locked ? "locked" : "done";
    case "module": return p.module.soon ? "locked" : p.module.state;
    case "islet": return p.rule.practised ? "done" : "open";
    default: return "open";
  }
}

const isPath = (p: MapPlace) => p.kind === "island" || p.kind === "finale" || p.kind === "module" || p.kind === "islet";

export function phonePath(region: RegionState): PhonePath {
  const places = region.places;
  const extras = places.flatMap((p, i) => (isPath(p) ? [] : [i]));
  /* GAT: the hornbill waits at the next islet to learn */
  let here = places.findIndex((p) => (p.kind === "island" && p.island.state === "current") || (p.kind === "module" && p.module.state === "current"));
  if (region.subject === "maths" && here < 0) here = places.findIndex((p) => p.kind === "finale" && !p.locked);
  if (region.subject === "patterns") here = places.findIndex((p) => p.kind === "islet" && !p.rule.practised);

  const groups: { key: string; title: string; pick: (p: MapPlace) => boolean }[] =
    region.subject === "maths"
      ? [
          { key: "l1", title: `Level 1 · ${region.levels?.[0]?.title ?? "Secondary 1"}`, pick: (p) => p.kind === "island" && p.island.level === 1 },
          { key: "l2", title: `Level 2 · ${region.levels?.[1]?.title ?? "Secondary 2"}`, pick: (p) => (p.kind === "island" && p.island.level === 2) || p.kind === "finale" },
        ]
      : region.subject === "english"
        ? [{ key: "stops", title: "Harbour stops", pick: (p) => p.kind === "module" }]
        : [{ key: "islets", title: "Rule islets", pick: (p) => p.kind === "islet" }];

  let k = 0; /* the zigzag runs on across sections so the path joins up */
  const sections = groups.map((g) => ({
    key: g.key,
    title: g.title,
    nodes: places.flatMap((place, index) => (g.pick(place) ? [{ index, place, side: sideAt(k++), here: index === here }] : [])),
  })).filter((s) => s.nodes.length > 0);
  return { sections, extras, here };
}

/** The name on a path place's tag, e.g. "3 · Percentage". */
export function nodeTitle(p: MapPlace): string {
  switch (p.kind) {
    case "island": return `${p.island.n} · ${p.island.title}`;
    case "finale": return "Singapore harbour";
    case "module": return `${p.module.code} · ${p.module.title}`;
    case "islet": return `${p.n} · ${p.rule.name}`;
    case "chest": return "Word chest";
    case "board": return "Harbour board";
    case "lighthouse": return "Lighthouse";
    case "tidepools": return "Today's 5";
  }
}

/** The short line under the tag: where you are, or why it's closed. */
export function nodeSub(p: MapPlace): string {
  switch (p.kind) {
    case "island": {
      const i = p.island, n = i.lessons.length;
      if (i.state === "done") return `${i.code} · Learned`;
      if (i.state === "current") return (i.lessonsDone ?? 0) >= n ? `${i.code} · checkpoint open` : `${i.code} · lesson ${(i.lessonsDone ?? 0) + 1} of ${n}`;
      return `${i.code} · ${n} lesson${n === 1 ? "" : "s"}`;
    }
    case "finale": return p.locked ? "The finish line" : "You made it!";
    case "module": {
      const m = p.module;
      if (m.soon) return "Coming soon";
      if (m.state === "done") return "Learned";
      if (m.state === "current") return `Lesson ${m.onLesson ?? 1} of ${m.lessons}`;
      return `${m.lessons} lesson${m.lessons === 1 ? "" : "s"}`;
    }
    case "islet": return p.rule.practised ? "Learned" : p.rule.tag === "Hard" ? "Hard" : "To learn";
    case "chest": return `${p.wordsDue} ready to review`;
    case "board": return `${p.tasks.filter((t) => t.done).length} of ${p.tasks.length} done`;
    case "lighthouse": return "Mock tests";
    case "tidepools": return p.dailyDone ? "Done today" : `${GAT_DAILY_MINUTES} min`;
  }
}

/** The part of a 1280 x 800 island picture to show as the banner on the phone island page: every lesson stop and the
 *  checkpoint flag with a margin, widened to at least 2 : 1 so it reads as a landscape strip, kept inside the picture. */
export function bannerViewBox(points: [number, number][], minAspect = 2): { x: number; y: number; w: number; h: number } {
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
  let x0 = Math.min(...xs) - 90, x1 = Math.max(...xs) + 90;
  const y0 = Math.min(...ys) - 150, y1 = Math.max(...ys) + 90;
  let w = x1 - x0;
  const h = y1 - y0;
  if (w < h * minAspect) { const grow = h * minAspect - w; x0 -= grow / 2; x1 += grow / 2; w = x1 - x0; }
  const x = Math.max(0, Math.min(1280 - w, x0)), y = Math.max(0, Math.min(800 - h, y0));
  return { x: Math.round(x), y: Math.round(y), w: Math.round(Math.min(w, 1280)), h: Math.round(Math.min(h, 800)) };
}
