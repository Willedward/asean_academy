/* ------------------------------------------------------------------------------------------------
 * The review queue from the learning API (port slice 3b, 3 Dec 2026). Pure: no React, no fetching.
 * Turns GET /api/v1/review-queue into the Try again page's rows. The response never carries question content or
 * answers; a review is started as a retry_review practice session for one lesson (the API has no cross-lesson review
 * session, so the learner reviews one lesson at a time, oldest due first: product question Q3-1).
 * ---------------------------------------------------------------------------------------------- */
import type { ReviewQueueItem, ReviewQueueResponse } from "@/lib/api/review-queue";

import type { ReviewLive, ReviewRowLive } from "../review-live";

/** The wait before each step on the server's schedule (retry_policy.py): 2 or 4 days, then 7, then 14. */
const STEP_WAITS = ["2 to 4 days", "7 days", "14 days"];

const WHY: Record<string, string> = {
  gave_up: "You used Show me how",
  checkpoint_incorrect: "Missed in a checkpoint",
  assisted_correct: "You needed a hint or another try",
  clean_correct: "Right first try last time, so the wait is longer",
  incorrect: "Worth another go",
};

export function whyLine(reason: ReviewQueueItem["reason"]): string {
  return (reason && WHY[reason]) ?? "Worth another go";
}

/** "Today", "Tomorrow", "In 4 days", "Cleared". A due question is "Today" even if it became due days ago. */
export function whenLabel(item: Pick<ReviewQueueItem, "state" | "due_in_days">): string {
  if (item.state === "cleared") return "Cleared";
  const d = item.due_in_days ?? 0;
  if (item.state === "due" || d <= 0) return "Today";
  return d === 1 ? "Tomorrow" : `In ${d} days`;
}

/** The ladder for "How this list works", from the server's step count. */
export function ladderFor(stageCount: number): [string, string][] {
  return Array.from({ length: stageCount }, (_, k) => [`Step ${k + 1}`, STEP_WAITS[k] ?? "Later"]);
}

export function rowFromApi(item: ReviewQueueItem, stageCount: number): ReviewRowLive {
  return {
    key: item.question_key,
    title: item.question_title,
    lessonTitle: item.lesson_title,
    when: whenLabel(item),
    step: item.state === "cleared" ? stageCount + 1 : Math.max(1, Math.min(item.step, stageCount)),
    why: whyLine(item.reason),
  };
}

/** When the soonest scheduled question comes back, as the page's sentence ending ("tomorrow", "in 3 days"). */
export function nextBackFrom(items: readonly ReviewQueueItem[]): string | null {
  const days = items.filter((i) => i.state === "scheduled").map((i) => i.due_in_days ?? 0).filter((d) => d > 0);
  if (!days.length) return null;
  const d = Math.min(...days);
  return d === 1 ? "tomorrow" : `in ${d} days`;
}

/** The lesson to review first: the one holding the oldest due question (the queue lists due rows oldest first). */
export function firstDueLesson(active: Pick<ReviewQueueResponse, "items"> | null): string | null {
  return active?.items.find((i) => i.state === "due")?.lesson_key ?? null;
}

/** Everything the Try again page shows except its actions. `cleared` is a second, optional state=cleared request. */
export function reviewRowsFromApi(
  active: ReviewQueueResponse | null,
  cleared: ReviewQueueResponse | null,
): Omit<ReviewLive, "start" | "starting" | "error"> {
  const stageCount = active?.stage_count ?? cleared?.stage_count ?? STEP_WAITS.length;
  const items = active?.items ?? [];
  return {
    ready: items.filter((i) => i.state === "due").map((i) => rowFromApi(i, stageCount)),
    later: items.filter((i) => i.state === "scheduled").map((i) => rowFromApi(i, stageCount)),
    cleared: (cleared?.items ?? []).filter((i) => i.state === "cleared").map((i) => rowFromApi(i, stageCount)),
    stageCount,
    ladder: ladderFor(stageCount),
    nextBack: nextBackFrom(items),
  };
}

/** Reviews waiting today: the queue's own count when it loaded, else the learning home's. */
export function dueCount(active: ReviewQueueResponse | null, fallback: number): number {
  return active ? active.counts.due : fallback;
}
