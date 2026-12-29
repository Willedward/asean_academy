"use client";
/* ------------------------------------------------------------------------------------------------
 * One English practice session on the learning API (port slice 7a, 3 Dec 2026), modelled on
 * components/english-practice-player.tsx. The server picks the question and marks it. Each question gets one attempt;
 * after a wrong one the learner names the mistake before moving on. A reload resumes at the server's next question.
 * ---------------------------------------------------------------------------------------------- */
import { useCallback, useEffect, useRef, useState } from "react";

import {
  classifyEnglishError,
  getNextEnglishQuestion,
  revealEnglishHint,
  submitEnglishAttempt,
  type EnglishAnswers,
  type EnglishErrorCategory,
  type EnglishNextQuestionResponse,
} from "@/lib/api/english";

export interface EnglishPracticeApi {
  next: typeof getNextEnglishQuestion;
  submit: typeof submitEnglishAttempt;
  hint: typeof revealEnglishHint;
  classify: typeof classifyEnglishError;
}
const DEFAULT_API: EnglishPracticeApi = { next: getNextEnglishQuestion, submit: submitEnglishAttempt, hint: revealEnglishHint, classify: classifyEnglishError };

/** The server's verdict on one attempt. */
export interface EnglishVerdict {
  attemptId: string;
  right: boolean;
  got: number;
  total: number;
  /** The learner must name the mistake before the next question. */
  classify: boolean;
  /** The question comes back later. */
  comesBack: boolean;
  parts: { position: number; right: boolean; text: string }[];
}

const filled = (a: string | string[] | undefined) => (Array.isArray(a) ? a.length > 0 : !!a?.trim());
const SAY = "Could not save. Your answer is still here. Try again.";

/* A wrong answer whose "What went wrong?" is not saved yet stays on this device. The server has already moved on to
   the next question, so without this a refresh skipped the feedback and the reason. */
type Pending = { current: EnglishNextQuestionResponse; answers: EnglishAnswers; verdict: EnglishVerdict };
const pendingKey = (sessionId: string) => `nextscholar:english-practice-pending:${sessionId}`;
function readPending(sessionId: string): Pending | null {
  try {
    const p = JSON.parse(window.localStorage.getItem(pendingKey(sessionId)) ?? "null") as Pending | null;
    return p?.current?.question && p.verdict?.attemptId && p.verdict.classify ? p : null;
  } catch {
    return null;
  }
}
function writePending(sessionId: string, pending: Pending | null) {
  try {
    if (pending) window.localStorage.setItem(pendingKey(sessionId), JSON.stringify(pending));
    else window.localStorage.removeItem(pendingKey(sessionId));
  } catch {
    /* private mode: the step just isn't kept over a refresh */
  }
}

export function useEnglishPractice(sessionId: string, api: EnglishPracticeApi = DEFAULT_API) {
  const [current, setCurrent] = useState<EnglishNextQuestionResponse | null>(null);
  const [answers, setAnswers] = useState<EnglishAnswers>({});
  const [verdict, setVerdict] = useState<EnglishVerdict | null>(null);
  const [hints, setHints] = useState<string[] | null>(null);
  const [classified, setClassified] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /* state is one render late for a double tap; the ref is not */
  const running = useRef(false);

  const run = useCallback(async (work: () => Promise<void>, fallback: string) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (caught: unknown) {
      setError(caught instanceof Error && caught.message ? caught.message : fallback);
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, []);

  const show = useCallback((next: EnglishNextQuestionResponse) => {
    setCurrent(next);
    setAnswers({});
    setVerdict(null);
    setHints(null);
    setClassified(false);
  }, []);

  useEffect(() => {
    let live = true;
    const pending = readPending(sessionId);
    if (pending) {
      queueMicrotask(() => {
        if (!live) return;
        show(pending.current);
        setAnswers(pending.answers);
        setVerdict(pending.verdict);
      });
      return () => { live = false; };
    }
    api.next(sessionId).then(
      (r) => { if (live) show(r); },
      (e: unknown) => { if (live) setError(e instanceof Error ? e.message : "Practice could not be loaded."); },
    );
    return () => { live = false; };
  }, [api, sessionId, show]);

  const question = current?.question ?? null;
  const ready = !!question && question.parts.every((p) => filled(answers[String(p.position)]));
  const bank = question?.question_type === "banked_cloze";
  const canContinue = !!verdict && (!verdict.classify || classified);

  const answer = useCallback((position: number, value: string | string[]) => {
    if (verdict) return;
    setAnswers((a) => {
      const next = { ...a, [String(position)]: value };
      /* a word from the bank fills one gap only: choosing it again moves it */
      if (bank && value) for (const k of Object.keys(next)) if (k !== String(position) && next[k] === value) delete next[k];
      return next;
    });
  }, [bank, verdict]);

  const check = () => run(async () => {
    if (!question || !ready || verdict) return;
    const r = await api.submit(sessionId, question.stable_key, question.revision, answers);
    const { correct: right } = r;
    const marked: EnglishVerdict = {
      attemptId: r.attempt_id,
      right,
      got: r.correct_parts,
      total: r.total_parts,
      classify: r.needs_error_classification,
      comesBack: r.retry_queued,
      parts: r.parts.map(({ position, correct: ok, error: problem, feedback }) => ({ position, right: ok, text: problem ?? feedback })),
    };
    setVerdict(marked);
    if (marked.classify && current) writePending(sessionId, { current, answers, verdict: marked });
  }, SAY);

  const hint = () => run(async () => {
    if (!question || verdict) return;
    setHints((await api.hint(sessionId, question.stable_key)).parts);
  }, "The hint could not be opened.");

  const classify = (category: EnglishErrorCategory) => run(async () => {
    if (!verdict || classified) return;
    await api.classify(verdict.attemptId, category);
    setClassified(true);
    writePending(sessionId, null);
  }, "Could not save that. Try again.");

  /** The next question; also loads the server's current question again after a problem. */
  const next = () => run(async () => { writePending(sessionId, null); show(await api.next(sessionId)); }, "The next question could not be loaded.");

  return {
    current, question, answers, verdict, hints, classified, busy, error, ready, canContinue,
    finished: !!current && (current.status === "completed" || !question),
    answer, check, hint, classify, next,
  };
}
export type EnglishPractice = ReturnType<typeof useEnglishPractice>;
