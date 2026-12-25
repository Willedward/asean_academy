import { notFound } from "next/navigation";
import { requireEnrolledLearner } from "@/lib/auth/learner";
import { getVerifiedSession } from "@/lib/auth/session";
import { learnerStreakDays } from "@/lib/server/streak";
import { livingIslandsUiEnabled } from "@/lib/features/living-islands-ui";
import { RouteShell } from "@/living-islands/components/route-shell";
import { MathsMockLive } from "@/living-islands/screens/mocks/maths-mock-live";

import { pilotDay } from "../../pilot-day";
import { onFreePlan, PlanLockedPage } from "@/components/payments/plan-locked";

export const dynamic = "force-dynamic";
export const metadata = { title: "Maths mocks" };
/* Entered from Practise only; mocks are never part of an island. */
export default async function MathsMocksPage() {
  if (!livingIslandsUiEnabled()) notFound();
  const learner = await requireEnrolledLearner("/home/maths/mocks");
  if (!learner) return null;
  const today = learner.clock?.local_date ?? pilotDay();
  const streakDays = await learnerStreakDays(await getVerifiedSession(), today);
  // The free plan (paywall on only): this part of the course shows its lock, not an error.
  if (onFreePlan(learner.access)) return <PlanLockedPage feature="mocks" />;
  return (
    <RouteShell
      learner={{ profile: learner.profile, preferences: learner.preferences }}
      studentId={learner.profile.learner_id}
      today={today}
      streakDays={streakDays}
      active="practise"
    >
      <MathsMockLive />
    </RouteShell>
  );
}
