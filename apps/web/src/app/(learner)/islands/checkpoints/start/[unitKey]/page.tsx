import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { requireEnrolledLearner } from "@/lib/auth/learner";
import { livingIslandsUiEnabled } from "@/lib/features/living-islands-ui";

import { pilotDay } from "../../../pilot-day";
import { StartCheckpointApp } from "./start-app";

export const metadata: Metadata = { title: "Checkpoint" };
export const dynamic = "force-dynamic";

/**
 * Starts (or resumes) an island's checkpoint, then opens it (port slice 4).
 * The server returns the active session when there is one, refuses a locked
 * checkpoint and a passed one; the browser says why and goes back to the map.
 */
export default async function StartCheckpointPage({
  params,
}: PageProps<"/islands/checkpoints/start/[unitKey]">) {
  if (!livingIslandsUiEnabled()) notFound();
  const { unitKey } = await params;
  const learner = await requireEnrolledLearner(
    `/islands/checkpoints/start/${encodeURIComponent(unitKey)}`,
  );
  if (!learner) return null;
  return (
    <StartCheckpointApp
      studentId={learner.profile.learner_id}
      today={pilotDay()}
      unitKey={unitKey}
    />
  );
}
