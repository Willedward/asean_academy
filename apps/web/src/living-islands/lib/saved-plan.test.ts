import { describe, expect, it } from "vitest";

import { parseSavedPlan } from "./saved-plan";

const days = [true, false, true, false, true, false, false];
const good = { version: 1, learner: "a", days, mix: "maths" };

describe("parseSavedPlan", () => {
  it("restores this learner's own days and mix", () => {
    expect(parseSavedPlan(JSON.stringify(good), "a")).toEqual({ days, mix: "maths", set: true });
  });
  it("never gives one learner another learner's plan", () => {
    expect(parseSavedPlan(JSON.stringify(good), "b")).toBeNull();
  });
  it.each([
    ["nothing saved", null],
    ["not JSON", "{oops"],
    ["JSON that is not an object", "null"],
    ["another version", JSON.stringify({ ...good, version: 2 })],
    ["too few days in the list", JSON.stringify({ ...good, days: days.slice(1) })],
    ["days that are not yes or no", JSON.stringify({ ...good, days: days.map(String) })],
    ["fewer than 3 study days", JSON.stringify({ ...good, days: [true, true, false, false, false, false, false] })],
    ["an unknown mix", JSON.stringify({ ...good, mix: "gat" })],
  ])("ignores %s", (_, raw) => {
    expect(parseSavedPlan(raw, "a")).toBeNull();
  });
});
