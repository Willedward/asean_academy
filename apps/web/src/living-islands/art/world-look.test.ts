import { describe, expect, it } from "vitest";

import { ISLAND_AMBIENT, ISLAND_SCENES } from "./island-art";
import { ENGLISH_BACKGROUND, ENGLISH_STOP_ART, GAT_ISLET_ART, MATHS_BACKGROUND, MATHS_ISLAND_ART } from "./region-art";
import {
  ENGLISH_BACKGROUND_ART, ENGLISH_STOP_BODY, GAT_ISLET_BODY, ISLAND_AMBIENT_ART, ISLAND_ART, MAIN_PROP, MATHS_BACKGROUND_ART, MATHS_ISLAND_BODY,
  classifyIslandEl, hookIslandScene, splitTop,
} from "./world-look";

/* phase 35: the world art hook classes (art/world-look.ts) */
const count = (s: string, needle: string) => s.split(needle).length - 1;

describe("world look hooks", () => {
  it("splits an SVG fragment into its top-level elements", () => {
    expect(splitTop('<rect width="1"/><g class="a"><path d="M0 0"/><g><circle r="1"/></g></g><text x="0">hi</text>')).toEqual([
      '<rect width="1"/>', '<g class="a"><path d="M0 0"/><g><circle r="1"/></g></g>', '<text x="0">hi</text>',
    ]);
  });

  it("keeps every element of the art it does not drop (nothing is lost by accident)", () => {
    ISLAND_SCENES.forEach((s) => {
      const els = splitTop(s.art);
      expect(els.join("")).toBe(s.art);
    });
  });

  it("gives every island exactly its chosen landmark and no houses, signs or sailing boats", () => {
    ISLAND_SCENES.forEach((s, k) => {
      expect(MAIN_PROP[s.key]).toBeDefined();
      const h = hookIslandScene(s.art, s.key, s.route);
      const want = MAIN_PROP[s.key] === "all" ? h.props.length : (MAIN_PROP[s.key] as number[]).length;
      expect(h.props.length).toBeGreaterThanOrEqual(want);
      expect(count(ISLAND_ART[k]!, 'class="li-prop li-prop-main"')).toBe(want);
      expect(count(ISLAND_ART[k]!, 'class="li-boat"')).toBe(0);
      expect(h.kinds.filter((x) => x === "path")).toHaveLength(3); /* the sandy path is found on every island */
      expect(count(ISLAND_ART[k]!, 'class="li-top"')).toBeGreaterThanOrEqual(1);
      expect(count(ISLAND_ART[k]!, 'class="li-side"')).toBeGreaterThanOrEqual(1);
    });
  });

  it("finds the Percentage island's water tower and drops the market and pie chart", () => {
    const k = ISLAND_SCENES.findIndex((s) => s.key === "n3"), art = ISLAND_ART[k]!;
    expect(art).toContain("75%");
    for (const gone of ["50%", "20%", "+10%", "25%"]) expect(art).not.toContain(`>${gone}<`);
  });

  it("classifies the sea, rocks, jetties and palms", () => {
    const s = ISLAND_SCENES[2]!, els = splitTop(s.art);
    const kinds = els.map((el, i) => classifyIslandEl(el, i, "M300 612"));
    expect(kinds[0]).toBe("sea");
    expect(kinds).toContain("rock");
    expect(kinds).toContain("dock");
    expect(kinds).toContain("palm");
  });

  it("drops the whale from the world map but keeps a boat on each level", () => {
    expect(MATHS_BACKGROUND).toContain('class="puff"');
    expect(MATHS_BACKGROUND_ART).not.toContain('class="puff"');
    expect(count(MATHS_BACKGROUND_ART, 'class="li-boat"')).toBe(2);
    expect(MATHS_BACKGROUND_ART).toContain('class="li-sea"');
  });

  it("keeps one boat in the English harbour and one fish round the islands", () => {
    expect(count(ENGLISH_BACKGROUND, " M")).toBeGreaterThan(0);
    expect(count(ENGLISH_BACKGROUND_ART, 'class="li-boat"')).toBe(1);
    expect(count(ISLAND_AMBIENT, 'class="fish"')).toBe(2);
    expect(count(ISLAND_AMBIENT_ART, 'class="fish"')).toBe(1);
  });

  it("hooks every map place drawing: flat top, a side layer and one landmark", () => {
    expect(MATHS_ISLAND_BODY).toHaveLength(MATHS_ISLAND_ART.length);
    expect(GAT_ISLET_BODY).toHaveLength(GAT_ISLET_ART.length);
    expect(ENGLISH_STOP_BODY).toHaveLength(ENGLISH_STOP_ART.length);
    for (const b of [...MATHS_ISLAND_BODY, ...GAT_ISLET_BODY, ...ENGLISH_STOP_BODY]) {
      expect(count(b, 'class="li-prop li-prop-main"')).toBe(1);
      expect(count(b, 'class="li-side"')).toBeGreaterThanOrEqual(1);
      expect(count(b, 'class="li-top"')).toBeGreaterThanOrEqual(1);
    }
  });
});
