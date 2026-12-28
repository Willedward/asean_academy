"use client";
/* ------------------------------------------------------------------------------------------------
 * A practice paper on a real session (port slice 3a, 3 Dec 2026). Browser only.
 * Modelled on components/practice-player.tsx: one question at a time from GET .../next, one attempt per question
 * covering every part (POST /attempts with the question's revision and an idempotency key), two hint stages per
 * question, the worked solution after two wrong attempts (give-up), and resume. The server marks everything; the
 * browser never has an answer (audit F-02). docs/plan/platform/LIVING_ISLANDS_WIRING_SLICES_2_TO_6.md, slice 3.
 * ---------------------------------------------------------------------------------------------- */
import { useCallback, useEffect, useMemo, useState } from "react";

import { ApiRequestError } from "@/lib/api/errors";
import { lockFromApiError, planStore } from "../billing/plan-store";
import {
  getNextQuestion,
  getPracticeSession,
  giveUp,
  revealHint,
  submitAttempt,
  type AttemptResponse,
  type GiveUpResponse,
  type HintResponse,
  type NextQuestionResponse,
  type PracticeSessionSummary,
} from "@/lib/api/practice";

import type { Question } from "../content/types";
import type { AssetResolver } from "../components/blocks";
import { assetResolver, questionFromApi } from "./content";

export type PracticeApi = {
  getNextQuestion: typeof getNextQuestion;
  getPracticeSession: typeof getPracticeSession;
  submitAttempt: typeof submitAttempt;
  revealHint: typeof revealHint;
  giveUp: typeof giveUp;
};

export const defaultPracticeApi: PracticeApi = { getNextQuestion, getPracticeSession, submitAttempt, revealHint, giveUp };

export type { LivePartResult, LiveSessionSummary, PracticeLive } from "./practice-live";
import type { PracticeLive } from "./practice-live";

const message = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback);
export const KEPT = "Could not check. Your answer is kept. Try again.";

/** Part positions in the order the screen shows them (questionFromApi sorts parts by position). */
const positionsOf = (current: NextQuestionResponse | null) => [...(current?.question?.parts ?? [])].sort((a, b) => a.position - b.position).map((p) => p.position);

