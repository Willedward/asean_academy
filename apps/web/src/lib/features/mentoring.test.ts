import { describe, expect, it } from "vitest";

import { mentoringEnabled } from "./mentoring";

describe("mentoringEnabled", () => {
  it("is off unless switched on", () => {
    expect(mentoringEnabled({})).toBe(false);
    expect(mentoringEnabled({ ASEAN_ACADEMY_MENTORING_ENABLED: "false" })).toBe(false);
    expect(mentoringEnabled({ ASEAN_ACADEMY_MENTORING_ENABLED: " TRUE " })).toBe(true);
  });
});
