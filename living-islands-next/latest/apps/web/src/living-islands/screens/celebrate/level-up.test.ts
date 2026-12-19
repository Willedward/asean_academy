import { describe, expect, it } from "vitest";

import { STAGE_INFO, stageForLevel } from "../../art/hornbill-art";
import { levelUpText, stageIndex } from "./level-up";

/* phase 35 (G4): the level-up card's words come from the stage data, so they always match the bird */
describe("levelUpText", () => {
  it("uses the same stage table as the hornbill drawing", () => {
    for (let lv = 1; lv <= 25; lv++) expect(stageIndex(lv)).toBe(stageForLevel(lv));
  });

  it("names the rank of the stage the level is in", () => {
    for (let lv = 1; lv <= 25; lv++) {
      const t = levelUpText(lv, "explorer", "Kiki");
      expect(t.sub).toContain(STAGE_INFO[stageForLevel(lv)].rank);
    }
  });

  it("Explorer: a new stage says the hornbill grew; other levels say the level", () => {
    const grew = levelUpText(10, "explorer", "Kiki");
    expect(grew.newStage).toBe(true);
    expect(grew.title).toBe("Your hornbill grew!");
    expect(grew.sub).toBe("Kiki is now a juvenile. New rank: Shortlisted");
    expect(levelUpText(15, "explorer", "Kiki").sub).toContain("now an adult");
    const small = levelUpText(8, "explorer", "Kiki");
    expect(small).toMatchObject({ newStage: false, full: true, title: "Level 8" });
  });

  it("Focus: the plain headline, and only a new stage gets the full card", () => {
    expect(levelUpText(8, "focus", "Kiki")).toMatchObject({ title: "Level 8 reached", full: false, toast: "Level 8 reached. Rank: Test-taker." });
    expect(levelUpText(10, "focus", "Kiki")).toMatchObject({ title: "Level 10 reached", full: true, sub: "New rank: Shortlisted" });
  });

  it("Level 1 is not a new stage", () => {
    expect(levelUpText(1, "focus", "Kiki").newStage).toBe(false);
  });

  it("adds no em dashes", () => {
    for (const look of ["explorer", "focus"] as const) for (let lv = 1; lv <= 22; lv++) expect(JSON.stringify(levelUpText(lv, look, "Kiki"))).not.toMatch(/—/);
  });
});
