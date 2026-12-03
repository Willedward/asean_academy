/* ------------------------------------------------------------------------------------------------
 * The English course from the learning API (port slice 7a, 3 Dec 2026). Pure: no React, no fetching.
 * Modules are matched to the harbour stops by module_code (E0 to E9), never by position. The API never sends an
 * answer: a question carries its prompt, options and passage, and the server marks it (audit F-02). Nothing here or
 * in the /islands/english routes may import the bundled course (english-live.test.ts checks it).
 * ---------------------------------------------------------------------------------------------- */
import type { components } from "@/lib/api/schema";

import { MODULES } from "../course";
import type { MapProgress } from "../api-types";

export type ApiEnglishCourseMap = components["schemas"]["EnglishCourseMapResponse"];
export type ApiEnglishProgress = components["schemas"]["EnglishProgressResponse"];
type ApiModule = ApiEnglishCourseMap["modules"][number];
type ApiCheckpoint = ApiEnglishProgress["checkpoints"][number];

const DONE = new Set<string>(["proficient", "mastered"]);

export interface LiveEnglishLesson {
  key: string;
  /** e.g. "E1.3". */
  code: string;
  position: number;
  title: string;
  outcome: string;
  routes: string[];
  /** Written, and open to this learner. */
  ready: boolean;
  started: boolean;
  done: boolean;
  /** Questions from this lesson waiting to be tried again. */
  retries: number;
}
export interface LiveEnglishModule {
  code: string;
  title: string;
  purpose: string;
  stage: string;
  lessons: LiveEnglishLesson[];
  checkpoint: { state: ApiCheckpoint["state"]; questions: number; passMark: number } | null;
  done: boolean;
}

function moduleFromApi(m: ApiModule, checkpoint: ApiCheckpoint | undefined): LiveEnglishModule {
  const lessons = [...m.lessons].sort((a, b) => a.position - b.position).map((l): LiveEnglishLesson => ({
    key: l.stable_key,
    code: l.lesson_code,
    position: l.position,
    title: l.title,
    outcome: l.outcome,
    routes: l.route_tags,
    ready: l.authored && l.available,
    started: l.progress_state !== "not_started",
    done: DONE.has(l.progress_state),
    retries: l.retry_question_count,
  }));
  /* a stop with a checkpoint is done when it is passed; one without (E0) when every lesson is learned */
  const done = checkpoint ? checkpoint.state === "passed" : lessons.length > 0 && lessons.every((l) => l.done);
  return {
    code: m.module_code, title: m.title, purpose: m.purpose, stage: m.stage, lessons, done,
    checkpoint: checkpoint ? { state: checkpoint.state, questions: checkpoint.question_count, passMark: checkpoint.passing_percentage } : null,
  };
}

/** The learner's English modules, in the order the course lists them. */
export function liveEnglishModules(map: ApiEnglishCourseMap, progress: ApiEnglishProgress): LiveEnglishModule[] {
  const checkpoints = new Map(progress.checkpoints.map((c) => [c.module_code, c]));
  return [...map.modules].sort((a, b) => a.position - b.position).map((m) => moduleFromApi(m, checkpoints.get(m.module_code)));
}

/** The lesson to open next in a module: the first one that is ready and not learned yet, else the first ready one. */
export function nextEnglishLesson(m: LiveEnglishModule): LiveEnglishLesson | undefined {
  return m.lessons.find((l) => l.ready && !l.done) ?? m.lessons.find((l) => l.ready);
}

/** The server would let the learner take (or go on with) this stop's checkpoint. */
export const checkpointOpen = (m: LiveEnglishModule) => m.checkpoint?.state === "available" || m.checkpoint?.state === "in_progress";

export const englishCheckpointHref = (moduleCode: string) => `/islands/english/checkpoints/start/${encodeURIComponent(moduleCode)}`;

/** Where the learner is in the harbour. The word chest and harbour board have no backend, so they are hidden. */
export function englishProgressFromApi(modules: LiveEnglishModule[]): MapProgress["english"] {
  const stop = (code: string) => MODULES.findIndex((m) => m.code === code);
  const placed = modules.filter((m) => stop(m.code) >= 0);
  /* the first stop with something to do now: a lesson to learn, or a checkpoint that is open */
  const current =
    placed.find((m) => !m.done && (m.lessons.some((l) => l.ready && !l.done) || checkpointOpen(m)))
    ?? placed.find((m) => !m.done && m.lessons.some((l) => l.ready))
    ?? placed.find((m) => !m.done)
    ?? placed.at(-1);
  return {
    module: current ? stop(current.code) : 0,
    lesson: (current && nextEnglishLesson(current)?.position) ?? 1,
    done: placed.filter((m) => m.done).map((m) => stop(m.code)),
    wordsMet: 0,
    wordsDue: 0,
    board: [],
    hideWordTools: true,
    ...(current && checkpointOpen(current) ? { checkpoint: true } : {}),
  };
}

/** Where an "english-…" button goes, or null when it is not ported yet (essays and reviews). A checkpoint target
 *  names the module ("english-checkpoint:E1"); the server picks the form. */
export function englishAnswer(target: string, modules: LiveEnglishModule[]): { href: string } | { say: string } | null {
  const [what, code, n] = target.split(":");
  if (what === "english-readiness") return { href: "/islands/english/readiness" };
  if (what !== "english-lesson" && what !== "english-practice" && what !== "english-checkpoint") return null;
  const m = modules.find((x) => x.code === code);
  if (!m) return { say: "This stop is still being written." };
  if (what === "english-checkpoint") {
    if (m.checkpoint?.state === "passed") return { say: `You have passed the ${m.title} checkpoint.` };
    return checkpointOpen(m) ? { href: englishCheckpointHref(m.code) } : { say: "Learn every lesson at this stop first." };
  }
  if (what === "english-lesson" && n !== undefined) {
    const lesson = m.lessons.find((l) => l.position === Number(n));
    return lesson?.ready ? { href: `/islands/english/lessons/${encodeURIComponent(lesson.key)}` } : { say: "This lesson is still being written." };
  }
  return { href: `/islands/english/${encodeURIComponent(m.code)}` };
}

/** The map, opened on the English harbour. */
export const ENGLISH_HOME = "/islands?subject=english";
