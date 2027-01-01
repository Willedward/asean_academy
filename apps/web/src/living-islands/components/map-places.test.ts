import { describe, expect, it } from "vitest";

import { sampleMap } from "../sample-data";
import { placeLabel, popupPosition } from "./map-places";

describe("map places", () => {
  it("has every tap target from the prototype", () => {
    const count = (s: "english" | "maths" | "patterns", k: string) => sampleMap.regions[s].places.filter((p) => p.kind === k).length;
    expect(count("maths", "island")).toBe(19);
    expect(count("maths", "finale")).toBe(1);
    expect(count("english", "module")).toBe(10);
    expect(count("patterns", "islet")).toBe(8);
  });

  it("labels islands by their state", () => {
    const labels = sampleMap.regions.maths.places.slice(0, 4).map(placeLabel);
    expect(labels[0]).toBe("Island 1 · Numbers and their operations · Learned");
    expect(labels[2]).toBe("Island 3 · Percentage · lesson 4 of 6 next");
    expect(labels[3]).toBe("Island 4 · Rate and speed · 3 lessons, locked");
  });

  it("keeps popups on screen", () => {
    for (const p of [...sampleMap.regions.english.places, ...sampleMap.regions.patterns.places]) {
      const at = popupPosition(p, p.hit);
      expect(at.x).toBeGreaterThanOrEqual(20);
      expect(at.x + 280).toBeLessThanOrEqual(1280);
      expect(at.y).toBeGreaterThanOrEqual(90);
      expect(at.y).toBeLessThanOrEqual(570);
    }
  });
});
