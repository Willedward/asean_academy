import { createElement, type ReactElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AfterTest } from "./after-test";
import { BusyWeeks } from "./busy-weeks";
import { PlanStates } from "./plan-states";
import { RecapScreen } from "./recap";
import { TestHome } from "./test-home";
import { WelcomeBack } from "./welcome-back";

const nav = { onBack: () => {}, onAction: () => undefined };
const SCREENS: [string, ReactElement, string][] = [
  ["busy step", createElement(BusyWeeks, { view: "step", ...nav }), "Ramadan"],
  ["busy weeks", createElement(BusyWeeks, { view: "weeks", ...nav }), "Review only"],
  ["test week", createElement(TestHome, { view: "week", stage: 2, ...nav }), "this week"],
  ["test tomorrow", createElement(TestHome, { view: "tomorrow", stage: 2, ...nav }), "Pack your bag"],
  ["after", createElement(AfterTest, nav), "What happens next"],
  ["missed", createElement(PlanStates, { view: "missed", ...nav }), "You missed 3 days"],
  ["passed", createElement(PlanStates, { view: "passed", ...nav }), "has passed"],
  ["back", createElement(WelcomeBack, { stage: 2, ...nav }), "You missed 9 days"],
  ["recap", createElement(RecapScreen, { view: "card", ...nav }), "longest streak"],
  ["certificate", createElement(RecapScreen, { view: "certificate", ...nav }), "Certificate of effort"],
];

describe("test season screens", () => {
  for (const [name, el, has] of SCREENS) it(`${name} renders calm, with plain copy`, () => {
    const m = renderToString(el);
    expect(m).toContain(has);
    expect(m).toContain('data-ui="study"');
    expect(m).toContain("data-calm");
    expect(m).not.toMatch(/—|percentile|\brank|chance of passing|odds/i);
  });
  it("marks the unsure dates as approximate", () => {
    expect(renderToString(createElement(BusyWeeks, { view: "step", ...nav })).match(/Dates approximate/g)?.length).toBe(3);
  });
});
