/* The live practice session as the paper screen sees it (port slice 3a). Types only, with no app imports, so the
 * preview tooling can type-check screens/practice-paper.tsx; api/use-practice-session.ts builds it from the API. */
import type { Question } from "../content/types";

/** The parts of the API's session summary the result screen shows. */
export interface LiveSessionSummary {
  question_count: number; correct_count: number; gave_up_count: number; resolved_count: number;
  /** Every resolved question of the session (GET /practice-sessions/{id}), so the result survives a reload. */
  questions?: LiveQuestionResult[];
}

/** One resolved question as the server recorded it (no answers). */
export interface LiveQuestionResult {
  position: number; stable_key: string; title: string; outcome_code: string;
  /** The server's status for a resolved question: correct, incorrect or gave_up. */
  status: string;
  marks_awarded: number; marks_available: number; incorrect_attempts: number; highest_hint_stage: number; seconds: number;
}

/** The result of the last Check, per part in the screen's order. `error` is a format problem (not counted). */
export interface LivePartResult { right: boolean; error: string | null; marksAwarded: number; marksAvailable: number }

/** What the paper screen needs from a live session (PracticePaperProps.live). */
export interface PracticeLive {
  /** The current question, without answers; hints and the solution attached once the server released them. */
  question: Question | null;
  /** 1-based position of the current question, and the paper's length. */
  position: number;
  total: number;
  mode: "guided_practice" | "retry_review" | "checkpoint" | "mixed_practice" | "question_bank";
  busy: boolean;
  error: string | null;
  /** The last Check's result for the current question, or null before the first Check (or after a reload). */
  attempt: { parts: LivePartResult[]; right: boolean; finished: boolean; formatError: boolean; marksAwarded: number; marksAvailable: number } | null;
  /** Wrong attempts on this question so far (from the server). */
  attempts: number;
  solutionAvailable: boolean;
  solutionShown: boolean;
  hintStage: 0 | 1 | 2;
  /** Every question of the paper is resolved. */
  completed: boolean;
  summary: LiveSessionSummary | null;
  /** Marks the question on the server. Resolves to the result, or null when it failed (see `error`). */
  check(values: string[]): Promise<PracticeLive["attempt"]>;
  hint(): Promise<void>;
  /** Releases the worked solution. Resolves to true when it is shown. */
  showSolution(): Promise<"shown" | "skipped" | false>;
  next(): Promise<void>;
}

