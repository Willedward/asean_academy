/* ------------------------------------------------------------------------------------------------
 * Me, Plan and the streak page from the learning API (port slice 6, 3 Dec 2026). Pure: no React, no fetching.
 * mathsDataFromApi builds the Me page's MathsData (screens/pages/me/data.ts) from GET /progress and the learning
 * home, so the Progress tab shows the learner's own lessons, checkpoints, reviews and next step. The calendar
 * helpers turn the server's practice days into the week row and the month calendar.
 * ---------------------------------------------------------------------------------------------- */
import type { components } from "@/lib/api/schema";

import { ISLANDS } from "../course";
import { mathsTally } from "../maths-tally";
import type { MapProgress } from "../api-types";
import type { CheckpointRow, LessonRow, MathsData, NextAction } from "../screens/pages/me/data";
import type { LearningHome, LiveIsland } from "./maths-map";
import { daysBetween } from "./calendar";

export * from "./calendar";

export type ApiProgress = components["schemas"]["ProgressResponse"];
export type ApiPracticeDays = components["schemas"]["PracticeDaysResponse"];
export type ApiPreferences = components["schemas"]["LearnerPreferencesResponse"];

/** Where a lesson sits on the map: island index and lesson index on it. */
function placeOf(islands: LiveIsland[], lessonKey: string | null | undefined): { island: number; k: number } | null {
  if (!lessonKey) return null;
  for (const isl of islands) {
    const k = isl.lessons.findIndex((l) => l.key === lessonKey);
    if (k >= 0) return { island: isl.index, k };
  }
  return null;
}

/** An instant as its calendar day in a timezone, YYYY-MM-DD. */
export function localDay(instant: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(instant));
}

/** "today", "tomorrow" or "in 3 days" for the next review, or null when nothing is scheduled. */
export function nextDueLine(nextDueAt: string | null | undefined, today: string, timeZone: string): string | null {
  if (!nextDueAt) return null;
  const n = daysBetween(today, localDay(nextDueAt, timeZone));
  return n <= 0 ? "today" : n === 1 ? "tomorrow" : `in ${n} days`;
}

function nextActionFromApi(home: LearningHome, islands: LiveIsland[]): NextAction {
  const a = home.next_action;
  const lesson = placeOf(islands, a.lesson_key);
  const island = islands.find((i) => i.unitKey && i.unitKey === a.unit_key)?.index;
  switch (a.type) {
    case "retry_practice":
    case "continue_lesson":
    case "start_lesson":
    case "resume_practice":
    case "content_pending":
      if (lesson) {
        const type = a.type === "resume_practice" ? "continue_lesson" : a.type === "content_pending" ? "start_lesson" : a.type;
        return { type, title: a.title, description: a.description, island: lesson.island, k: lesson.k };
      }
      break;
    case "start_checkpoint":
    case "resume_checkpoint":
      if (island !== undefined) return { type: a.type, title: a.title, description: a.description, island };
      break;
    case "course_complete":
      break;
  }
  return { type: "course_complete", title: a.title, description: a.description };
}

/**
 * The Me page's maths numbers from the API. Every island gets a checkpoint row and lesson rows: islands the learner
 * is not enrolled in show their lessons as not started and locked.
 */
export function mathsDataFromApi(
  progress: ApiProgress,
  home: LearningHome,
  islands: LiveIsland[],
  maths: MapProgress["maths"],
): MathsData {
  const byKey = new Map(progress.lessons.map((l) => [l.lesson_key, l]));
  const lessons: LessonRow[] = [];
  const checkpoints: CheckpointRow[] = [];
  ISLANDS.forEach((isl, i) => {
    const live = islands[i];
    if (live?.enrolled) {
      live.lessons.forEach((ll, k) => {
        const l = byKey.get(ll.key);
        lessons.push({
          island: i, k, position: k + 1, title: l?.lesson_title ?? ll.title, state: l?.state ?? "not_started",
          unlocked: l?.unlocked ?? ll.unlocked, hasContent: ll.available,
          questionCount: l?.question_count ?? 0, resolved: l?.resolved_count ?? 0, correct: l?.correct_count ?? 0,
          gaveUp: l?.gave_up_count ?? 0, retry: l?.retry_question_count ?? 0, pct: Math.round(l?.eventual_correct_percentage ?? 0),
        });
      });
    } else {
      isl.lessons.forEach((title, k) => lessons.push({
        island: i, k, position: k + 1, title, state: "not_started", unlocked: false, hasContent: false,
        questionCount: 0, resolved: 0, correct: 0, gaveUp: 0, retry: 0, pct: 0,
      }));
    }
    const cp = live?.unitKey ? progress.checkpoints.find((c) => c.unit_key === live.unitKey) : undefined;
    checkpoints.push({
      island: i,
      state: cp?.state ?? "locked",
      questionCount: cp?.question_count ?? live?.checkpoint.questions ?? 0,
      lastPct: typeof cp?.last_percentage === "number" ? Math.round(cp.last_percentage) : null,
      hasQuestions: (cp?.question_count ?? live?.checkpoint.questions ?? 0) > 0,
    });
  });
  const first = !lessons.some((l) => l.state !== "not_started");
  return {
    first,
    tally: mathsTally(maths),
    lessons,
    checkpoints,
    retryTotal: home.unresolved_retry_count,
    scheduled: home.scheduled_retry_count,
    nextDue: nextDueLine(home.next_retry_due_at, home.clock.local_date, home.clock.timezone),
    next: nextActionFromApi(home, islands),
  };
}

