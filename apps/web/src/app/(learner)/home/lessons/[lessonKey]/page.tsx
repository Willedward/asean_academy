import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { requireEnrolledLearner } from "@/lib/auth/learner";
import { getVerifiedSession } from "@/lib/auth/session";
import { livingIslandsUiEnabled } from "@/lib/features/living-islands-ui";
import {
  getServerCourseMap,
  getServerLesson,
  ServerLearningApiError,
} from "@/lib/server/learning-api";
import { lessonPlace } from "@/living-islands/api/lesson-place";

import { pilotDay } from "../../pilot-day";
import { LessonApp } from "./lesson-app";
import { lockedFeature, PlanLockedPage } from "@/components/payments/plan-locked";

export const metadata: Metadata = { title: "Lesson" };
/* The flag and the sign-in are checked on every request, never at build time. */
export const dynamic = "force-dynamic";

/**
 * A maths lesson in the Living Islands UI (port slice 2), on the learner's
 * real lesson and progress. Practice still opens the current practice page
 * until slice 3.
 */
export default async function LivingIslandsLessonPage({
  params,
}: PageProps<"/home/lessons/[lessonKey]">) {
  if (!livingIslandsUiEnabled()) notFound();
  const { lessonKey } = await params;

  const learner = await requireEnrolledLearner(
    `/home/lessons/${encodeURIComponent(lessonKey)}`,
  );
  const session = await getVerifiedSession();
  if (!learner || !session) return null;

  let lesson;
  let place;
  try {
    lesson = await getServerLesson(session, lessonKey);
    place = lessonPlace(
      await getServerCourseMap(session, lesson.course_key),
      lesson.unit_key,
      lesson.stable_key,
    );
  } catch (error) {
    if (!(error instanceof ServerLearningApiError)) throw error;
    if (error.status === 404) notFound();
    // The free plan: a lesson after the first in its unit shows its lock, not an error.
    const locked = lockedFeature(error);
    if (locked) return <PlanLockedPage feature={locked} />;
    return (
      <main id="main-content" className="mx-auto max-w-xl p-8 text-center">
        <h1 className="text-xl font-bold">We could not open this lesson</h1>
        <p className="mt-2">
          Your progress is safe.{" "}
          <a className="underline" href="/home">
            Back to the map
          </a>
        </p>
        <p className="mt-2 text-sm">Reference: {error.requestId}</p>
      </main>
    );
  }

  return (
    <LessonApp
      studentId={learner.profile.learner_id}
      today={pilotDay()}
      access={learner.access ?? null}
      lesson={lesson}
      place={place}
    />
  );
}
