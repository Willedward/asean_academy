import { notFound } from "next/navigation";
import { requireEnrolledLearner } from "@/lib/auth/learner";
import { livingIslandsUiEnabled } from "@/lib/features/living-islands-ui";
import { RouteShell } from "@/living-islands/components/route-shell";
import { MathsMockLive } from "@/living-islands/screens/mocks/maths-mock-live";

import { pilotDay } from "../../pilot-day";

export const dynamic = "force-dynamic";
export const metadata = { title: "Maths mocks" };
/* Entered from Practise only; mocks are never part of an island. */
export default async function MathsMocksPage() {
  if (!livingIslandsUiEnabled()) notFound();
  const learner = await requireEnrolledLearner("/islands/maths/mocks");
  if (!learner) return null;
  return (
    <RouteShell
      learner={{ profile: learner.profile, preferences: learner.preferences }}
      studentId={learner.profile.learner_id}
      today={learner.clock?.local_date ?? pilotDay()}
      active="practise"
    >
      <MathsMockLive />
    </RouteShell>
  );
}
