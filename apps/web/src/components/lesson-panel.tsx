"use client";

import {
  ArrowLeft,
  CircleAlert,
  Clock3,
  Construction,
  PlayCircle,
  RefreshCw,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import {
  LiveLessonError,
  LiveLessonLoading,
  LiveLessonLocked,
  LiveLessonView,
} from "@/beta-kit/live/live-lesson-view";
import {
  LessonContent,
  type LessonContentApi,
} from "@/components/lesson-content";
import { LessonMediaPanel } from "@/components/lesson-media-panel";
import { Button } from "@/components/ui/button";
import { getLesson, type LessonResponse } from "@/lib/api/course";
import {
  createPracticeSession,
  type PracticeSessionResponse,
} from "@/lib/api/practice";
import { startLesson, type LessonProgressResponse } from "@/lib/api/progress";
import { ApiRequestError } from "@/lib/api/errors";

type Props = {
  lessonKey: string;
  appearance?: "established" | "nextscholar";
  loadLesson?: (lessonKey: string) => Promise<LessonResponse>;
  startSession?: (
    lessonKey: string,
    questionCount?: number,
  ) => Promise<PracticeSessionResponse>;
  recordStart?: (lessonKey: string) => Promise<LessonProgressResponse>;
  sectionApi?: LessonContentApi;
};

export function LessonPanel(props: Props) {
  return <LessonPanelContent key={props.lessonKey} {...props} />;
}

function LessonPanelContent({
  lessonKey,
  appearance = "established",
  loadLesson = getLesson,
  startSession = createPracticeSession,
  recordStart = startLesson,
  sectionApi,
}: Props) {
  const router = useRouter();
  const [lesson, setLesson] = useState<LessonResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const [startingPractice, setStartingPractice] = useState(false);
  const [progressWarning, setProgressWarning] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const [practiceError, setPracticeError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const result = await loadLesson(lessonKey);
        if (!active) return;
        try {
          await recordStart(result.stable_key);
        } catch (caught: unknown) {
          if (!active) return;
          if (
            caught instanceof ApiRequestError &&
            caught.code === "lesson_locked"
          ) {
            setLocked(true);
            return;
          }
          setProgressWarning(
            caught instanceof Error
              ? caught.message
              : "Lesson progress could not be recorded.",
          );
        }
        if (active) setLesson(result);
      } catch (caught: unknown) {
        if (active)
          setError(
            caught instanceof Error
              ? caught.message
              : "The lesson could not be loaded.",
          );
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [lessonKey, loadLesson, recordStart, reload]);

  async function beginPractice() {
    if (!lesson) return;
    setStartingPractice(true);
    setPracticeError(null);
    try {
      const session = await startSession(
        lesson.stable_key,
        lesson.practice.question_count,
      );
      router.push(`/practice/${session.session_id}`);
    } catch (caught: unknown) {
      setPracticeError(
        caught instanceof Error
          ? caught.message
          : "The practice session could not be started.",
      );
      setStartingPractice(false);
    }
  }

  const retry = () => {
    setError(null);
    setLesson(null);
    setLocked(false);
    setProgressWarning(null);
    setPracticeError(null);
    setReload((value) => value + 1);
  };

  if (locked) {
    if (appearance === "nextscholar") return <LiveLessonLocked />;
    return (
      <div className="status-card border-amber-200 bg-amber-50" role="status">
        <div className="grow">
          <p className="status-title">Lesson locked</p>
          <p className="status-copy">
            Reach proficiency in the prerequisite lesson before starting this
            lesson. Your course map shows what is available now.
          </p>
        </div>
        <Link href="/learn" className="font-semibold text-teal-800 underline">
          Go to learning
        </Link>
      </div>
    );
  }

  if (error) {
    if (appearance === "nextscholar") {
      return <LiveLessonError message={error} onRetry={retry} />;
    }
    return (
      <div className="status-card border-rose-200 bg-rose-50" role="alert">
        <CircleAlert aria-hidden="true" className="size-5 text-rose-700" />
        <div className="grow">
          <p className="status-title">Lesson unavailable</p>
          <p className="status-copy">{error}</p>
        </div>
        <Button variant="outline" onClick={retry}>
          <RefreshCw aria-hidden="true" className="mr-2 size-4" />
          Retry
        </Button>
        <Link href="/learn" className="font-semibold text-teal-800 underline">
          Back to learning
        </Link>
      </div>
    );
  }
  if (!lesson) {
    return appearance === "nextscholar" ? (
      <LiveLessonLoading />
    ) : (
      <div className="status-card animate-pulse" role="status">
        Loading lesson…
      </div>
    );
  }

  if (appearance === "nextscholar") {
    return (
      <LiveLessonView
        lesson={lesson}
        progressWarning={progressWarning}
        practiceError={practiceError}
        sectionApi={sectionApi}
        startingPractice={startingPractice}
        onStartPractice={() => void beginPractice()}
      />
    );
  }

  return (
    <article className="space-y-7">
      <Link
        className="inline-flex items-center gap-2 text-sm font-semibold text-teal-800 hover:underline"
        href="/learn"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        Back to course map
      </Link>
      {lesson.development_preview && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
          <strong>Draft lesson shell.</strong> This route is visible only
          because local draft preview is enabled.
        </div>
      )}
      {progressWarning ? (
        <div
          className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
          role="status"
        >
          {progressWarning}
        </div>
      ) : null}
      <header>
        <div className="mb-3 flex flex-wrap gap-2 text-sm font-semibold text-teal-700">
          <span>Lesson {lesson.position}</span>
          <span>·</span>
          <span>Outcome {lesson.outcomes.join(", ")}</span>
          <span>·</span>
          <span className="inline-flex items-center gap-1">
            <Clock3 aria-hidden="true" className="size-4" />
            {lesson.estimated_minutes} minutes planned
          </span>
        </div>
        <h1 className="m-0 text-4xl font-black tracking-[-0.035em] sm:text-5xl">
          {lesson.title}
        </h1>
        <p className="max-w-3xl text-lg leading-8 text-slate-600">
          {lesson.summary}
        </p>
      </header>
      <section
        className="rounded-2xl border border-slate-200 bg-white p-6"
        aria-labelledby="objectives-title"
      >
        <h2 id="objectives-title" className="mt-0 text-xl font-extrabold">
          Learning objectives
        </h2>
        <ul className="mb-0 space-y-2 pl-5 text-slate-700">
          {lesson.objectives.map((objective) => (
            <li key={objective}>{objective}</li>
          ))}
        </ul>
      </section>
      {lesson.sections.length ? (
        <>
          <LessonMediaPanel />
          <LessonContent
            api={sectionApi}
            assets={lesson.assets}
            lessonKey={lesson.stable_key}
            sections={lesson.sections}
          />
        </>
      ) : lesson.learning_material_state === "pending" ? (
        <section
          className="rounded-3xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center"
          aria-labelledby="material-title"
        >
          <Construction
            aria-hidden="true"
            className="mx-auto size-9 text-amber-700"
          />
          <h2 id="material-title" className="mb-2 text-2xl font-extrabold">
            Lesson material is being prepared
          </h2>
          <p className="mx-auto max-w-xl text-slate-600">
            Video, explanations, worked examples and recall checks can be added
            later. This placeholder contains no invented teaching material.
          </p>
        </section>
      ) : null}
      <section
        className="rounded-2xl border border-slate-200 bg-white p-6"
        aria-labelledby="practice-title"
      >
        <h2 id="practice-title" className="mt-0 text-xl font-extrabold">
          Guided practice
        </h2>
        <p className="text-slate-600">
          {lesson.practice.question_count} typed-answer questions are allocated
          to this lesson.
          {lesson.practice.development_available
            ? " You can exercise the complete flow locally while the questions remain drafts."
            : " Practice unlocks for learners after the lesson and question revisions are reviewed."}
        </p>
        {practiceError ? (
          <p role="alert" className="text-rose-700">
            Practice could not be started. {practiceError}
          </p>
        ) : null}
        {lesson.practice.available || lesson.practice.development_available ? (
          <Button
            disabled={startingPractice}
            onClick={() => void beginPractice()}
          >
            <PlayCircle aria-hidden="true" className="mr-2 size-4" />
            {startingPractice
              ? "Starting practice…"
              : lesson.practice.development_available
                ? "Start draft practice"
                : "Start practice"}
          </Button>
        ) : (
          <Button disabled>
            <PlayCircle aria-hidden="true" className="mr-2 size-4" />
            Practice unavailable
          </Button>
        )}
      </section>
    </article>
  );
}
