import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { InterestPage } from "./misc/interest-page";
import { LessonScreen } from "./lesson-screen";
import { lessonAt } from "../content/sample-course";

/* Audit F-068 (2 Dec 2026): smoke renders. A screen that throws while rendering fails here, not only in screenshots.
 * Rendered to a string on the server (no jsdom), which is also what Next.js does on first load. */
describe("smoke renders", () => {
  it("the landing page, in English and Bahasa", () => {
    for (const lang of ["en", "id"] as const) {
      const m = renderToString(createElement(InterestPage, { lang, onClose: () => {} }));
      expect(m.length, lang).toBeGreaterThan(2000);
      expect(m).toContain("NextScholar");
    }
  });
  it("a Level 1 maths lesson", () => {
    const lesson = lessonAt(0, 0);
    expect(lesson).not.toBeNull();
    const m = renderToString(createElement(LessonScreen, {
      lesson, position: 1, count: 4, plannedTitle: lesson!.title, islandLabel: "Island 1", stage: 2,
      onBack: () => {}, onPractice: () => {}, onSkip: () => {},
    }));
    expect(m).toContain(lesson!.title.replace(/&/g, "&amp;"));
  });
  it("a lesson with the lesson chat, and no scripted tutor", () => {
    const lesson = lessonAt(0, 0);
    const m = renderToString(createElement(LessonScreen, {
      lesson, position: 1, count: 4, plannedTitle: lesson!.title, islandLabel: "Island 1", stage: 2,
      onBack: () => {}, onPractice: () => {}, lessonTutor: () => null,
    }));
    expect(m).toContain("Ask about this lesson");
    expect(m).not.toContain(">AI tutor<");
    const preview = renderToString(createElement(LessonScreen, {
      lesson, position: 1, count: 4, plannedTitle: lesson!.title, islandLabel: "Island 1", stage: 2,
      onBack: () => {}, onPractice: () => {},
    }));
    expect(preview).not.toContain("Ask about this lesson");
  });
  it("a lesson that isn't written yet", () => {
    const m = renderToString(createElement(LessonScreen, {
      lesson: null, position: 3, count: 4, plannedTitle: "Ratio tables", islandLabel: "Island 9", stage: 2,
      onBack: () => {}, onPractice: () => {}, onSkip: () => {},
    }));
    expect(m).toContain("Ratio tables");
  });
});
