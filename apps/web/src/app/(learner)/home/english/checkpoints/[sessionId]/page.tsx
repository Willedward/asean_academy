import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { requireEnrolledLearner } from "@/lib/auth/learner";
import { livingIslandsUiEnabled } from "@/lib/features/living-islands-ui";

import { pilotDay } from "../../../pilot-day";
import { EnglishCheckpointApp } from "./checkpoint-app";
import { onFreePlan, PlanLockedPage } from "@/components/payments/plan-locked";

export const metadata: Metadata = { title: "English checkpoint" };
export const dynamic = "force-dynamic";

/** An English checkpoint; the server marks it and decides the pass (port slice 7b). */
export default async function Page({
  params,
}: PageProps<"/home/english/checkpoints/[sessionId]">) {
  if (!livingIslandsUiEnabled()) notFound();
  const { sessionId } = await params;
  const learner = await requireEnrolledLearner(
    `/home/english/checkpoints/${encodeURIComponent(sessionId)}`,
  );
  if (!learner) return null;
  // The free plan (paywall on only): this part of the course shows its lock, not an error.
  if (onFreePlan(learner.access)) return <PlanLockedPage feature="english" />;
  return (
    <EnglishCheckpointApp
      studentId={learner.profile.learner_id}
      today={learner.clock?.local_date ?? pilotDay()}
      sessionId={sessionId}
    />
  );
}
