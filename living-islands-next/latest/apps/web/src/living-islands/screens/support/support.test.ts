import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { words } from "../parent/parent-data";
import { HelpParent } from "./help-parent";
import { HelpStudent } from "./help-student";
import { NeedHelpCard } from "./need-help-card";
import { PrivacyTerms } from "./privacy-terms";
import { PARENT_FAQ, STUDENT_FAQ } from "./support-copy";
import { WHATSAPP_NUMBER, isPlaceholder, waHref } from "./support-config";
import { SUPPORT_DEMOS, SUPPORT_EXTRAS } from "../../preview/extra/support";

const noop = () => {};
const all = (s: string, words: string[]) => words.every((x) => s.includes(x));

/* Smoke renders for the help and privacy pages (23 Dec 2026), plus the rules the copy must keep. */
describe("support screens", () => {
  it("the parent help page, Bahasa first and English", () => {
    const id = renderToString(createElement(HelpParent, { onClose: noop, onAction: noop }));
    expect(all(id, ["Hubungi kami", "WhatsApp", "Laporkan masalah", WHATSAPP_NUMBER])).toBe(true);
    const en = renderToString(createElement(HelpParent, { lang: "en", start: "pay", onClose: noop, onAction: noop }));
    expect(all(en, ["Talk to us", "Common questions", "Report a problem", "What happens after you write"])).toBe(true);
  });
  it("the student help page, calm study look", () => {
    const m = renderToString(createElement(HelpStudent, { onClose: noop, onAction: noop }));
    expect(all(m, ["Talk to us", 'data-calm', 'data-ui="study"', "Report a problem"])).toBe(true);
  });
  it("the Need help? card", () => {
    for (const lang of ["en", "id"] as const) {
      const m = renderToString(createElement(NeedHelpCard, { w: words(lang), about: "pay", onOpen: noop }));
      expect(m).toContain(lang === "en" ? "Need help?" : "Butuh bantuan?");
    }
  });
  it("privacy and terms: the notice we wrote, and terms marked SAMPLE", () => {
    const p = renderToString(createElement(PrivacyTerms, { lang: "en", onClose: noop }));
    expect(all(p, ["Privacy notice", "privacy@nextscholar.id"])).toBe(true);
    const t = renderToString(createElement(PrivacyTerms, { tab: "terms", lang: "id", onClose: noop }));
    expect(all(t, ["CONTOH", "Ketentuan masa beta"])).toBe(true);
  });
  it("8 questions each; essays by AI; no em dashes; no ranks or odds", () => {
    expect(PARENT_FAQ).toHaveLength(8);
    expect(STUDENT_FAQ).toHaveLength(8);
    const text = JSON.stringify([PARENT_FAQ, STUDENT_FAQ]);
    expect(text).not.toMatch(/\u2014/);
    expect(text).not.toMatch(/\b(rank|odds|chance of)\b/i);
    expect(text).not.toMatch(/(tutor|teacher|person|founder)s? (marks|mark|reads your essay)/i);
    for (const f of PARENT_FAQ) { expect(f.q[1]).not.toBe(""); expect(f.a[1]).not.toBe(""); }
  });
  it("the WhatsApp number stays a placeholder until set, and opens nothing", () => {
    expect(isPlaceholder(WHATSAPP_NUMBER)).toBe(true);
    expect(waHref("hi")).toBeNull();
    expect(waHref("hi there", "+62 812 3456 7890")).toBe("https://wa.me/6281234567890?text=hi%20there");
  });
  it("every demo target has a screen", () => {
    for (const d of SUPPORT_DEMOS) for (const [, target] of d.items) expect(SUPPORT_EXTRAS[target.split(":")[0]!], target).toBeDefined();
  });
});
