import { notFound } from "next/navigation";

import { livingIslandsUiEnabled } from "@/lib/features/living-islands-ui";
import { gatPreviewAvailable } from "@/lib/server/gat-preview";

/* Checked on every request, never at build time. */
export const dynamic = "force-dynamic";

/**
 * Port slice 10: GAT exists only on the synthetic test routes, so these pages
 * are a 404 unless the test environment, its preview setting and test sign-in
 * are all on. Each page checks again before it reads anything.
 */
export default function GatLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  if (!livingIslandsUiEnabled() || !gatPreviewAvailable()) notFound();
  return children;
}
