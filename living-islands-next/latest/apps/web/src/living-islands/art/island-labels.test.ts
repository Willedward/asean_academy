import { describe, expect, it } from "vitest";

import { MATHS_ISLAND_LABELS } from "./island-labels";
import { MATHS_ISLAND_ART } from "./region-art";

describe("island labels (F-086)", () => {
  it("match the island drawings, in order", () => {
    expect([...MATHS_ISLAND_LABELS]).toEqual(MATHS_ISLAND_ART.map((a) => a.label));
  });
});
