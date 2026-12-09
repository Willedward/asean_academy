"use client";
/* The Mixed problems islands on the maths map: one at the end of each level's path (M1 after Data, M2 after
 * Probability), drawn in the islands' own style (shallow ring, sand side and top, grass, one landmark) with the same
 * badge, padlock, pulse, mist, done flag and name tag as the topic islands (IslandMarks in ./region-art.tsx).
 * The landmark is a signpost whose three arms point different ways: one question, several topics.
 * An island only appears when the server has the unit (published and switched on); tapping it opens
 * /islands/mixed/<year>. Coordinates are maths strip units (0 to 2560 wide, Level 2 starts at x = 1280). */
import Link from "next/link";
import { useMemo } from "react";

import { useLiveData } from "../api/live-data";
import { OUTLINE as D, PAL as C } from "../art/region-art";
import type { MapState } from "../types";
import { IslandMarks } from "./region-art";

export type MixedMarkState = "done" | "cur" | "open" | "lock";
export interface MixedMark { year: 1 | 2; state: MixedMarkState; href: string; name: string }

/** Where each island sits, and the start of its short sea path (the last topic island's edge). */
export const MIXED_ISLAND_SPOTS = {
  1: { cx: 1198, cy: 318, W: 124, H: 78, from: [1176, 580] as const },
  2: { cx: 2462, cy: 292, W: 124, H: 78, from: [2368, 340] as const },
};

const r1 = (n: number) => Math.round(n * 10) / 10;

