import { notFound } from "next/navigation";
import { isE2EAuthenticationEnabled } from "@/lib/auth/e2e-session";
import { requireVerifiedSession } from "@/lib/auth/session";

export default async function GatTestLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (
    process.env.ASEAN_ACADEMY_ENV !== "test" ||
    process.env.ASEAN_ACADEMY_GAT_TEST_PREVIEW_ENABLED !== "true" ||
    !isE2EAuthenticationEnabled()
  )
    notFound();
  await requireVerifiedSession("/gat-test");
  return children;
}
