/* Server only: lib/auth/e2e-session and lib/server/learning-api enforce it. */
import { isE2EAuthenticationEnabled } from "@/lib/auth/e2e-session";
import type { VerifiedSession } from "@/lib/auth/session";
import { gatPreviewEnabled } from "@/lib/features/gat-preview";
import {
  getServerGatAvailability,
  getServerGatForms,
  ServerLearningApiError,
} from "@/lib/server/learning-api";

/** The server's half of the gate for the synthetic test preview. */
export function gatPreviewAvailable(): boolean {
  return gatPreviewEnabled(isE2EAuthenticationEnabled());
}

/** `live`: published sets for enrolled learners. `preview`: the synthetic test routes. */
export type GatMode = "live" | "preview";

/**
 * Which GAT this learner has, or null while it is still to open. The API
 * decides: its own setting must be on and sets must be published. Null when the
 * API refuses or is down, so the map never depends on GAT.
 *
 * `strict` (the GAT pages themselves): only a real "GAT is off" gives null.
 * Any other API error is thrown, so the page can say "try again" instead of 404.
 */
export async function learnerGatMode(
  session: VerifiedSession,
  { strict = false }: { strict?: boolean } = {},
): Promise<GatMode | null> {
  try {
    if ((await getServerGatAvailability(session)).available) return "live";
  } catch (error) {
    if (!(error instanceof ServerLearningApiError)) throw error;
    if (strict) throw error;
  }
  if (!gatPreviewAvailable()) return null;
  try {
    return (await getServerGatForms(session)).forms.length > 0
      ? "preview"
      : null;
  } catch (error) {
    if (!(error instanceof ServerLearningApiError)) throw error;
    // 404 is the preview's own "switched off" answer.
    if (strict && error.status !== 404) throw error;
    return null;
  }
}
