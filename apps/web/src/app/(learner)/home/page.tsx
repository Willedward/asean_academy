import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { RenewalReminder } from "@/components/payments/renewal-reminder";
import { AppNudges } from "@/components/phone-app/app-nudges";
import { TryLessonAutoClaim } from "@/components/try-lesson/try-lesson-claim";
import { requireEnrolledLearner } from "@/lib/auth/learner";
import { activeCourseKeys } from "@/lib/auth/learner-state";
import { getVerifiedSession } from "@/lib/auth/session";
import { livingIslandsUiEnabled } from "@/lib/features/living-islands-ui";
import { installAppEnabled, webPushEnabled } from "@/lib/features/phone-app";
import { tryLessonEnabled } from "@/lib/features/try-lesson";
import {
  getServerCourseMap,
  getServerEnglishCourseMap,
  getServerEnglishProgress,
  getServerLearningHome,
  getServerReviewQueue,
  getServerPracticeDays,
  getServerProgress,
  ServerLearningApiError,
} from "@/lib/server/learning-api";
import { learnerGatMode } from "@/lib/server/gat-preview";
import { learnerLeagueMode } from "@/lib/server/league-preview";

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
export default async function LivingIslandsPage({ searchParams }: PageProps<"/home">) {
  if (!livingIslandsUiEnabled()) notFound();
  const query = await searchParams;
  const openOn = query.subject === "english" ? "english" : query.subject === "gat" ? "patterns" : "maths";
  /* "/home?page=practise": standalone screens (mocks, mixed islands) link back to a page of the shell */
  const openPage = typeof query.page === "string" && ["plan", "practise", "me"].includes(query.page) ? (query.page as "plan" | "practise" | "me") : undefined;

  const learner = await requireEnrolledLearner("/home");
  const session = await getVerifiedSession();
  if (!learner || !session) return null;

  /* The review queue is optional: a failure must not block the map. It loads alongside the rest. */
  const reviews = Promise.all([
    getServerReviewQueue(session).catch(() => null),
    getServerReviewQueue(session, { state: "cleared" }).catch(() => null),
  ]);
  const result = await Promise.all([
    getServerLearningHome(session),
    Promise.all(
      activeCourseKeys(learner).map((courseKey) =>
        getServerCourseMap(session, courseKey),
      ),
    ),
    getServerProgress(session),
    getServerPracticeDays(session),
    learnerLeagueMode(session),
    learnerGatMode(session),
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
    .then(([home, courses, progress, practiceDays, leagueMode, gatMode, english]) => ({
      hasLeague: leagueMode !== null,
      leagueMode,
      home,
      courses,
      progress,
      practiceDays,
      gatMode,
      english,
      error: null,
    }))
    .catch((error: unknown) => ({
      home: null,
      courses: null,
      progress: null,
      practiceDays: null,
      hasLeague: false,
      leagueMode: null,
      gatMode: null,
      english: null,
      error,
    }));
  const [reviewQueue, reviewCleared] = await reviews;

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
      <main
        id="main-content"
        className="mx-auto max-w-xl p-8 text-center"
        data-request-id={result.error instanceof ServerLearningApiError ? result.error.requestId : undefined}
      >
        <h1 className="text-xl font-bold">We could not load your map</h1>
        <p className="mt-2">
          Your progress is safe. Wait a moment, then{" "}
          <a className="underline" href="/home">
            try again
          </a>
          .
        </p>
      </main>
    );
  }

  return (
    <>
    <RenewalReminder access={learner.access} />
    {/* A free lesson done before sign-up on this device is saved by itself (off unless the switch is on). */}
    {tryLessonEnabled() ? <TryLessonAutoClaim /> : null}
    {installAppEnabled() || webPushEnabled() ? (
      <AppNudges install={installAppEnabled()} reminders={webPushEnabled()} />
    ) : null}
    <LivingIslandsApp
      profile={learner.profile}
      access={learner.access ?? null}
      preferences={learner.preferences}
      today={result.home.clock?.local_date ?? pilotDay()}
      home={result.home}
      courses={result.courses}
      reviewQueue={reviewQueue}
      reviewCleared={reviewCleared}
      progress={result.progress}
      practiceDays={result.practiceDays}
      hasLeague={result.hasLeague}
      leagueMode={result.leagueMode}
      gatMode={result.gatMode}
      english={result.english}
      openOn={openOn}
      openPage={openPage}
    />
    </>
  );
}
