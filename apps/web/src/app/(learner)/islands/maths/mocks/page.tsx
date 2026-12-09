import { notFound } from "next/navigation";
import { requireEnrolledLearner } from "@/lib/auth/learner";
import { livingIslandsUiEnabled } from "@/lib/features/living-islands-ui";
import { MathsMockLive } from "@/living-islands/screens/mocks/maths-mock-live";
export const dynamic = "force-dynamic";
export const metadata = { title: "Maths mocks" };
export default async function MathsMocksPage() {
  if (!livingIslandsUiEnabled()) notFound();
  if (!(await requireEnrolledLearner("/islands/maths/mocks"))) return null;
  return <MathsMockLive />;
}
