import { describe, expect, it } from "vitest";

import { buildMap } from "../map-builder";
import { sampleMap, sampleProgress } from "../sample-data";
import { ISLAND_SCENES } from "../art/island-art";
import { bannerViewBox, nodeSub, nodeTitle, phonePath, placeState, sideAt } from "./phone-path";

const player = sampleMap.player;

describe("phone map path", () => {
  it("zigzags middle, right, middle, left", () => {
    expect([0, 1, 2, 3, 4, 5].map(sideAt)).toEqual([0, 1, 0, -1, 0, 1]);
  });

  it("maths: Level 1 islands, then Level 2 and Singapore, hornbill on the current island", () => {
    const path = phonePath(sampleMap.regions.maths);
    expect(path.sections.map((s) => s.key)).toEqual(["l1", "l2"]);
    expect(path.sections[0]!.nodes).toHaveLength(10);
    expect(path.sections[1]!.nodes).toHaveLength(10); /* 9 islands + Singapore */
    expect(path.sections[1]!.nodes.at(-1)!.place.kind).toBe("finale");
    expect(path.extras).toEqual([]);
    expect(path.here).toBe(sampleProgress.maths.island);
    const here = path.sections.flatMap((s) => s.nodes).filter((n) => n.here);
    expect(here).toHaveLength(1);
    expect(nodeSub(here[0]!.place)).toBe("N3 · lesson 4 of 6");
    /* the zigzag carries on into Level 2 */
    expect(path.sections[1]!.nodes[0]!.side).toBe(sideAt(10));
  });

  it("maths: every island in order, and Singapore once finished", () => {
    const path = phonePath(sampleMap.regions.maths);
    const order = path.sections.flatMap((s) => s.nodes.map((n) => n.index));
    expect(order).toEqual([...order].sort((a, b) => a - b));
    const done = buildMap(player, { ...sampleProgress, maths: { island: 19, lessonsDone: 0 } });
    const p2 = phonePath(done.regions.maths);
    expect(p2.here).toBe(19);
    expect(placeState(done.regions.maths.places[19]!)).toBe("done");
  });

  it("English: stops on the path, chest and board as cards, hornbill on the current module", () => {
    const path = phonePath(sampleMap.regions.english);
    expect(path.sections).toHaveLength(1);
    expect(path.sections[0]!.nodes.every((n) => n.place.kind === "module")).toBe(true);
    expect(path.extras.map((i) => sampleMap.regions.english.places[i]!.kind)).toEqual(["chest", "board"]);
    expect(path.here).toBe(sampleProgress.english.module);
    expect(nodeTitle(sampleMap.regions.english.places[1]!)).toMatch(/^E1 · /);
  });

  it("GAT: islets on the path, tide pools and lighthouse as cards, hornbill at the next islet to learn", () => {
    const region = sampleMap.regions.patterns;
    const path = phonePath(region);
    expect(path.sections[0]!.nodes.every((n) => n.place.kind === "islet")).toBe(true);
    expect(path.extras.map((i) => region.places[i]!.kind).sort()).toEqual(["lighthouse", "tidepools"]);
    const p = region.places[path.here]!;
    expect(p.kind === "islet" && !p.rule.practised).toBe(true);
    expect(nodeSub(p)).not.toBe("Learned");
    /* all learned: nowhere on the path */
    const all = buildMap(player, { ...sampleProgress, gat: { practised: region.places.flatMap((q) => (q.kind === "islet" ? [q.rule.id] : [])), dailyDone: true } });
    expect(phonePath(all.regions.patterns).here).toBe(-1);
  });

  it("locked places read as locked", () => {
    const m = sampleMap.regions.maths.places;
    expect(placeState(m[18]!)).toBe("locked");
    expect(placeState(m[19]!)).toBe("locked");
    expect(nodeSub(m[19]!)).toBe("The finish line");
  });
});

describe("lesson counts on the phone map", () => {
  it("says 1 lesson, not 1 lessons", () => {
    const one = { kind: "module", hit: { x: 0, y: 0, w: 1, h: 1 }, module: { code: "E1", lessons: 1, state: "locked" } } as unknown as Parameters<typeof nodeSub>[0];
    expect(nodeSub(one)).toBe("1 lesson");
    const many = { ...one, module: { code: "E1", lessons: 3, state: "locked" } } as unknown as Parameters<typeof nodeSub>[0];
    expect(nodeSub(many)).toBe("3 lessons");
  });
});

describe("island banner on the phone", () => {
  it("keeps every stop and the checkpoint inside the picture, at least 2 : 1", () => {
    for (const s of ISLAND_SCENES) {
      const b = bannerViewBox([...s.stops, s.cp]);
      expect(b.w / b.h).toBeGreaterThanOrEqual(1.99);
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.y).toBeGreaterThanOrEqual(0);
      expect(b.x + b.w).toBeLessThanOrEqual(1280);
      expect(b.y + b.h).toBeLessThanOrEqual(800);
      for (const [x, y] of [...s.stops, s.cp]) {
        expect(x).toBeGreaterThan(b.x);
        expect(x).toBeLessThan(b.x + b.w);
        expect(y).toBeGreaterThan(b.y);
        expect(y).toBeLessThan(b.y + b.h);
      }
    }
  });
});
