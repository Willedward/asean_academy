"use client";
/* ------------------------------------------------------------------------------------------------
 * One English test on the learning API (port slice 7b, 3 Dec 2026): a module checkpoint, the readiness check, or a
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

/* Parts picked in a question that is not submitted yet stay on this device, so a refresh or "Leave and finish later"
   keeps them (a 15-item vocabulary set is a lot to redo on a phone). The server still only keeps submitted answers. */
type Draft = { question: string; answers: EnglishAnswers };
const draftKey = (sessionId: string) => `nextscholar:english-test-draft:${sessionId}`;
const questionId = (q: { stable_key: string; revision: number }) => `${q.stable_key}@${q.revision}`;
function readDraft(sessionId: string, question: string): EnglishAnswers {
  try {
    const draft = JSON.parse(window.localStorage.getItem(draftKey(sessionId)) ?? "null") as Draft | null;
    return draft?.question === question && draft.answers && typeof draft.answers === "object" ? draft.answers : {};
  } catch {
    return {};
  }
}
function writeDraft(sessionId: string, draft: Draft | null) {
  try {
    if (draft && Object.keys(draft.answers).length) window.localStorage.setItem(draftKey(sessionId), JSON.stringify(draft));
    else window.localStorage.removeItem(draftKey(sessionId));
  } catch {
    /* private mode or full storage: answers still work, they just aren't kept */
  }
}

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
    const q = turn.status === "active" ? turn.question : undefined;
    if (q) setAnswers(readDraft(sessionId, questionId(q)));
    else { setAnswers({}); writeDraft(sessionId, null); }
    setSaved(false);
    setError(null);
  }, [sessionId]);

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
  const draftFor = question ? questionId(question) : null;
  useEffect(() => {
    if (draftFor && !saved) writeDraft(sessionId, { question: draftFor, answers });
  }, [answers, draftFor, saved, sessionId]);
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
    writeDraft(sessionId, null);
    await load("Your answer is saved, but the next question did not load.");
  });

  /** Ask the server for the current question again, after a problem. */
  const reload = () => run(() => load("It still did not load. Your saved answers are safe."));

  return { current, question, answers, saved, busy, error, ready, finished: current?.status === "completed", answer, submit, reload };
}
