"use client";
/* ------------------------------------------------------------------------------------------------
 * One English test on the learning API (port slice 7b, 5 Dec 2026): a module checkpoint, the readiness check, or a
 * mock. They share one loop, modelled on components/english-diagnostic-player.tsx: the server gives one question at
 * a time, each answer is final, and nothing about right or wrong comes back until the end. No hints, no tutor.
 * A reload resumes at the server's next question; a finished session opens on its result.
 * ---------------------------------------------------------------------------------------------- */
import { useCallback, useEffect, useRef, useState } from "react";

import {
  getNextEnglishCheckpointQuestion,
  getNextEnglishDiagnosticQuestion,
  submitEnglishCheckpointAttempt,
  submitEnglishDiagnosticAttempt,
  type EnglishAnswers,
  type EnglishCheckpointSessionResponse,
  type EnglishDiagnosticSessionResponse,
  type EnglishNextQuestionResponse,
} from "@/lib/api/english";

interface FormTurn<S> {
  status: "active" | "completed";
  position?: number | null;
  question?: EnglishNextQuestionResponse["question"];
  session: S;
}
export interface EnglishFormApi<S> {
  next: (sessionId: string) => Promise<FormTurn<S>>;
  submit: (sessionId: string, questionKey: string, revision: number, answers: EnglishAnswers) => Promise<unknown>;
}
export const CHECKPOINT_API: EnglishFormApi<EnglishCheckpointSessionResponse> = { next: getNextEnglishCheckpointQuestion, submit: submitEnglishCheckpointAttempt };
/** The readiness check and the mocks: the same sessions, told apart by `session.purpose`. */
export const DIAGNOSTIC_API: EnglishFormApi<EnglishDiagnosticSessionResponse> = { next: getNextEnglishDiagnosticQuestion, submit: submitEnglishDiagnosticAttempt };

const filled = (a: string | string[] | undefined) => (Array.isArray(a) ? a.length > 0 : !!a?.trim());

export function useEnglishForm<S>(sessionId: string, api: EnglishFormApi<S>) {
  const [current, setCurrent] = useState<FormTurn<S> | null>(null);
  const [answers, setAnswers] = useState<EnglishAnswers>({});
  /* the answer on screen reached the server: never send it again, only load what comes next */
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const running = useRef(false);

  const show = useCallback((turn: FormTurn<S>) => {
    setCurrent(turn);
    setAnswers({});
    setSaved(false);
    setError(null);
  }, []);

  const run = async (work: () => Promise<void>) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError(null);
    try {
      await work();
    } finally {
      running.current = false;
      setBusy(false);
    }
  };

  useEffect(() => {
    let live = true;
    api.next(sessionId).then(
      (turn) => { if (live) show(turn); },
      (e: unknown) => { if (live) setError(e instanceof Error && e.message ? e.message : "This test could not be loaded."); },
    );
    return () => { live = false; };
  }, [api, sessionId, show]);

  const question = current?.status === "active" ? current.question ?? null : null;
  const ready = !saved && !!question && question.parts.every((p) => filled(answers[String(p.position)]));

  const answer = (position: number, value: string | string[]) => {
    if (saved || busy) return;
    setAnswers((a) => {
      const next = { ...a, [String(position)]: value };
      /* a word from the bank fills one gap only: choosing it again moves it */
      if (question?.question_type === "banked_cloze" && value) for (const k of Object.keys(next)) if (k !== String(position) && next[k] === value) delete next[k];
      return next;
    });
  };

  const load = async (problem: string) => {
    try {
      show(await api.next(sessionId));
    } catch {
      setError(problem);
    }
  };

  const submit = () => run(async () => {
    if (!question || !ready) return;
    try {
      await api.submit(sessionId, question.stable_key, question.revision, answers);
    } catch (e: unknown) {
      setError(e instanceof Error && e.message ? e.message : "Could not save. Your answer is still here. Try again.");
      return;
    }
    setSaved(true);
    await load("Your answer is saved, but the next question did not load.");
  });

  /** Ask the server for the current question again, after a problem. */
  const reload = () => run(() => load("It still did not load. Your saved answers are safe."));

  return { current, question, answers, saved, busy, error, ready, finished: current?.status === "completed", answer, submit, reload };
}
