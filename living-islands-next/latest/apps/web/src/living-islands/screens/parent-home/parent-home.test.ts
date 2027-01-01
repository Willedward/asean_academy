import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { words } from "../parent/parent-data";
import { ParentHome } from "./parent-home";
import {
  PRICES, SAMPLE_CHILDREN, SAMPLE_REQUESTS, covered, dayText, lastDay, payTarget, planFor, planOf, rp, waiting,
} from "./parent-home-data";

const w = words("en"), wi = words("id");

describe("parent home rules", () => {
  it("prices and pay targets", () => {
    expect(rp(PRICES.practice.monthly)).toBe("Rp 299.000");
    expect(payTarget("practice_tutor")).toBe("pay:practice_tutor");
    expect(payTarget("practice", "until_test")).toBe("pay:practice:until_test");
    expect(planFor("tutor")).toBe("practice_tutor");
    expect(planFor("checkpoint")).toBe("practice");
  });
  it("which plan covers which request", () => {
    const [dimas, alya] = SAMPLE_CHILDREN;
    expect(planOf(dimas!.access)).toBe("practice_tutor");
    expect(covered(dimas!.access, "checkpoint")).toBe(true);
    expect(covered(dimas!.access, "tutor")).toBe(true);
    const practice = { ...dimas!.access, plan_label: "Practice" };
    expect(covered(practice, "checkpoint")).toBe(true);
    expect(covered(practice, "tutor")).toBe(false);
    expect(planOf(alya!.access)).toBeNull();
    expect(covered(alya!.access, "lesson")).toBe(false);
  });
  it("open requests first, newest first, done ones gone", () => {
    const list = waiting([...SAMPLE_REQUESTS, { id: "x", student_id: "stu_alya", feature: "gat", sent_at: "2026-11-09T08:00", status: "later" }, { id: "y", student_id: "stu_alya", feature: "mocks", sent_at: "2026-11-09T09:00", status: "done" }]);
    expect(list.map((r) => r.id)).toEqual(["r1", "r2", "x"]);
  });
  it("dates", () => {
    expect(dayText("2026-11-08T19:40", w)).toBe("Sun 8 Nov");
    expect(dayText("2026-11-08", wi)).toBe("Min 8 Nov");
    expect(lastDay("2026-12-03", w)).toBe("2 December 2026");
  });
});

describe("parent home smoke renders", () => {
  const render = (view: "sign-in" | "home" | "request", lang: "en" | "id", oneChild = false) =>
    renderToString(createElement(ParentHome, { view, lang, oneChild, onClose: () => {}, onAction: () => {} }));
  it("sign-in, home and request, in both languages", () => {
    for (const lang of ["en", "id"] as const) {
      expect(render("sign-in", lang)).toContain("type=\"email\"");
      const home = render("home", lang);
      expect(home).toContain("data-parent-home");
      expect(home).toContain("data-child-picker");
      expect(home).toContain("data-parent-requests");
      expect(home).toContain("data-help-slot");
      const req = render("request", lang);
      expect(req).toContain("Rp 549.000");
      expect(req).toContain("pay:practice_tutor");
    }
  });
  it("one child: no picker", () => {
    expect(render("home", "en", true)).not.toContain("data-child-picker");
  });
  it("no switch for AI essay feedback, no person marking", () => {
    for (const view of ["home", "request"] as const) for (const lang of ["en", "id"] as const) {
      const m = render(view, lang).toLowerCase();
      expect(m).not.toMatch(/essay feedback switch|marked by (a|our) (teacher|tutor|mentor)|dinilai oleh (guru|mentor)/);
      expect(m).not.toContain("—");
    }
  });
});

describe("the sample Dimas matches the rest of the preview (glitch check 25 Dec)", () => {
  it("same plan, payment and last day as billing, same lessons as his Me page", async () => {
    const { SAMPLE_CHILDREN } = await import("./parent-home-data");
    const { planStore } = await import("../../billing/plan-store");
    const { mathsCounts, mathsData } = await import("../pages/me/data");
    const { sampleProgress } = await import("../../sample-data");
    const { samplePlayer } = await import("../../sample-player");
    const dimas = SAMPLE_CHILDREN[0]!, plan = planStore.get(), paid = plan.payments[0]!;
    expect(dimas.access.latest_payment_reference).toBe(paid.ref);
    expect(lastDay(dimas.access.ends_at!, words("en"))).toBe("26 November 2026");
    expect(dimas.access.plan_label).toBe("Practice + AI Tutor");
    expect(dimas.progress.lessons_learned).toBe(mathsCounts(mathsData(sampleProgress, samplePlayer)).prof);
  });
});
