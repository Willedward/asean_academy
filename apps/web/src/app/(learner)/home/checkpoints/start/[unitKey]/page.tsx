import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { requireEnrolledLearner } from "@/lib/auth/learner";
import { livingIslandsUiEnabled } from "@/lib/features/living-islands-ui";

import { pilotDay } from "../../../pilot-day";
import { StartCheckpointApp } from "./start-app";
import { onFreePlan, PlanLockedPage } from "@/components/payments/plan-locked";

export const metadata: Metadata = { title: "Checkpoint" };
export const dynamic = "force-dynamic";

/**
 * Starts (or resumes) an island's checkpoint, then opens it (port slice 4).
 * The server returns the active session when there is one, refuses a locked
 * checkpoint and a passed one; the browser says why and goes back to the map.
 */
export default async function StartCheckpointPage({
  params,
}: PageProps<"/home/checkpoints/start/[unitKey]">) {
  if (!livingIslandsUiEnabled()) notFound();
  const { unitKey } = await params;
  const learner = await requireEnrolledLearner(
    `/home/checkpoints/start/${encodeURIComponent(unitKey)}`,
  );
  if (!learner) return null;
  // The free plan (paywall on only): this part of the course shows its lock, not an error.
  if (onFreePlan(learner.access)) return <PlanLockedPage feature="checkpoints" />;
  return (
    <StartCheckpointApp
      studentId={learner.profile.learner_id}
      today={pilotDay()}
      unitKey={unitKey}
    />
  );
}
