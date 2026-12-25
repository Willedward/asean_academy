import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { requireEnrolledLearner } from "@/lib/auth/learner";
import { getVerifiedSession } from "@/lib/auth/session";
import { learnerStreakDays } from "@/lib/server/streak";
import { livingIslandsUiEnabled } from "@/lib/features/living-islands-ui";
import { RouteShell } from "@/living-islands/components/route-shell";
import { HowToPage } from "@/living-islands/screens/help/how-to-page";

import { pilotDay } from "../pilot-day";

export const metadata: Metadata = { title: "How to use NextScholar" };
/* The flag and the sign-in are checked on every request, never at build time. */
export const dynamic = "force-dynamic";

export default async function LivingIslandsHelpPage() {
  if (!livingIslandsUiEnabled()) notFound();
  const learner = await requireEnrolledLearner("/home/help");
  if (!learner) return null;
  const today = learner.clock?.local_date ?? pilotDay();
  const streakDays = await learnerStreakDays(await getVerifiedSession(), today);
  return (
    <RouteShell
      learner={{ profile: learner.profile, preferences: learner.preferences }}
      studentId={learner.profile.learner_id}
      today={today}
      streakDays={streakDays}
      active="help"
    >
      <HowToPage />
    </RouteShell>
  );
}
