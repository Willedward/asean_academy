/* Server only: lib/auth/e2e-session and lib/server/learning-api enforce it. */
import { isE2EAuthenticationEnabled } from "@/lib/auth/e2e-session";
import type { VerifiedSession } from "@/lib/auth/session";
import { gatPreviewEnabled } from "@/lib/features/gat-preview";
import {
  getServerGatForms,
  ServerLearningApiError,
} from "@/lib/server/learning-api";

/** The server's half of the gate for every GAT page in the new UI. */
export function gatPreviewAvailable(): boolean {
  return gatPreviewEnabled(isE2EAuthenticationEnabled());
}

/**
 * Whether the map may link to GAT. False without asking the API when the
 * preview is off, and false when the API refuses or is down: the map never
 * depends on it.
 */
export async function learnerHasGat(session: VerifiedSession): Promise<boolean> {
  if (!gatPreviewAvailable()) return false;
  try {
    return (await getServerGatForms(session)).forms.length > 0;
  } catch (error) {
    if (error instanceof ServerLearningApiError) return false;
    throw error;
  }
}
