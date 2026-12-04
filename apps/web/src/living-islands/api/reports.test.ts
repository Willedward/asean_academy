import { describe, expect, it } from "vitest";

import { reportFromApi, reportWhen, type ApiQuestionReport } from "./reports";

const now = new Date(2026, 11, 10, 12, 0, 0);
const ago = (days: number) => new Date(2026, 11, 10 - days, 9, 0, 0).toISOString();

describe("question reports", () => {
  it("says when a report was sent in plain words", () => {
    expect(reportWhen(new Date(now.getTime() - 30_000).toISOString(), now)).toBe("just now");
    expect(reportWhen(ago(0), now)).toBe("today");
    expect(reportWhen(ago(1), now)).toBe("yesterday");
    expect(reportWhen(ago(3), now)).toBe("3 days ago");
    expect(reportWhen(ago(20), now)).toBe("20 November 2026");
    expect(reportWhen("nonsense", now)).toBe("");
  });
  it("keeps the API's title, status and reply", () => {
    const r = { report_id: "r1", question_key: "n1-l1-001", question_revision: 2, question_title: "Primes", category: "possible_error", comment: "Looks wrong", status: "in_review", created_at: ago(1), updated_at: ago(0) } as ApiQuestionReport;
    expect(reportFromApi(r, now)).toEqual({ report_id: "r1", question_key: "n1-l1-001", question_title: "Primes", category: "possible_error", comment: "Looks wrong", status: "in_review", resolution: null, when: "yesterday" });
  });
});
