import { describe, expect, it } from "vitest";

import { ISLAND_SCENES } from "../art/island-art";
import { ISLANDS } from "../course";
import { sampleMap } from "../sample-data";
import { arrivalLine, islandProgress } from "./island-view";

const isl = (i: number) => { const p = sampleMap.regions.maths.places[i]!; if (p.kind !== "island") throw new Error("not an island"); return p.island; };

describe("island view", () => {
  it("has a scene for every island, with one stop per lesson", () => {
    expect(ISLAND_SCENES).toHaveLength(ISLANDS.length);
    ISLANDS.forEach((x, i) => expect(ISLAND_SCENES[i]!.stops).toHaveLength(x.lessons.length));
  });
  it("shows the current island at the right lesson", () => {
    expect(islandProgress(isl(2))).toEqual({ done: 3, allDone: false, cp: "lock" });
    expect(arrivalLine(isl(2))).toBe("Lesson 4: Percentage increase and decrease.");
    expect(islandProgress(isl(0))).toEqual({ done: 7, allDone: true, cp: "done" });
    expect(arrivalLine(isl(0))).toBe("Island 1 is done. Practise any lesson you like.");
  });
  it("opens the checkpoint at once on a staff island (the server's unlock_all)", () => {
    const ahead = { ...isl(5), state: "open" as const, allOpen: true, lessonsDone: undefined };
    expect(islandProgress(ahead)).toEqual({ done: 0, allDone: false, cp: "open" });
    expect(islandProgress({ ...isl(2), allOpen: true })).toEqual({ done: 3, allDone: false, cp: "open" });
    expect(arrivalLine(ahead)).toBe(`Staff view: every lesson on Island ${ahead.n} is open.`);
  });
});
