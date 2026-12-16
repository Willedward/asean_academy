import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { requireEnrolledLearner } from "@/lib/auth/learner";
import { livingIslandsUiEnabled } from "@/lib/features/living-islands-ui";

import { pilotDay } from "../../pilot-day";
import { PracticeApp } from "./practice-app";

export const metadata: Metadata = { title: "Practice" };
/* The flag and the sign-in are checked on every request, never at build time. */
export const dynamic = "force-dynamic";

/**
 * A practice or review paper in the Living Islands UI (port slice 3a), on a
 * real session. The browser loads one question at a time and the server marks
 * every answer; a reload resumes at the same question.
 */
export default async function LivingIslandsPracticePage({
  params,
}: PageProps<"/home/practice/[sessionId]">) {
  if (!livingIslandsUiEnabled()) notFound();
  const { sessionId } = await params;
  const learner = await requireEnrolledLearner(
    `/home/practice/${encodeURIComponent(sessionId)}`,
  );
  if (!learner) return null;
  return (
    <PracticeApp
      studentId={learner.profile.learner_id}
      today={pilotDay()}
      access={learner.access ?? null}
      sessionId={sessionId}
    />
  );
}
