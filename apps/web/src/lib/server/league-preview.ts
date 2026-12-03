/* Server only: lib/auth/e2e-session and lib/server/learning-api enforce it. */
import { isE2EAuthenticationEnabled } from "@/lib/auth/e2e-session";
import type { VerifiedSession } from "@/lib/auth/session";
import { leaguePreviewEnabled } from "@/lib/features/league-preview";
import {
  getServerEngagementPreview,
  ServerLearningApiError,
} from "@/lib/server/learning-api";

/**
 * Whether this learner has a league to show. False without asking the API when
 * the preview is off, and false when the API says this account has no league
 * or the league cannot be read: the map never depends on it.
 */
export async function learnerHasLeague(
  session: VerifiedSession,
): Promise<boolean> {
  if (!leaguePreviewEnabled(isE2EAuthenticationEnabled())) return false;
  try {
    return (await getServerEngagementPreview(session)).league.assigned;
  } catch (error) {
    if (error instanceof ServerLearningApiError) return false;
    throw error;
  }
}
