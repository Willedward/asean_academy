import { describe, expect, it } from "vitest";

import { mockResume, resumeLine } from "./mock-resume";

describe("mock resume", () => {
  it("keeps a run left part way until it is cleared", () => {
    mockResume.save("english", { n: 2, left: 600 });
    expect(mockResume.get<{ n: number }>("english")?.n).toBe(2);
    expect(mockResume.get("maths:sec1")).toBeUndefined();
    mockResume.clear("english");
    expect(mockResume.get("english")).toBeUndefined();
  });
  it("says where the student stopped", () => {
    expect(resumeLine(2, 11, "1:12:40")).toBe("You stopped at question 3 of 11 with 1:12:40 left. Your answers are saved.");
  });
});
