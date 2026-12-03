"use client";
/* ------------------------------------------------------------------------------------------------
 * A maths lesson on real data (port slice 2, 3 Dec 2026): starting it, the sections the server has recorded as done,
 * "Got it" and "Check yourself" (marked on the server), and starting the practice paper.
 * The calls are the ones the current lesson page makes (components/lesson-panel.tsx, lesson-content.tsx).
 * `api` is injectable for tests.
 * ---------------------------------------------------------------------------------------------- */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { ApiRequestError } from "@/lib/api/errors";
import { createPracticeSession } from "@/lib/api/practice";
import {
  checkLessonActiveRecall,
  getLessonSectionProgress,
  setLessonSectionCompletion,
  startLesson,
} from "@/lib/api/progress";

import type { ContentBlock } from "../content/types";
import type { LessonLive } from "../screens/lesson-screen";
import type { ApiLesson } from "./content";

type SectionProgress = { completed_section_keys: string[] };

export interface LessonApi {
  start: (lessonKey: string) => Promise<unknown>;
  sectionProgress: (lessonKey: string) => Promise<SectionProgress>;
  setCompleted: (lessonKey: string, sectionKey: string, completed: boolean) => Promise<SectionProgress>;
  recall: (lessonKey: string, sectionKey: string, answer: string) => Promise<{ correct: boolean; error: string | null; feedback: unknown[]; progress: SectionProgress }>;
  createPractice: (lessonKey: string, questionCount: number) => Promise<{ session_id: string }>;
}

export const lessonApi: LessonApi = {
  start: startLesson,
  sectionProgress: getLessonSectionProgress,
  setCompleted: setLessonSectionCompletion,
  recall: checkLessonActiveRecall,
  createPractice: (lessonKey, questionCount) => createPracticeSession(lessonKey, questionCount),
};

export type LessonLoad = "loading" | "ready" | "locked";

/** Why practice can't start, or null when it can (development previews may practise draft content). */
export function practiceUnavailable(practice: ApiLesson["practice"]): string | null {
  if (practice.available || practice.development_available) return null;
  return UNAVAILABLE[practice.unavailable_reason ?? ""] ?? "Practice for this lesson is not ready yet.";
}

/** The API's reasons practice can't start, in words. */
const UNAVAILABLE: Record<string, string> = {
  content_not_reviewed: "This lesson's practice questions are still being checked by a teacher.",
  questions_not_published: "This lesson's practice questions are not published yet.",
};

const message = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback);

export function useLiveLesson(
  lesson: ApiLesson,
  onPracticeReady: (sessionId: string) => void,
  api: LessonApi = lessonApi,
): { load: LessonLoad; warning: string | null; live: LessonLive } {
  const key = lesson.stable_key;
  const [load, setLoad] = useState<LessonLoad>("loading");
  const [warning, setWarning] = useState<string | null>(null);
  const [done, setDone] = useState<ReadonlySet<string>>(new Set());
  const [saveError, setSaveError] = useState<string | null>(null);
  const [practiceBusy, setPracticeBusy] = useState(false);
  const [practiceError, setPracticeError] = useState<string | null>(null);
  const ready = useRef(onPracticeReady);
  useEffect(() => { ready.current = onPracticeReady; }, [onPracticeReady]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        await api.start(key);
      } catch (e) {
        if (!active) return;
        if (e instanceof ApiRequestError && e.code === "lesson_locked") { setLoad("locked"); return; }
        setWarning(message(e, "Lesson progress could not be recorded."));
      }
      try {
        const progress = await api.sectionProgress(key);
        if (active) setDone(new Set(progress.completed_section_keys));
      } catch (e) {
        if (active) setWarning(message(e, "Your saved progress could not be loaded."));
      }
      if (active) setLoad("ready");
    })();
    return () => { active = false; };
  }, [api, key]);

  const setCompleted = useCallback((sectionKey: string, completed: boolean) => {
    setSaveError(null);
    api.setCompleted(key, sectionKey, completed).then(
      (p) => setDone(new Set(p.completed_section_keys)),
      () => setSaveError("Could not save. Try again."),
    );
  }, [api, key]);

  const checkRecall = useCallback(async (sectionKey: string, answer: string) => {
    /* the server's verdict on the answer; the client never had the answer itself */
    const { correct, error, feedback, progress } = await api.recall(key, sectionKey, answer);
    setDone(new Set(progress.completed_section_keys));
    return { correct, error, feedback: feedback as ContentBlock[] };
  }, [api, key]);

  const startPractice = useCallback(() => {
    setPracticeBusy(true);
    setPracticeError(null);
    api.createPractice(key, lesson.practice.question_count).then(
      (session) => ready.current(session.session_id),
      (e) => { setPracticeError(message(e, "The practice session could not be started.")); setPracticeBusy(false); },
    );
  }, [api, key, lesson.practice.question_count]);

  const live = useMemo<LessonLive>(() => ({
    done,
    setCompleted,
    checkRecall,
    saveError,
    startPractice,
    practiceBusy,
    practiceError,
    practiceUnavailable: practiceUnavailable(lesson.practice),
    showDraftPill: lesson.development_preview,
  }), [checkRecall, done, lesson.development_preview, lesson.practice, practiceBusy, practiceError, saveError, setCompleted, startPractice]);

  return { load, warning, live };
}
