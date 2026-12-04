"use client";

import { ISLANDS, MODULES } from "../../course";
import { GAT_DAILY_MINUTES, GAT_DAILY_NAME } from "../../lib/gat-curriculum-data";
import { englishModule, lessonWritten } from "../../lib/english-index";
import type { MapProgress } from "../../types";
import { practiceCount } from "../../content/course-summary";

/* Today's plan logic (decided 3 Nov 2026, from the RevisionDojo research): the single next step and a few "also today"
 * steps. Since the critique of 8 Nov 2026 the home map shows no Today strip or card: the one gold Continue lives in
 * the Up next card, with Review and Today's 5 as a quiet "After this" line under it (the app shell builds that).
 * These helpers stay (the routes test checks every target they make). In the app the plan comes from the progress and
 * review APIs. */

export interface TodayStep { label: string; sub: string; target: string; minutes: number }
export interface TodayPlan { main: TodayStep; also: TodayStep[] }

/** The next step on the maths map (the main subject), then English, Today's 5 GAT puzzles, words and Review. */
export function todayPlan(p: MapProgress, tryAgainDue: number): TodayPlan {
  const i = p.maths.island, isl = ISLANDS[i];
  let main: TodayStep;
  if (!isl) main = { label: "Final readiness check", sub: "Every island done. See how ready you are for the test.", target: "final-check", minutes: 60 };
  else if (p.maths.lessonsDone < isl.lessons.length) {
    const k = p.maths.lessonsDone;
    main = { label: isl.lessons[k]!, sub: `Maths · Island ${isl.n} ${isl.code} · lesson ${k + 1} of ${isl.lessons.length} · lesson, then ${practiceCount(i, k) ?? 9} practice questions`, target: `lesson:${isl.key}:${k}`, minutes: 25 };
  } else main = { label: `${isl.code} checkpoint`, sub: `Maths · Island ${isl.n} · every lesson done. Pass it to sail on.`, target: `checkpoint:${isl.key}`, minutes: 20 };
  const also: TodayStep[] = [];
  if (tryAgainDue > 0) also.push({ label: `Review (${tryAgainDue})`, sub: `${tryAgainDue} to review today`, target: "review", minutes: Math.max(3, tryAgainDue * 2) });
  const m = MODULES[p.english.module];
  /* only a lesson that is written (QA T4-19: E1.2 is still being written) */
  const written = (() => { const cm = m && englishModule(m.code), l = cm?.lessons.find((x) => x.position === p.english.lesson); return !!l && lessonWritten(l.stable_key); })();
  if (m && p.english.lesson <= m.lessons && written) also.push({ label: `English ${m.code}.${p.english.lesson}`, sub: m.title, target: `english-lesson:${m.code}:${p.english.lesson}`, minutes: 20 });
  if (!p.gat.dailyDone) also.push({ label: GAT_DAILY_NAME, sub: "GAT · practice puzzles", target: "gat-daily", minutes: GAT_DAILY_MINUTES });
  if (p.english.wordsDue > 0) also.push({ label: `Word review (${p.english.wordsDue})`, sub: "Word chest", target: "words-review", minutes: Math.max(1, Math.ceil((p.english.wordsDue * 45) / 60)) });
  return { main, also: also.slice(0, 3) };
}

/** The steps from a study plan the student made, as a Today plan: the lesson step leads, the rest follow. */
export function fromStudyPlan(steps: { label: string; sub: string; target: string }[]): TodayPlan | null {
  if (!steps.length) return null;
  const mins = (sub: string, d: number) => +(/about (\d+) min/.exec(sub)?.[1] ?? d);
  const all = steps.map((s) => ({ label: s.label, sub: s.sub, target: s.target, minutes: mins(s.sub, /^(lesson|retry|practise|checkpoint)/.test(s.target) ? 25 : 10) }));
  const i = Math.max(0, all.findIndex((s) => /^(lesson|retry|practise|checkpoint|final-check)/.test(s.target)));
  return { main: all[i]!, also: all.filter((_, k) => k !== i).slice(0, 3) };
}
