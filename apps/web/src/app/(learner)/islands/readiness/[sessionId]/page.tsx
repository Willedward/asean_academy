import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { requireEnrolledLearner } from "@/lib/auth/learner";
import { activeCourseKeys } from "@/lib/auth/learner-state";
import { getVerifiedSession } from "@/lib/auth/session";
import { livingIslandsUiEnabled } from "@/lib/features/living-islands-ui";
import {
  getServerCourseMap,
  getServerDiagnosticResult,
  getServerDiagnosticSession,
  getServerLearningHome,
  ServerLearningApiError,
} from "@/lib/server/learning-api";

import { pilotDay } from "../../pilot-day";
import { ReadinessApp } from "./readiness-app";

export const metadata: Metadata = { title: "Readiness check" };
/* The flag and the sign-in are checked on every request, never at build time. */
export const dynamic = "force-dynamic";

/**
 * One readiness check in the Living Islands UI (port slice 5): the questions
 * with the learner's saved answers, or the server's report once submitted.
 * The course maps let the report's "Start here" open the right lesson.
 */
export default async function LivingIslandsReadinessSessionPage({
  params,
}: PageProps<"/islands/readiness/[sessionId]">) {
  if (!livingIslandsUiEnabled()) notFound();
  const { sessionId } = await params;

  const learner = await requireEnrolledLearner(
    `/islands/readiness/${encodeURIComponent(sessionId)}`,
  );
  const session = await getVerifiedSession();
  if (!learner || !session) return null;

  let data;
  try {
    const diagnostic = await getServerDiagnosticSession(session, sessionId);
    const [result, home, courses] = await Promise.all([
      diagnostic.state === "submitted"
        ? getServerDiagnosticResult(session, sessionId)
        : Promise.resolve(null),
      getServerLearningHome(session),
      Promise.all(
        activeCourseKeys(learner).map((courseKey) =>
          getServerCourseMap(session, courseKey),
        ),
      ),
    ]);
    data = { diagnostic, result, home, courses };
  } catch (error) {
    if (!(error instanceof ServerLearningApiError)) throw error;
    if (error.status === 404) notFound();
    return (
      <main id="main-content" className="mx-auto max-w-xl p-8 text-center">
        <h1 className="text-xl font-bold">We could not open this check</h1>
        <p className="mt-2">
          Your answers are safe.{" "}
          <a className="underline" href="/islands">
            Back to the map
          </a>
        </p>
        <p className="mt-2 text-sm">Reference: {error.requestId}</p>
      </main>
    );
  }

  return (
    <ReadinessApp
      studentId={learner.profile.learner_id}
      today={pilotDay()}
      {...data}
    />
  );
}
