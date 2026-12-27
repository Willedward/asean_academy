import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Messages, QuietHoursParent, Reminders } from "./messages";
import { PracticeSettingsPage } from "./settings-section";
import { ShortTest } from "./short-test";
import { TryoutPage } from "./tryout";
import { PHASES } from "./tryout-rules";

const p = { onClose: () => {}, onAction: () => {} };
/* Smoke renders (like screens/smoke-render.test.ts): each screen renders on the server without throwing, has the Calm
 * study root, and no em dashes or ranks in what it shows. */
const ok = (html: string) => {
  expect(html).toContain('data-ui="study"');
  expect(html).toContain("data-calm");
  expect(html).not.toContain("\u2014");
  expect(html).not.toMatch(/percentile|\branked\b|\brank \d|top \d+%/i);
};

describe("practice tools render", () => {
  it("Build a short test, every part, and the sample result", () => {
    for (const arg of [undefined, "maths", "english", "gat", "results"]) {
      const html = renderToString(createElement(ShortTest, { ...p, arg }));
      ok(html);
      expect(html).toContain(arg === "results" ? "Short test done" : "Build a short test");
    }
  });
  it("Messages, Reminders and settings", () => {
    ok(renderToString(createElement(Messages, p)));
    const r = renderToString(createElement(Reminders, p));
    ok(r);
    expect(r).toContain("Set by Rahma, your parent");
    ok(renderToString(createElement(PracticeSettingsPage, p)));
    expect(renderToString(createElement(QuietHoursParent, p))).toContain("Quiet hours for Dimas");
  });
  it("the tryout in every state", () => {
    for (const arg of [undefined, ...PHASES]) ok(renderToString(createElement(TryoutPage, { ...p, arg })));
  });
});
