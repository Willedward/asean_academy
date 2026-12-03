import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { requireEnrolledLearner } from "@/lib/auth/learner";
import { activeCourseKeys } from "@/lib/auth/learner-state";
import { getVerifiedSession } from "@/lib/auth/session";
import { livingIslandsUiEnabled } from "@/lib/features/living-islands-ui";
import {
  getServerCourseMap,
  getServerLearningHome,
  getServerReviewQueue,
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
  ])
    .then(([home, courses]) => ({ home, courses, error: null }))
    .catch((error: unknown) => ({ home: null, courses: null, error }));
  /* port slice 3b: the review queue (active and cleared). Not essential to the map: if it fails the Try again page
     says it could not load and the map still draws. */
  const [reviewQueue, reviewCleared] = await Promise.all([
    getServerReviewQueue(session).catch(() => null),
    getServerReviewQueue(session, { state: "cleared" }).catch(() => null),
  ]);

  if (result.error || !result.home || !result.courses) {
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
      today={pilotDay()}
      home={result.home}
      courses={result.courses}
      reviewQueue={reviewQueue}
      reviewCleared={reviewCleared}
    />
  );
}
