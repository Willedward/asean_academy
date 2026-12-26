import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { requireEnrolledLearner } from "@/lib/auth/learner";
import { getVerifiedSession } from "@/lib/auth/session";
import { livingIslandsUiEnabled } from "@/lib/features/living-islands-ui";
import {
  getServerEnglishCourseMap,
  ServerLearningApiError,
} from "@/lib/server/learning-api";

import { pilotDay } from "../../../../pilot-day";
import { StartCheckpointApp } from "./start-app";
import { onFreePlan, PlanLockedPage } from "@/components/payments/plan-locked";

export const metadata: Metadata = { title: "English checkpoint" };
export const dynamic = "force-dynamic";

/** Starts a stop's checkpoint, or goes on with the one in progress (port slice 7b). */
export default async function Page({
  params,
}: PageProps<"/home/english/checkpoints/start/[moduleCode]">) {
  if (!livingIslandsUiEnabled()) notFound();
  const { moduleCode } = await params;
  const learner = await requireEnrolledLearner(
    `/home/english/checkpoints/start/${encodeURIComponent(moduleCode)}`,
  );
  if (!learner) return null;
  // The free plan (paywall on only): this part of the course shows its lock, not an error.
  if (onFreePlan(learner.access)) return <PlanLockedPage feature="english" />;
  /* A stop that is not on the course is not found. A real stop without a
     checkpoint yet still says "still being written" (start-app.tsx). */
  const session = await getVerifiedSession();
  const map = session
    ? await getServerEnglishCourseMap(session).catch((error: unknown) => {
        if (error instanceof ServerLearningApiError) return null;
        throw error;
      })
    : null;
  if (map && !map.modules.some((m) => m.module_code === moduleCode))
    notFound();
  return (
    <StartCheckpointApp
      studentId={learner.profile.learner_id}
      today={learner.clock?.local_date ?? pilotDay()}
      moduleCode={moduleCode}
    />
  );
}
