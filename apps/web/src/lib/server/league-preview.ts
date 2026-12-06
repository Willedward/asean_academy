/* Server only: lib/auth/e2e-session and lib/server/learning-api enforce it. */
import { isE2EAuthenticationEnabled } from "@/lib/auth/e2e-session";
import type { VerifiedSession } from "@/lib/auth/session";
import type { LeagueMode } from "@/lib/api/engagement-preview";
import { leagueLiveEnabled, leaguePreviewEnabled } from "@/lib/features/league-preview";
import {
  getServerEngagementPreview,
  getServerLeagueProgress,
  ServerLearningApiError,
} from "@/lib/server/learning-api";

/**
 * Which league this learner has: the real one when it is switched on, the test preview for test learners, or none.
 * Null when it cannot be read: the map never depends on it.
 */
export async function learnerLeagueMode(session: VerifiedSession): Promise<LeagueMode | null> {
  try {
    if (leagueLiveEnabled()) return (await getServerLeagueProgress(session)).league.assigned ? "live" : null;
    if (!leaguePreviewEnabled(isE2EAuthenticationEnabled())) return null;
    return (await getServerEngagementPreview(session)).league.assigned ? "preview" : null;
  } catch (error) {
    if (error instanceof ServerLearningApiError) return null;
    throw error;
  }
}

/** Whether this learner has a league to show. */
export async function learnerHasLeague(session: VerifiedSession): Promise<boolean> {
  return (await learnerLeagueMode(session)) !== null;
}
