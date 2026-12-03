import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { requireEnrolledLearner } from "@/lib/auth/learner";
import { activeCourseKeys } from "@/lib/auth/learner-state";
import { getVerifiedSession } from "@/lib/auth/session";
import { livingIslandsUiEnabled } from "@/lib/features/living-islands-ui";
import {
  getServerCourseMap,
  getServerEnglishCourseMap,
  getServerEnglishProgress,
  getServerLearningHome,
  getServerPracticeDays,
  getServerProgress,
  ServerLearningApiError,
} from "@/lib/server/learning-api";

import { LivingIslandsApp } from "./islands-app";
import { pilotDay } from "./pilot-day";

export const metadata: Metadata = { title: "Living Islands" };
/* The flag and the sign-in are checked on every request, never at build time. */
export const dynamic = "force-dynamic";


/**
 * The Living Islands learner UI (port slice 1): the map on the signed-in
 * learner's own profile and course progress, behind the flag, sign-in and
 * enrolment. Lessons, practice and the other screens still open the pages of
 * the app as it is today until their slices land.
 */
export default async function LivingIslandsPage() {
  if (!livingIslandsUiEnabled()) notFound();

  const learner = await requireEnrolledLearner("/islands");
  const session = await getVerifiedSession();
  if (!learner || !session) return null;

  const result = await Promise.all([
    getServerLearningHome(session),
    Promise.all(
      activeCourseKeys(learner).map((courseKey) =>
        getServerCourseMap(session, courseKey),
      ),
    ),
    getServerProgress(session),
    getServerPracticeDays(session),
    /* English is a separate course: if it cannot load, the maths map still opens */
    Promise.all([
      getServerEnglishCourseMap(session),
      getServerEnglishProgress(session),
    ])
      .then(([map, progress]) => ({ map, progress }))
      .catch((error: unknown) => {
        if (error instanceof ServerLearningApiError) return null;
        throw error;
      }),
  ])
    .then(([home, courses, progress, practiceDays, english]) => ({
      home,
      courses,
      progress,
      practiceDays,
      english,
      error: null,
    }))
    .catch((error: unknown) => ({
      home: null,
      courses: null,
      progress: null,
      practiceDays: null,
      english: null,
      error,
    }));

  if (
    result.error ||
    !result.home ||
    !result.courses ||
    !result.progress ||
    !result.practiceDays
  ) {
    if (result.error && !(result.error instanceof ServerLearningApiError))
      throw result.error;
    return (
      <main id="main-content" className="mx-auto max-w-xl p-8 text-center">
        <h1 className="text-xl font-bold">We could not load your map</h1>
        <p className="mt-2">
          Your progress is safe. Try again in a moment, or open{" "}
          <a className="underline" href="/learn">
            your lessons
          </a>
          .
        </p>
        {result.error instanceof ServerLearningApiError && (
          <p className="mt-2 text-sm">Reference: {result.error.requestId}</p>
        )}
      </main>
    );
  }

  return (
    <LivingIslandsApp
      profile={learner.profile}
      preferences={learner.preferences}
      today={result.home.clock?.local_date ?? pilotDay()}
      home={result.home}
      courses={result.courses}
      progress={result.progress}
      practiceDays={result.practiceDays}
      english={result.english}
    />
  );
}