/** A smooth island outline through wobbly points round an ellipse (closed Catmull-Rom curve as cubic Béziers). */
function blob(cx: number, cy: number, rx: number, ry: number, seed: number): string {
  const n = 12;
  const pts = Array.from({ length: n }, (_, k) => {
    const t = (k / n) * Math.PI * 2, wob = 1 + 0.06 * Math.sin(k * 2.7 + seed) + 0.04 * Math.cos(k * 1.3 + seed * 2);
    return [cx + Math.cos(t) * rx * wob, cy + Math.sin(t) * ry * wob] as const;
  });
  let d = `M${r1(pts[0]![0])} ${r1(pts[0]![1])}`;
  for (let k = 0; k < n; k++) {
    const p0 = pts[(k - 1 + n) % n]!, p1 = pts[k]!, p2 = pts[(k + 1) % n]!, p3 = pts[(k + 2) % n]!;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${r1(c1[0]!)} ${r1(c1[1]!)} ${r1(c2[0]!)} ${r1(c2[1]!)} ${r1(p2[0])} ${r1(p2[1])}`;
  }
  return `${d}Z`;
}

/** The island drawing (no progress marks), as SVG markup with the world look's hook classes. */
export function mixedIslandBody(year: 1 | 2): string {
  const { cx, cy, W, H } = MIXED_ISLAND_SPOTS[year];
  const outline = blob(cx, cy, W / 2, H / 2, year * 1.7);
  const side = blob(cx, cy + 7, W / 2, H / 2, year * 1.7);
  const grass = blob(cx + 2, cy - 3, W * 0.36, H * 0.33, year * 2.3);
  const stroke = `stroke="${D}" stroke-width="3" stroke-linejoin="round"`;
  /* the signpost: post, three arms (teal, gold, coral) and a little cairn of stones at its foot */
  const sign = [
    `<rect x="-3" y="-44" width="6" height="42" rx="2" fill="${C.wood}" ${stroke.replace("3", "2.5")}/>`,
    `<path d="M3 -42 H26 L33 -36 L26 -30 H3Z" fill="${C.teal}" ${stroke.replace("3", "2.5")}/>`,
    `<path d="M-3 -30 H-26 L-33 -24 L-26 -18 H-3Z" fill="${C.gold}" ${stroke.replace("3", "2.5")}/>`,
    `<path d="M3 -18 H22 L29 -12 L22 -6 H3Z" fill="${C.coral}" ${stroke.replace("3", "2.5")}/>`,
    `<ellipse cx="-9" cy="-1" rx="7" ry="4.5" fill="${C.rock}" ${stroke.replace("3", "2")}/>`,
    `<ellipse cx="8" cy="0" rx="6" ry="4" fill="${C.rockD}" ${stroke.replace("3", "2")}/>`,
  ].join("");
  return [
    `<g class="li-shallow"><path d="${outline}" fill="none" stroke="${C.shallow}" stroke-width="18" stroke-linejoin="round"/></g>`,
    `<g class="li-side"><path d="${side}" fill="${C.sandE}" ${stroke}/></g>`,
    `<g class="li-top"><path d="${outline}" fill="${C.sand}" ${stroke}/></g>`,
    `<g class="li-grass"><path d="${grass}" fill="${C.grass}" stroke="${C.grassD}" stroke-width="2" stroke-linejoin="round"/></g>`,
    `<g class="li-prop li-prop-main"><g transform="translate(${cx} ${cy + 8})">${sign}</g></g>`,
  ].join("");
}

/** The sea path from the level's last island to its Mixed problems island: gold once you can go there. */
function spur(year: 1 | 2): string {
  const { cx, cy, H, from } = MIXED_ISLAND_SPOTS[year];
  const [x0, y0] = from, x1 = cx - 20, y1 = cy + H / 2 + 6;
  return `M${x0} ${y0} C${x0 + 30} ${r1((y0 + y1) / 2 + 40)} ${x1 - 10} ${r1((y0 + y1) / 2 - 20)} ${x1} ${y1}`;
}

export const mixedName = (m: { year: number; state: MixedMarkState }) =>
  `Mixed problems, Secondary ${m.year} final island M${m.year}. ${
    m.state === "done" ? "Mastered" : m.state === "lock" ? "Locked" : m.state === "cur" ? "Up next" : "Open"
  }`;

/** The map's Mixed problems islands from the server: absent until the unit exists for this learner. */
export function useMixedMarks(map: MapState): MixedMark[] {
  const live = useLiveData();
  const islands = map.regions.maths.places;
  return useMemo(() => (live?.mixedIslands ?? []).flatMap((m) => {
    if (m.year !== 1 && m.year !== 2) return [];
    const year = m.year as 1 | 2;
    const topics = islands.filter((p) => p.kind === "island" && p.island.level === year);
    const levelDone = topics.length > 0 && topics.every((p) => p.kind === "island" && p.island.state === "done");
    const started = m.lessonState !== "not_started" || m.state === "available" || m.state === "in_progress";
    const state: MixedMarkState = m.state === "passed" ? "done" : !m.unlocked ? "lock" : started || levelDone ? "cur" : "open";
    return [{ year, state, href: `/islands/mixed/${year}`, name: mixedName({ year, state }) }];
  }), [live?.mixedIslands, islands]);
}

/** Laptop map: the islands drawn into the maths strip, with a link over each. Sits above the topic islands' tap areas. */
export function MixedIslandsLayer({ marks }: { marks: MixedMark[] }) {
  if (!marks.length) return null;
  return (
    <>
      <svg className="pointer-events-none absolute top-0 left-0" viewBox="0 0 2560 800" width={2560} height={800} aria-hidden>
        {marks.map((m) => {
          const s = MIXED_ISLAND_SPOTS[m.year];
          return (
            <g key={m.year} className={`mini is-${m.state === "open" ? "cur" : m.state}`} data-mixed-island={m.year}>
              <path d={spur(m.year)} fill="none" stroke={m.state === "lock" ? "#ffffff" : C.gold} strokeWidth={m.state === "lock" ? 5 : 6} strokeDasharray={m.state === "lock" ? "1 13" : "10 10"} strokeLinecap="round" opacity={0.95} />
              <g className={`li-isle${m.state === "lock" ? " is-lock" : ""}`} dangerouslySetInnerHTML={{ __html: mixedIslandBody(m.year) }} />
              <IslandMarks cx={s.cx} cy={s.cy} W={s.W} H={s.H} label="Mixed problems" badge={`M${m.year}`} st={m.state} />
            </g>
          );
        })}
      </svg>
      {marks.map((m) => {
        const s = MIXED_ISLAND_SPOTS[m.year];
        return (
          <Link key={m.year} href={m.href} aria-label={m.name} data-mixed-link={m.year}
            className="absolute z-[3] rounded-[24px] focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-ns-ink"
            style={{ left: s.cx - s.W / 2 - 6, top: s.cy - s.H / 2 - 44, width: s.W + 12, height: s.H + 44 + 70 }} />
        );
      })}
    </>
  );
}

/** Phone map: the island as one more place under the level's path, in the same layout as the other places. */
export function MixedPathNode({ mark, side, wide, badge: Badge }: {
  mark: MixedMark;
  side: number;
  wide: boolean;
  badge: (props: { state: "done" | "current" | "open" | "locked"; n?: string }) => React.ReactNode;
}) {
  const s = MIXED_ISLAND_SPOTS[mark.year], w = wide ? 190 : 150;
  const lock = mark.state === "lock";
  return (
    <Link href={mark.href} aria-label={mark.name} data-mixed-link={mark.year}
      className="absolute top-0 flex -translate-x-1/2 flex-col items-center rounded-[24px] no-underline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-ns-ink"
      style={{ left: `${50 + side * 25}%`, width: w }}>
      <span className="relative block" style={{ width: w, height: w * 0.72 }}>
        <svg viewBox={`${s.cx - 105} ${s.cy - 100} 210 165`} width={w} height={w * 0.72} aria-hidden className={`li-place block${lock ? " is-lock" : ""}`} dangerouslySetInnerHTML={{ __html: mixedIslandBody(mark.year) }} />
        {lock && (
          <svg viewBox="0 0 100 72" width={w} height={w * 0.72} aria-hidden className="li-mist absolute inset-0">
            <ellipse cx={34} cy={42} rx={30} ry={17} fill="#fff" opacity={0.85} /><ellipse cx={64} cy={38} rx={32} ry={19} fill="#fff" opacity={0.85} /><ellipse cx={50} cy={52} rx={44} ry={12} fill="#eef7f5" opacity={0.9} />
          </svg>
        )}
        <span className="absolute -bottom-3 left-1/2 -translate-x-1/2">
          <Badge state={mark.state === "done" ? "done" : mark.state === "cur" ? "current" : mark.state === "open" ? "open" : "locked"} n={`M${mark.year}`} />
        </span>
      </span>
      <span className={`mt-4 flex max-w-full flex-col items-center rounded-[12px] border-[3px] border-ns-dark px-2.5 py-1 text-center ${mark.state === "cur" ? "bg-[#f2a93b]" : lock ? "bg-[#f3efe4]" : "bg-[#fffaf0]"}`}>
        <b className={`line-clamp-2 text-[14px] leading-tight font-black ${lock ? "text-[#5d6b68]" : "text-ns-ink"}`}>M{mark.year} · Mixed problems</b>
        <span className={`text-[13px] leading-tight font-bold ${mark.state === "cur" ? "text-ns-ink" : "text-[#4e6667]"}`}>
          {mark.state === "done" ? "Mastered" : lock ? "Locked" : `S${mark.year} · final island`}
        </span>
      </span>
    </Link>
  );
}
