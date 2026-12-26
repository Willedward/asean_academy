"use client";
/* ------------------------------------------------------------------------------------------------
 * An island checkpoint on a real session (port slice 4, 3 Dec 2026). Browser only.
 * A checkpoint is a practice session in "checkpoint" mode (slice 3a's usePracticeSession): one question at a time,
 * one attempt each (final), no hints and no give-up. The server marks every answer and decides pass or fail with the
 * course's pass mark; this hook reads the outcome from GET /progress once the paper is complete, never from a
 * client rule. Results are revealed at the end (exam conditions), as in the preview.
 * docs/plan/platform/LIVING_ISLANDS_WIRING_SLICES_2_TO_6.md, slice 4.
 * ---------------------------------------------------------------------------------------------- */
import { useCallback, useEffect, useState } from "react";

import { ApiRequestError } from "@/lib/api/errors";
import { createCheckpointSession } from "@/lib/api/practice";
import { getProgress } from "@/lib/api/progress";

import { defaultPracticeApi, usePracticeSession, type PracticeApi } from "./use-practice-session";

export type CheckpointApi = PracticeApi & {
  getProgress: typeof getProgress;
  createCheckpointSession: typeof createCheckpointSession;
};

export const defaultCheckpointApi: CheckpointApi = { ...defaultPracticeApi, getProgress, createCheckpointSession };

/** One answered question: from the server's record of the session once the paper is done, else from this visit. */
export interface CheckpointRow { position: number; key: string; title: string; outcome?: string; right: boolean }

export interface CheckpointOutcome {
  state: "locked" | "available" | "in_progress" | "passed";
  /** The score of the last finished try, as a percentage. */
  lastPct: number | null;
  passingPct: number;
  /** This session's own result: the server's rule (sync_checkpoint: correct / questions >= the pass mark), so an
   *  old failed try still reads "Not passed" after a later pass (glitch maths #6). */
  sessionPassed: boolean;
}

/** Why a checkpoint cannot be started, in words for the hornbill. */
export function checkpointStartError(e: unknown): string {
  if (e instanceof ApiRequestError && e.code === "checkpoint_locked") return "Get every lesson on this island to Learned first.";
  if (e instanceof ApiRequestError && e.code === "checkpoint_already_passed") return "This checkpoint is already passed.";
  return e instanceof Error && e.message ? e.message : "The checkpoint could not be started.";
}

export function useCheckpoint(sessionId: string, unitKey: string, api: CheckpointApi = defaultCheckpointApi) {
  const practice = usePracticeSession(sessionId, api);
  const [rows, setRows] = useState<CheckpointRow[]>([]);
  const [outcome, setOutcome] = useState<CheckpointOutcome | null>(null);
  const [outcomeError, setOutcomeError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  /* the outcome comes from the server once every question is answered */
  const { completed, summary } = practice;
  const count = summary?.question_count ?? 0, correct = summary?.correct_count ?? 0;
  useEffect(() => {
    if (!completed) return;
    let live = true;
    api.getProgress()
      .then((p) => {
        if (!live) return;
        const cp = p.checkpoints.find((c) => c.unit_key === unitKey);
        if (!cp) { setOutcomeError("The result could not be found. Your answers are saved."); return; }
        const sessionPassed = count > 0 ? (100 * correct) / count >= cp.passing_percentage : cp.state === "passed";
        setOutcome({ state: cp.state, lastPct: cp.last_percentage ?? null, passingPct: cp.passing_percentage, sessionPassed });
      })
      .catch(() => { if (live) setOutcomeError("The result could not be loaded. Your answers are saved."); });
    return () => { live = false; };
  }, [api, completed, count, correct, unitKey]);

  /** Lock in the current answer. Resolves to true when it was recorded and the paper moved on. */
  const lock = useCallback(async (values: string[]): Promise<boolean> => {
    const q = practice.question;
    if (!q) return false;
    if (values.some((v) => !v.trim())) { setMessage("Type an answer first. If you're not sure, give it your best try."); return false; }
    setMessage(null);
    const result = await practice.check(values);
    if (!result) return false;
    if (!result.finished) {
      /* a format problem is not counted: the answer stays and the learner fixes it */
      setMessage(result.parts.find((p) => p.error)?.error ?? "Check the format of your answer and try again.");
      return false;
    }
    setRows((all) => [...all.filter((r) => r.position !== practice.position), { position: practice.position, key: q.key, title: q.title, outcome: q.outcome, right: result.right }]);
    await practice.next();
    return true;
  }, [practice]);

  /** Start a new try after a fail. Resolves to the new session's id, or null (see `message`). */
  const retake = useCallback(async (): Promise<string | null> => {
    try {
      const session = await api.createCheckpointSession(unitKey);
      return session.session_id;
    } catch (e) {
      setMessage(checkpointStartError(e));
      return null;
    }
  }, [api, unitKey]);

  /* the whole paper from the server, so answers locked in before a reload are listed too (glitch maths #3) */
  const server = summary?.questions ?? [];
  const shown: CheckpointRow[] = server.length
    ? server.map((r) => ({ position: r.position, key: r.stable_key, title: r.title, outcome: r.outcome_code, right: r.status !== "incorrect" && r.status !== "gave_up" }))
    : rows;

  return { practice, rows: shown, outcome, outcomeError, message, lock, retake };
}

export type CheckpointLive = ReturnType<typeof useCheckpoint>;
