import { notFound } from "next/navigation";

import { livingIslandsUiEnabled } from "@/lib/features/living-islands-ui";

/* Checked on every request, never at build time. */
export const dynamic = "force-dynamic";

/**
 * The GAT pages of the new UI. Each page asks the server which GAT this learner
 * has (lib/server/gat-preview.ts) and is a 404 while there is none.
 */
export default function GatLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  if (!livingIslandsUiEnabled()) notFound();
  return children;
}
