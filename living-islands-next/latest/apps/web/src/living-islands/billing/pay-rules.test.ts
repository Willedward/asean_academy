import { afterEach, describe, expect, it } from "vitest";

import {
  PRICES, accessEnd, accessPhase, amountDigits, askParentMessage, betaPhase, checkImage, checkLinkCode, codeOf, hoursLeft, makeLinkCode,
  makeReference, normaliseLinkCode, payProblems, rp, sampleCode, splitAmount, statusLink, upgradeQuote, withCode, type PayForm,
} from "./pay-rules";
import { planStore } from "./plan-store";

const TUE = new Date(2026, 10, 3);
afterEach(() => planStore.reset());

describe("William's prices", () => {
  it("match his plans page of 16 Dec 2026", () => {
    expect(PRICES).toEqual({ practice: { monthly: 299_000, until_test: 996_000, perMonth: 249_000 }, practice_tutor: { monthly: 549_000, until_test: 1_900_000, perMonth: 475_000 } });
    expect(rp(299_047)).toBe("Rp 299.047");
    expect(amountDigits(299_047)).toBe("299047");
  });
});

describe("the unique amount", () => {
  it("adds a 3-digit code from 1 to 999", () => {
    expect(withCode(299_000, 47)).toBe(299_047);
    expect(codeOf(299_047, 299_000)).toBe(47);
    expect(() => withCode(299_000, 0)).toThrow();
    expect(() => withCode(299_000, 1000)).toThrow();
    for (const s of ["a", "b", "practice-monthly", "x".repeat(40)]) { const c = sampleCode(s); expect(c).toBeGreaterThanOrEqual(1); expect(c).toBeLessThanOrEqual(999); }
    expect(sampleCode("same")).toBe(sampleCode("same"));
    expect(splitAmount(299_047)).toEqual({ head: "Rp 299.", tail: "047" });
  });
});

describe("access and reminders", () => {
  it("one month ends the day before the same date next month; until the test ends on the test day", () => {
    expect(accessEnd(TUE, "monthly")).toEqual(new Date(2026, 11, 2));
    expect(accessEnd(TUE, "until_test", new Date(2027, 3, 24))).toEqual(new Date(2027, 3, 24));
  });
  it("the renewal line shows in the last 7 days, then the plan ends", () => {
    expect(accessPhase(null, TUE)).toBe("none");
    expect(accessPhase(new Date(2026, 10, 20), TUE)).toBe("active");
    expect(accessPhase(new Date(2026, 10, 9), TUE)).toBe("renew");
    expect(accessPhase(TUE, TUE)).toBe("renew");
    expect(accessPhase(new Date(2026, 10, 2), TUE)).toBe("ended");
    expect(betaPhase(null, TUE)).toBe("open");
    expect(betaPhase(new Date(2026, 10, 6), TUE)).toBe("ending");
    expect(betaPhase(new Date(2026, 10, 1), TUE)).toBe("ended");
  });
  it("an upgrade costs the difference for the time left", () => {
    expect(upgradeQuote("monthly", 30)).toBe(250_000);
    expect(upgradeQuote("monthly", 15)).toBe(125_000);
    expect(upgradeQuote("until_test", 0, 3)).toBe(3 * 226_000);
  });
});

describe("the pay form", () => {
  const ok: PayForm = { childEmail: "dimas@example.com", childEmail2: "Dimas@gmail.com ", parentName: "Rahma", whatsapp: "0812 3456 7890", birthMonth: "2013-05", privacy: true, tutor: true, screenshot: true };
  it("passes when everything is there (08 numbers accepted)", () => { expect(payProblems(ok, TUE)).toEqual([]); });
  it("lists what is missing, in order", () => {
    expect(payProblems({ ...ok, childEmail2: "other@gmail.com" }, TUE)).toEqual(["emailMatch"]);
    expect(payProblems({ ...ok, birthMonth: "2016-01" }, TUE)).toEqual(["age"]);
    expect(payProblems({ ...ok, privacy: false, tutor: false, screenshot: false }, TUE)).toEqual(["privacy", "tutor", "screenshot"]);
    expect(payProblems({ ...ok, childEmail: "nope", whatsapp: "12", parentName: " ", birthMonth: "" }, TUE)).toEqual(["email", "name", "whatsapp", "birth"]);
  });
  it("screenshots: JPEG, PNG or WebP up to 2 MB", () => {
    expect(checkImage({ type: "image/png", size: 1000 })).toBeNull();
    expect(checkImage({ type: "application/pdf", size: 1000 })).toBe("type");
    expect(checkImage({ type: "image/jpeg", size: 3 * 1024 * 1024 })).toBe("size");
  });
});

describe("references, links and link codes", () => {
  it("formats", () => {
    expect(makeReference("x")).toMatch(/^NSP-[A-Z2-9]{6}$/);
    expect(makeLinkCode("x")).toMatch(/^NS-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    expect(normaliseLinkCode(" ns 4f7k q2mx ")).toBe("NS-4F7K-Q2MX");
    expect(statusLink("abc")).toBe("nextscholar.id/pay/status#t=abc");
  });
  it("a code works once, for 24 hours, and not twice for the same child", () => {
    const c = planStore.shareCode("Sari", TUE);
    expect(checkLinkCode("", [c], [], TUE)).toEqual({ ok: false, why: "empty" });
    expect(checkLinkCode("hello", [c], [], TUE)).toEqual({ ok: false, why: "format" });
    expect(checkLinkCode("NS-AAAA-AAAA", [c], [], TUE)).toEqual({ ok: false, why: "wrong" });
    expect(checkLinkCode(c.code, [c], [], new Date(TUE.getTime() + 25 * 3_600_000))).toEqual({ ok: false, why: "expired" });
    expect(hoursLeft(c.madeAt, new Date(TUE.getTime() + 3_600_000))).toBe(23);
    expect(planStore.link(c.code.toLowerCase(), TUE)).toEqual({ ok: true, child: "Sari" });
    expect(planStore.get().linked).toEqual(["Dimas", "Sari"]);
    expect(planStore.link(c.code, TUE)).toEqual({ ok: false, why: "already" });
    const d = planStore.shareCode("Dimas", TUE);
    expect(planStore.link(d.code, TUE)).toEqual({ ok: false, why: "already" });
  });
  it("a new code stops the child's old one", () => {
    const a = planStore.shareCode("Sari", TUE), b = planStore.shareCode("Sari", new Date(TUE.getTime() + 1000));
    expect(planStore.get().codes.map((x) => x.code)).toEqual([b.code]);
    expect(a.code).not.toBe(b.code);
  });
  it("the child's message carries the pay link and email, Bahasa first, no prices", () => {
    const m = askParentMessage("id", "Dimas", "dimas@example.com");
    expect(m).toContain("nextscholar.id/pay?lang=id");
    expect(m).toContain("dimas@example.com");
    expect(m + askParentMessage("en", "Dimas", "d@g.co")).not.toMatch(/Rp|\u2014/);
  });
});
