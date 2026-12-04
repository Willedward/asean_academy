import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { requireEnrolledLearner } from "@/lib/auth/learner";
import { livingIslandsUiEnabled } from "@/lib/features/living-islands-ui";

import { pilotDay } from "../../../../pilot-day";
import { StartCheckpointApp } from "./start-app";

export const metadata: Metadata = { title: "English checkpoint" };
export const dynamic = "force-dynamic";

/** Starts a stop's checkpoint, or goes on with the one in progress (port slice 7b). */
export default async function Page({
  params,
}: PageProps<"/islands/english/checkpoints/start/[moduleCode]">) {
  if (!livingIslandsUiEnabled()) notFound();
  const { moduleCode } = await params;
  const learner = await requireEnrolledLearner(
    `/islands/english/checkpoints/start/${encodeURIComponent(moduleCode)}`,
  );
  if (!learner) return null;
  return (
    <StartCheckpointApp
      studentId={learner.profile.learner_id}
      today={learner.clock?.local_date ?? pilotDay()}
      moduleCode={moduleCode}
    />
  );
}
