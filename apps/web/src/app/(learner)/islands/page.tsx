import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { requireEnrolledLearner } from "@/lib/auth/learner";
import { livingIslandsUiEnabled } from "@/lib/features/living-islands-ui";

import { LivingIslandsSampleApp } from "./sample-app";

export const metadata: Metadata = { title: "Living Islands preview" };
/* The flag and the sign-in are checked on every request, never at build time. */
export const dynamic = "force-dynamic";

/** The pilot's calendar day (Asia/Jakarta) until the API sends its own date (port slice 1). */
function pilotDay(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/**
 * Port slice 0: the Living Islands screens inside the real app, behind the
 * flag and sign-in, still on sample data. Slices 1 onwards replace the sample
 * data with the API and move the screens to the learner routes.
 */
export default async function LivingIslandsPage() {
  if (!livingIslandsUiEnabled()) notFound();

  const learner = await requireEnrolledLearner("/islands");
  if (!learner) return null;

  return (
    <LivingIslandsSampleApp
      studentId={learner.profile.learner_id}
      today={pilotDay()}
    />
  );
}
