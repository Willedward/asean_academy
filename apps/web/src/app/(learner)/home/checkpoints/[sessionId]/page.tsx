import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { requireEnrolledLearner } from "@/lib/auth/learner";
import { getVerifiedSession } from "@/lib/auth/session";
import { livingIslandsUiEnabled } from "@/lib/features/living-islands-ui";
import {
  getServerCourseMap,
  getServerPracticeSession,
  getServerProgress,
  ServerLearningApiError,
} from "@/lib/server/learning-api";
import { checkpointPlace } from "@/living-islands/api/checkpoint-place";

import { pilotDay } from "../../pilot-day";
import { CheckpointApp } from "./checkpoint-app";
import { onFreePlan, PlanLockedPage } from "@/components/payments/plan-locked";

export const metadata: Metadata = { title: "Checkpoint" };
/* The flag and the sign-in are checked on every request, never at build time. */
export const dynamic = "force-dynamic";

/**
 * An island checkpoint in the Living Islands UI (port slice 4), on a real
 * session. The server marks every answer and decides pass or fail.
 */
export default async function LivingIslandsCheckpointPage({
  params,
}: PageProps<"/home/checkpoints/[sessionId]">) {
  if (!livingIslandsUiEnabled()) notFound();
  const { sessionId } = await params;
  const learner = await requireEnrolledLearner(
    `/home/checkpoints/${encodeURIComponent(sessionId)}`,
  );
  const session = await getVerifiedSession();
  if (!learner || !session) return null;
  // The free plan (paywall on only): this part of the course shows its lock, not an error.
  if (onFreePlan(learner.access)) return <PlanLockedPage feature="checkpoints" />;

  let place;
  try {
    const practice = await getServerPracticeSession(session, sessionId);
    if (practice.mode !== "checkpoint" || !practice.unit_key) notFound();
    const unitKey = practice.unit_key;
    const progress = await getServerProgress(session);
    const courseKey =
      progress.checkpoints.find((c) => c.unit_key === unitKey)?.course_key ??
      progress.course_key;
    place = checkpointPlace(
      await getServerCourseMap(session, courseKey),
      unitKey,
      progress,
    );
    if (!place) notFound();
  } catch (error) {
    if (!(error instanceof ServerLearningApiError)) throw error;
    if (error.status === 404) notFound();
    return (
      <main id="main-content" className="mx-auto max-w-xl p-8 text-center">
        <h1 className="text-xl font-bold">We could not open this checkpoint</h1>
        <p className="mt-2">
          Your answers are safe.{" "}
          <a className="underline" href="/home">
            Back to the map
          </a>
        </p>
        <p className="mt-2 text-sm">Reference: {error.requestId}</p>
      </main>
    );
  }

  return (
    <CheckpointApp
      studentId={learner.profile.learner_id}
      today={pilotDay()}
      sessionId={sessionId}
      place={place}
    />
  );
}
