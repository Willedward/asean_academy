import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { SESSION_CHANGE_VIEWS, SessionChanges } from "../tutoring/session-changes";
import { UpdateSender } from "./update-sender";
import { WeeklyNumbers } from "./weekly-numbers";

/* 23 Dec 2026: the parent update sender, weekly numbers and session changes render without throwing. */
describe("team and session-change screens render", () => {
  it("parent updates, the list and one family", () => {
    expect(renderToString(createElement(UpdateSender, { onClose: () => {} }))).toContain("Parent updates");
    const one = renderToString(createElement(UpdateSender, { start: "tiara", onClose: () => {} }));
    expect(one).toContain("Ibu Lestari");
  });
  it("weekly numbers, the latest and the first week", () => {
    expect(renderToString(createElement(WeeklyNumbers, { onClose: () => {} }))).toContain("this week");
    expect(renderToString(createElement(WeeklyNumbers, { week: 0, onClose: () => {} }))).toContain("23 Nov");
  });
  it("every session-change state, in both languages", () => {
    for (const view of SESSION_CHANGE_VIEWS) for (const lang of ["en", "id"] as const) {
      const m = renderToString(createElement(SessionChanges, { view, lang, onClose: () => {} }));
      expect(m.length, `${view} ${lang}`).toBeGreaterThan(1500);
    }
    expect(renderToString(createElement(SessionChanges, { view: "no-show", onClose: () => {} }))).toContain("The mentor hasn&#x27;t come");
    expect(renderToString(createElement(SessionChanges, { view: "used-up", onClose: () => {} }))).toContain("All 8 sessions are booked or done.");
    expect(renderToString(createElement(SessionChanges, { view: "ended", onClose: () => {} }))).toContain("weren&#x27;t booked in time");
    expect(renderToString(createElement(SessionChanges, { view: "late", lang: "id", onClose: () => {} }))).toContain("Kurang dari 24 jam lagi");
  });
});
