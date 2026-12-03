import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { requireEnrolledLearner } from "@/lib/auth/learner";
import { livingIslandsUiEnabled } from "@/lib/features/living-islands-ui";

import { pilotDay } from "../pilot-day";
import { ReportsApp } from "./reports-app";

export const metadata: Metadata = { title: "Your question reports" };
/* The flag and the sign-in are checked on every request, never at build time. */
export const dynamic = "force-dynamic";

/** The learner's own question reports in the Living Islands UI (port slice 9). */
export default async function LivingIslandsReportsPage() {
  if (!livingIslandsUiEnabled()) notFound();
  const learner = await requireEnrolledLearner("/islands/reports");
  if (!learner) return null;
  return (
    <ReportsApp studentId={learner.profile.learner_id} today={pilotDay()} />
  );
}
