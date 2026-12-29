import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { requireEnrolledLearner } from "@/lib/auth/learner";
import { livingIslandsUiEnabled } from "@/lib/features/living-islands-ui";

import { pilotDay } from "../../../pilot-day";
import { EnglishPracticeApp } from "./practice-app";
import { onFreePlan, PlanLockedPage } from "@/components/payments/plan-locked";

export const metadata: Metadata = { title: "English practice" };
export const dynamic = "force-dynamic";

/** An English practice paper; the server picks and marks each question (port slice 7a). */
export default async function EnglishPracticePage({
  params,
}: PageProps<"/home/english/practice/[sessionId]">) {
  if (!livingIslandsUiEnabled()) notFound();
  const { sessionId } = await params;
  const learner = await requireEnrolledLearner(
    `/home/english/practice/${encodeURIComponent(sessionId)}`,
  );
  if (!learner) return null;
  // The free plan (paywall on only): this part of the course shows its lock, not an error.
  if (onFreePlan(learner.access)) return <PlanLockedPage feature="english" />;
  return (
    <EnglishPracticeApp
      studentId={learner.profile.learner_id}
      today={learner.clock?.local_date ?? pilotDay()}
      sessionId={sessionId}
    />
  );
}
