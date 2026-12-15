import { samplePlayer } from "@/beta-kit/sample-data";
import { describe, expect, it } from "vitest";

import { buildMap, mathsTally } from "./map-builder";
import { sampleMap, sampleProgress } from "./sample-data";

const states = (m = sampleMap) => m.regions.maths.places.flatMap((p) => (p.kind === "island" ? [p.island.state] : []));

describe("buildMap", () => {
  it("draws the sample student like the prototype", () => {
    expect(states().slice(0, 4)).toEqual(["done", "done", "current", "locked"]);
    /* the hornbill stands where the prototype put it (island 3) */
    expect(sampleMap.regions.maths.hornbill.x).toBeCloseTo(355.5 - 32, 0);
    expect(sampleMap.regions.maths.hornbill.y).toBeCloseTo(354 - 62.7, 0);
    expect(sampleMap.regions.english.hornbill).toMatchObject({ x: 364, y: 494 });
    expect(sampleMap.regions.maths.upNext.title).toBe("Island 3 · Percentage");
    expect(sampleMap.regions.maths.hud.line).toBe("2 of 19 islands done · 15% of lessons");
    expect(sampleMap.regions.patterns.hud.line).toBe("5 of 9 lessons learned · mocks in the lighthouse");
  });

  it("follows progress: checkpoint, Level 2, Singapore", () => {
    const cp = buildMap(samplePlayer, { ...sampleProgress, maths: { island: 2, lessonsDone: 6 } });
    expect(cp.regions.maths.upNext.title).toBe("Checkpoint · Island 3");
    const l2 = buildMap(samplePlayer, { ...sampleProgress, maths: { island: 12, lessonsDone: 0 } });
    expect(l2.regions.maths.leg).toBe(1);
    expect(l2.regions.maths.levels?.[1]?.line).toMatch(/^12 of 19 islands done · \d+% of lessons$/);
    const end = buildMap(samplePlayer, { ...sampleProgress, maths: { island: 19, lessonsDone: 0 } });
    expect(states(end).every((s) => s === "done")).toBe(true);
    expect(end.regions.maths.places.find((p) => p.kind === "finale")).toMatchObject({ locked: false });
  });

  it("one maths count: the tab ring, the journey card and Me > Progress agree", () => {
    const t = mathsTally(sampleProgress.maths);
    expect(t).toMatchObject({ islandsDone: 2, islandsTotal: 19 });
    expect(sampleMap.regions.maths.progress).toBeCloseTo(t.lessonsDone / t.lessonsTotal);
    expect(Math.round(sampleMap.regions.maths.progress * 100)).toBe(t.pct);
    expect(mathsTally({ island: 19, lessonsDone: 0 }).pct).toBe(100);
  });

  it("GAT up next suggests the first lesson not learned", () => {
    expect(sampleMap.regions.patterns.upNext.detail).toMatch(/^Next lesson: Two and three rules/);
    const all = buildMap(samplePlayer, { ...sampleProgress, gat: { practised: ["look", "say", "check", "each", "turn", "grids", "overlays", "space", "speed"], dailyDone: true } });
    expect(all.regions.patterns.upNext.primary.target).toBe("gat-mock:2024");
  });
});
