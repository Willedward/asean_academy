"use client";
/* ------------------------------------------------------------------------------------------------
 * A readiness check on real data (port slice 5, 3 Dec 2026): the learner's saved answers, saving each question when
 * they leave it, and submitting to the server, which marks it and returns the report.
 * The calls are the ones the current check makes (components/diagnostic-player.tsx). `api` is injectable for tests.
 * ---------------------------------------------------------------------------------------------- */
import { useCallback, useMemo, useRef, useState } from "react";

import { saveDiagnosticResponse, submitDiagnosticSession } from "@/lib/api/diagnostics";

import type { CheckRun } from "../screens/start/check-flow";
import type { LiveReadiness } from "../screens/start/live-readiness";
import { questionsAssetResolver } from "./content";
import type { LiveIsland } from "./maths-map";
import {
  answersForApi,
  finalFromApi,
  formFromApi,
  kindOf,
  positionAt,
  readinessFromApi,
  runFromApi,
  type ApiDiagnosticResult,
  type ApiDiagnosticSession,
} from "./readiness";

export interface ReadinessApi {
  save: (sessionId: string, position: number, answers: Record<string, string>) => Promise<void>;
  submit: (sessionId: string) => Promise<ApiDiagnosticResult>;
}
export const readinessApi: ReadinessApi = { save: saveDiagnosticResponse, submit: submitDiagnosticSession };

const message = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback);
const encoded = (v: Record<string, string>) => JSON.stringify(v);

/** The run with the server's report on it (first check: its report; final: the score). */
function withResult(run: CheckRun, kind: "first" | "final", result: ApiDiagnosticResult, islands: readonly LiveIsland[]): CheckRun {
  return kind === "first"
    ? { ...run, step: "result", first: readinessFromApi(result, islands) }
    : { ...run, step: "result", final: finalFromApi(result) };
}


export type { LiveReadiness };

export function useLiveReadiness(
  session: ApiDiagnosticSession,
  result: ApiDiagnosticResult | null,
  islands: readonly LiveIsland[],
  api: ReadinessApi = readinessApi,
): LiveReadiness {
  const kind = kindOf(session.purpose);
  const form = useMemo(() => formFromApi(session), [session]);
  const assets = useMemo(() => questionsAssetResolver(session.items.map((i) => i.question)), [session]);
  const [run, setRunState] = useState<CheckRun>(() => {
    const start = runFromApi(session);
    return result ? withResult(start, kind, result, islands) : start;
  });
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  /* what the server already has, per question index */
  const saved = useRef<Record<number, string>>(
    Object.fromEntries(run.ans.flatMap((vals, k) => {
      const a = answersForApi(session, k, vals);
      return a ? [[k, encoded(a)]] : [];
    })),
  );

  const saveQuestion = useCallback(async (k: number, vals: readonly string[]) => {
    const answers = answersForApi(session, k, vals), position = positionAt(session, k);
    if (!answers || position === undefined || saved.current[k] === encoded(answers)) return;
    await api.save(session.session_id, position, answers);
    saved.current[k] = encoded(answers);
  }, [api, session]);

  const runRef = useRef(run);
  runRef.current = run;
  const setRun = useCallback((next: CheckRun) => {
    const prev = runRef.current;
    /* leaving a question (next, back, skip, the review grid, the X): save it */
    if (prev.step === "q" && (next.n !== prev.n || next.step !== "q")) {
      void saveQuestion(prev.n, next.ans[prev.n] ?? []).then(
        () => setSaveError(null),
        (e) => setSaveError(message(e, "This answer could not be saved. It will be saved again when you submit.")),
      );
    }
    setRunState(next);
  }, [saveQuestion]);

  const submit = useCallback(() => {
    const current = runRef.current;
    setSubmitError(null);
    setRunState({ ...current, step: "marking" });
    void (async () => {
      try {
        for (let k = 0; k < current.ans.length; k++) await saveQuestion(k, current.ans[k] ?? []);
        const res = await api.submit(session.session_id);
        setRunState(withResult({ ...current, started: true }, kind, res, islands));
      } catch (e) {
        setSubmitError(`${message(e, "The check could not be sent.")} Your answers are saved.`);
        setRunState({ ...current, step: "review" });
      }
    })();
  }, [api, islands, kind, saveQuestion, session.session_id]);

  return { kind, form, assets, run, setRun, submit, submitError, saveError };
}
