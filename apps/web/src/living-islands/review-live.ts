/* ------------------------------------------------------------------------------------------------
 * The Try again list on real data (port slice 3b, 3 Dec 2026). No API types here, so the preview tool can build it;
 * api/review-queue.ts fills it from GET /api/v1/review-queue.
 * The server's review schedule is not the prototype's 5-step ladder: a question comes back after 2 days (Show me how,
 * or missed in a checkpoint) or 4 days (needed help), then 7 and 14 days, and is cleared after the third clean review
 * (decision P2: keep the backend schedule for the beta). Each comeback after the first can be a different question on
 * the same skill when the bank has one.
 * ---------------------------------------------------------------------------------------------- */

export interface ReviewRowLive {
  /** The question's key (rows are unique by it). */
  key: string;
  title: string;
  lessonTitle: string;
  /** "Today", "Tomorrow", "In 4 days" or "Cleared". */
  when: string;
  /** 1-based step on the server's schedule; stageCount + 1 once cleared. */
  step: number;
  /** Why it is back, in plain words. */
  why: string;
}

export interface ReviewLive {
  ready: ReviewRowLive[];
  later: ReviewRowLive[];
  cleared: ReviewRowLive[];
  /** Steps on the server's schedule (3 today). */
  stageCount: number;
  /** The "How this list works" ladder: label and wait for each step. */
  ladder: [string, string][];
  /** When the next scheduled question comes back, e.g. "tomorrow" or "in 4 days"; null when nothing waits. */
  nextBack: string | null;
  /** Start a review paper for the lesson with the oldest due question. */
  start: () => void;
  starting: boolean;
  error: string | null;
}