export function usePracticeSession(sessionId: string, api: PracticeApi = defaultPracticeApi): PracticeLive & { loading: boolean; assets: AssetResolver; lessonKey: string | null } {
  const [current, setCurrent] = useState<NextQuestionResponse | null>(null);
  const [attempt, setAttempt] = useState<AttemptResponse | null>(null);
  const [hints, setHints] = useState<HintResponse[]>([]);
  const [solution, setSolution] = useState<GiveUpResponse["solution"] | null>(null);
  const [summary, setSummary] = useState<PracticeSessionSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const show = useCallback(async (response: NextQuestionResponse) => {
    setCurrent(response);
    setAttempt(null);
    setHints(response.session.mode === "checkpoint" ? [] : response.unlocked_hints ?? []);
    setSolution(null);
    setError(null);
    if (response.status === "completed") {
      try { setSummary(await api.getPracticeSession(sessionId)); } catch { setSummary(response.session); }
    }
  }, [api, sessionId]);

  const load = useCallback(async () => {
    setBusy(true);
    try { await show(await api.getNextQuestion(sessionId)); }
    catch (e) {
      /* an unknown, old or someone else's session (404), or a link that is not a session id (422) */
      const missing = e instanceof ApiRequestError && (e.status === 404 || e.code === "validation_error");
      setError(missing ? "We couldn't find this practice paper. It may be an old link." : message(e, "Practice could not be loaded."));
    }
    finally { setBusy(false); setLoading(false); }
  }, [api, sessionId, show]);

  useEffect(() => { void load(); }, [load]);

  const positions = useMemo(() => positionsOf(current), [current]);

  /* a stale question (answered in another tab, or the paper moved on) reloads instead of failing */
  const recover = useCallback(async (e: unknown, fallback: string) => {
    if (e instanceof ApiRequestError && e.code === "question_not_current") { await load(); return; }
    setError(e instanceof ApiRequestError && fallback === KEPT ? KEPT : message(e, fallback));
  }, [load]);

  const toResult = useCallback((a: AttemptResponse): NonNullable<PracticeLive["attempt"]> => ({
    parts: positions.map((pos) => {
      const r = a.parts.find((p) => p.position === pos);
      return { right: Boolean(r?.correct), error: r?.error ?? null, marksAwarded: r?.marks_awarded ?? 0, marksAvailable: r?.marks_available ?? 0 };
    }),
    right: a.correct, finished: a.question_finished, formatError: a.format_error, marksAwarded: a.marks_awarded, marksAvailable: a.marks_available,
  }), [positions]);

  const check = useCallback(async (values: string[]): Promise<PracticeLive["attempt"]> => {
    const q = current?.question;
    if (!q || busy) return null;
    const answers = Object.fromEntries(positions.map((pos, i) => [String(pos), values[i] ?? ""]));
    setBusy(true);
    try {
      const response = await api.submitAttempt(sessionId, q.stable_key, q.revision, answers);
      setAttempt(response);
      setCurrent((c) => (c ? { ...c, attempt_count: Math.max(c.attempt_count ?? 0, response.attempt_number), solution_available: Boolean(c.solution_available || response.solution_available) } : c));
      setError(null);
      return toResult(response);
    } catch (e) { await recover(e, KEPT); return null; }
    finally { setBusy(false); }
  }, [api, busy, current, positions, recover, sessionId, toResult]);

  const hintStage = (current?.session.mode === "checkpoint" ? 0 : Math.max(current?.highest_hint_stage ?? 0, ...hints.map((h) => h.stage), 0)) as 0 | 1 | 2;

  const hint = useCallback(async () => {
    const q = current?.question;
    if (!q || busy || hintStage >= 2 || current?.session.mode === "checkpoint") return;
    setBusy(true);
    try {
      const response = await api.revealHint(sessionId, q.stable_key, (hintStage + 1) as 1 | 2);
      setHints((all) => [...all.filter((h) => h.stage !== response.stage), response]);
      setCurrent((c) => (c ? { ...c, highest_hint_stage: Math.max(c.highest_hint_stage ?? 0, response.stage) } : c));
      setError(null);
    } catch (e) { await recover(e, "The hint could not be opened."); }
    finally { setBusy(false); }
  }, [api, busy, current, hintStage, recover, sessionId]);

  /* "shown": the worked solution is open. "skipped": the free plan's weekly worked solutions are used up, so the
   * server skipped the question without its solution (it still comes back in review). false: nothing happened. */
  const showSolution = useCallback(async (): Promise<"shown" | "skipped" | false> => {
    const q = current?.question;
    if (!q || busy) return false;
    setBusy(true);
    try {
      const response = await api.giveUp(sessionId, q.stable_key);
      setSolution(response.solution ?? null);
      setError(null);
      if (!response.solution) { planStore.solutionsUsedUp(); return "skipped"; }
      return "shown";
    } catch (e) {
      if (e instanceof ApiRequestError && e.code === "solution_locked") setError("Show me how opens after 2 tries.");
      /* the free plan: this week's worked solutions are used up (the sheet says so; hints stay free) */
      else if (lockFromApiError(e)) setError(null);
      else await recover(e, "The solution could not be opened.");
      return false;
    } finally { setBusy(false); }
  }, [api, busy, current, recover, sessionId]);

  const question = useMemo(
    () => (current?.question ? questionFromApi(current.question, { hints, solution: solution ?? undefined }) : null),
    [current, hints, solution],
  );

  const byIndex = useMemo(() => (attempt ? toResult(attempt) : null), [attempt, toResult]);

  const assets = useMemo<AssetResolver>(
    () => (current?.question ? assetResolver("question", current.question.stable_key, current.question.assets) : () => null),
    [current],
  );

  return {
    loading,
    lessonKey: current?.session.lesson_key ?? null,
    assets,
    question,
    position: current?.position ?? (current?.session.resolved_count ?? 0) + 1,
    total: current?.session.question_count ?? 0,
    mode: current?.session.mode ?? "guided_practice",
    busy,
    error,
    attempt: byIndex,
    attempts: current?.attempt_count ?? 0,
    solutionAvailable: Boolean(current?.solution_available),
    solutionShown: Boolean(solution),
    hintStage,
    completed: current?.status === "completed",
    summary,
    check,
    hint,
    showSolution,
    next: load,
  };
}
