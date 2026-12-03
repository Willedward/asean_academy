import { describe, expect, it } from "vitest";

import { defaultLook, lookCopy, lookFor } from "./look";

describe("phase 35: Explorer and Focus looks", () => {
  it("defaults from the track: Sec 1 Explorer, Sec 3 Focus", () => {
    expect(defaultLook("sec1")).toBe("explorer");
    expect(defaultLook("sec3")).toBe("focus");
  });
  it("a picked look wins over the track", () => {
    expect(lookFor({ track: "sec1", look: "focus" })).toBe("focus");
    expect(lookFor({ track: "sec3", look: "explorer" })).toBe("explorer");
    expect(lookFor({ track: "sec3" })).toBe("focus");
  });
  it("Focus words are plain and coach-like (plan section 4.6)", () => {
    expect(lookCopy("focus").practiseTitle).toBe("Review");
    expect(lookCopy("focus").dueLine(5)).toBe("5 questions due today");
    expect(lookCopy("focus").hornbillGrew(8)).toBe("Level 8 reached");
    expect(lookCopy("explorer").dueLine(1)).toBe("1 question is back today");
  });
  it("no em dashes in any look's words", () => {
    for (const l of ["explorer", "focus"] as const) {
      const c = lookCopy(l);
      const all = [c.practiseTitle, c.practiseSub, c.dueLine(2), c.startReview(10), c.hornbillGrew(3), c.onARoll(12), c.streakUnit].join(" ");
      expect(all).not.toMatch(/—/);
    }
  });
});
