import { describe, expect, it } from "vitest";

import { reviewQueueQuery } from "./review-queue";

describe("reviewQueueQuery", () => {
  it("is empty for the default active queue", () => {
    expect(reviewQueueQuery()).toBe("");
    expect(reviewQueueQuery({})).toBe("");
  });

  it("uses the API's parameter names and encodes values", () => {
    expect(
      reviewQueueQuery({
        courseKey: "g3-sec1-math",
        state: "cleared",
        cursor: "abc_DEF-123",
        limit: 20,
      }),
    ).toBe("?course_key=g3-sec1-math&state=cleared&cursor=abc_DEF-123&limit=20");
    expect(reviewQueueQuery({ cursor: "a b&c" })).toBe("?cursor=a+b%26c");
  });
});
