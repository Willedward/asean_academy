import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { requireEnrolledLearner } from "@/lib/auth/learner";
import { livingIslandsUiEnabled } from "@/lib/features/living-islands-ui";
import { RouteShell } from "@/living-islands/components/route-shell";
import { HowToPage } from "@/living-islands/screens/help/how-to-page";

import { pilotDay } from "../pilot-day";

export const metadata: Metadata = { title: "How to use NextScholar" };
/* The flag and the sign-in are checked on every request, never at build time. */
export const dynamic = "force-dynamic";

export default async function LivingIslandsHelpPage() {
  if (!livingIslandsUiEnabled()) notFound();
  const learner = await requireEnrolledLearner("/islands/help");
  if (!learner) return null;
  return (
    <RouteShell
      learner={{ profile: learner.profile, preferences: learner.preferences }}
      studentId={learner.profile.learner_id}
      today={learner.clock?.local_date ?? pilotDay()}
      active="help"
    >
      <HowToPage />
    </RouteShell>
  );
}
