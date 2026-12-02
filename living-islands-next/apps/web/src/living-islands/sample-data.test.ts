import { describe, expect, it } from "vitest";

import { pickReview, sampleChest } from "./lib/words";
import { SAMPLE_CHEST_COUNTS, sampleProgress } from "./sample-data";

/* perf P-02: sample-data.ts writes the chest counts out so the map doesn't import the English course. */
describe("sample data", () => {
  it("has the sample Word chest's real counts", () => {
    const chest = sampleChest();
    expect(SAMPLE_CHEST_COUNTS).toEqual({ met: chest.length, due: pickReview(chest, Infinity).length });
    expect(sampleProgress.english.wordsMet).toBe(chest.length);
  });
});
