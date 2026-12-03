import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { EngagementPreview } from "@/components/engagement-preview";
import {
  getE2EVerifiedSession,
  isE2EAuthenticationEnabled,
} from "@/lib/auth/e2e-session";

export const metadata: Metadata = { title: "Engagement test preview" };

export default async function EngagementTestPage() {
  await connection();
  if (
    !isE2EAuthenticationEnabled() ||
    process.env.ASEAN_ACADEMY_ENGAGEMENT_TEST_PREVIEW_ENABLED !== "true"
  ) {
    notFound();
  }
  if (!(await getE2EVerifiedSession())) {
    redirect("/login?next=%2Fengagement-test");
  }
  return <EngagementPreview />;
}
