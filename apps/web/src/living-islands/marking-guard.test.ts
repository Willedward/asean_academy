/// <reference types="node" />
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/* Audit F-02 (2 Dec 2026): marking moves to the server during the port.
 * In the preview there is no server, so screens mark in the browser from bundled copies of the banks, and every
 * answer ships to the browser. In the app each screen sends the student's answer to the API, which already marks on
 * the server (POST /attempts, diagnostic responses and submit, English attempts and checkpoint attempts, mock and GAT
 * sessions), and the bundled banks are deleted (docs/plan/platform/LIVING_ISLANDS_PORTING_PLAN_2026_12.md).
 *
 * This list is every file that still reads answers or a bundled bank. It may only shrink: remove a file from it when
 * its screen marks through the API. It must be empty before any real student uses the app. Adding a file fails. */
const BROWSER_MARKING_TO_REMOVE = [
  "content/course-summary.ts",
  "content/maths-bank.ts",
  "content/protected.ts",
  "content/sample-course.ts",
  "content/types.ts",
  "lib/answer-check.ts",
  "lib/english-course.ts",
  "lib/english-index.ts",
  "lib/gat-describe.ts",
  "lib/gatgen.ts",
  "screens/checkpoint-screen.tsx",
  "screens/english/english-marking.ts",
  "screens/english/english-question.tsx",
  "screens/english/essay-content.ts",
  "screens/gat/gat-lesson.tsx",
  "screens/gat/gat-question.tsx",
  "screens/gat/gat-screen.tsx",
  "screens/gat/gat-state.ts",
  "screens/gat/gat-views.tsx",
  "screens/gat/puzzle.tsx",
  "screens/group/group-rules.ts",
  "screens/league/league-rules.ts",
  "screens/league/use-league-earn.ts",
  "screens/mocks/english-mock.tsx",
  "screens/mocks/maths-mock.tsx",
  "screens/pages/me/data.ts",
  "screens/review/recheck-quiz.tsx",
  "screens/review/review-data.ts",
  /* port slice 5: the preview's bundled readiness forms, split out of readiness-data.ts so the app's readiness
     routes never load them. The app does not import this file; it comes off when the preview stops needing it. */
  "screens/start/readiness-sample.ts",
  "screens/tutor-source.ts",
];

/* Files that read only the server's verdict on an attempt (AttemptResponse.correct; for GAT practice the feedback the
 * server sends after the answer), never an answer. They match the
 * pattern below by name only; each must stay free of answer fields and bundled banks. */
const SERVER_VERDICT_READERS = [
  "api/use-practice-session.ts", "api/gat.ts", "screens/gat/gat-practice-live.tsx",
  /* Words (19 Dec 2026): shows the server's verdict and correct_answer after each word is answered */
  "screens/english/words-live.tsx",
];

const ANSWERS = /canonical_answer|canonicalAnswer|accepted_answers|acceptedAnswers|answerIndex|answerCell|correctIndex|"correct"|\.correct\b|(maths-bank|english-course|sample-course|sample-diagnostic|reserve-questions)\.json/;

const here = resolve(__dirname);
const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  if (statSync(p).isDirectory()) return n === "node_modules" || n === "preview" ? [] : walk(p);
  return [p];
});

describe("browser marking is burned down, never added (F-02)", () => {
  const found = walk(here)
    .filter((p) => /\.(ts|tsx)$/.test(p) && !/\.test\.tsx?$/.test(p)) /* tests never ship to the browser */
    .filter((p) => ANSWERS.test(readFileSync(p, "utf8")))
    .map((p) => relative(here, p).split("\\").join("/"))
    .sort();

  it("no new file reads answers or a bundled bank", () => {
    const added = found.filter((f) => !BROWSER_MARKING_TO_REMOVE.includes(f) && !SERVER_VERDICT_READERS.includes(f));
    expect(added, "mark through the API instead (see the comment at the top of this file)").toEqual([]);
  });
  it("server-verdict readers never touch answer fields or a bundled bank", () => {
    const strict = /canonical_answer|canonicalAnswer|accepted_answers|acceptedAnswers|answerIndex|answerCell|correctIndex|(maths-bank|english-course|sample-course|sample-diagnostic|reserve-questions)\.json|answer-check/;
    for (const f of SERVER_VERDICT_READERS) expect(strict.test(readFileSync(join(here, f), "utf8")), f).toBe(false);
  });
  it("the list is kept current: files that no longer read answers come off it", () => {
    const stale = BROWSER_MARKING_TO_REMOVE.filter((f) => !found.includes(f));
    expect(stale, "remove these from BROWSER_MARKING_TO_REMOVE").toEqual([]);
  });
});
