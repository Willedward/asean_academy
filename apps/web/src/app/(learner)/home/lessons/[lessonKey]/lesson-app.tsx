"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";

import { TutorContent } from "@/components/tutor-content";
import { useLiveLessonTutor } from "@/living-islands/api/use-live-tutor";
import { AssetContext } from "@/living-islands/components/blocks";
import { LiveFrame } from "@/living-islands/components/live-frame";
import {
  assetResolver,
  lessonFromApi,
  type ApiLesson,
} from "@/living-islands/api/content";
import type { LessonPlace } from "@/living-islands/api/lesson-place";
import { useLiveLesson } from "@/living-islands/api/use-live-lesson";
import { StudentSession } from "@/living-islands/lib/student-session";
import type { ServerAccess } from "@/living-islands/billing/plan-store";
import { PlanLockLayer } from "@/living-islands/components/plan-lock-layer";
import { LessonScreen, type LessonTutorWhere } from "@/living-islands/screens/lesson-screen";
import { LiveTutorPanel } from "@/living-islands/screens/tutor-panel-live";

/** The lesson screen on real data, inside a StudentSession (audit F-024). */
export function LessonApp({
  studentId,
  today,
  access = null,
  lesson,
  place,
}: {
  studentId: string;
  today: string;
  /** The plan from /me, only while the paywall is on. */
  access?: ServerAccess | null;
  lesson: ApiLesson;
  place: LessonPlace;
}) {
  return (
    <StudentSession
      studentId={studentId}
      today={today}
      access={access}
      fallback={
        <p role="status" className="p-8 text-center">
          Loading
        </p>
      }
    >
      <LiveLesson lesson={lesson} place={place} />
      <PlanLockLayer />
    </StudentSession>
  );
}

/** "Ask about this lesson": the real tutor, pinned to this lesson. The server checks the parent switch, the plan,
 *  that the lesson is published, and the off-topic strikes. */
function LessonTutor({
  lessonKey,
  open,
  onClose,
  where,
}: {
  lessonKey: string;
  open: boolean;
  onClose: () => void;
  where: () => LessonTutorWhere;
}) {
  const router = useRouter();
  const tutor = useLiveLessonTutor(lessonKey, open, () =>
    router.push(`/login?next=${encodeURIComponent(`/home/lessons/${lessonKey}`)}`), where);
  if (!open) return null;
  return (
    <LiveTutorPanel
      place="lesson"
      tutor={tutor}
      content={(blocks) => <TutorContent blocks={blocks} />}
      onClose={onClose}
    />
  );
}

function LiveLesson({
  lesson,
  place,
}: {
  lesson: ApiLesson;
  place: LessonPlace;
}) {
  const router = useRouter();
  const back = useCallback(() => {
    const year = /^mixed([12])-/.exec(lesson.stable_key)?.[1];
    router.push(year ? `/home/mixed/${year}` : "/home");
    router.refresh();
  }, [router, lesson.stable_key]);
  /* port slice 3a: the practice paper opens in the new UI */
  const practise = useCallback(
    (sessionId: string) =>
      router.push(`/home/practice/${encodeURIComponent(sessionId)}`),
    [router],
  );
  const { load, warning, live } = useLiveLesson(lesson, practise);

  if (load === "locked") {
    return (
      <main id="main-content" className="mx-auto max-w-xl p-8 text-center">
        <h1 className="text-xl font-bold">This lesson is still locked</h1>
        <p className="mt-2">
          {lesson.unit_key.endsWith("-mixed")
            ? "Finish every island in this level first."
            : "Get the lesson before it to Learned first."}{" "}
          <a className="underline" href="/home">
            Back to the map
          </a>
        </p>
      </main>
    );
  }
  if (load === "loading")
    return (
      <p role="status" className="p-8 text-center">
        Loading
      </p>
    );

  return (
    <LiveFrame>
      {warning && (
        <p
          role="status"
          className="absolute left-0 right-0 top-0 z-[30] bg-amber-100 px-4 py-1 text-center text-sm text-amber-950"
        >
          {warning}
        </p>
      )}
      <AssetContext.Provider
        value={assetResolver("lesson", lesson.stable_key, lesson.assets)}
      >
        <LessonScreen
          lesson={lesson.sections.length ? lessonFromApi(lesson) : null}
          position={place.position}
          count={place.count}
          plannedTitle={lesson.title}
          islandLabel={place.islandLabel}
          stage={0}
          onBack={back}
          onPractice={live.startPractice}
          live={live}
          lessonTutor={(panel) => (
            <LessonTutor key={lesson.stable_key} lessonKey={lesson.stable_key} {...panel} />
          )}
        />
      </AssetContext.Provider>
    </LiveFrame>
  );
}
