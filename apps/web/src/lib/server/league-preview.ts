/* Server only: lib/auth/e2e-session and lib/server/learning-api enforce it. */
import { isE2EAuthenticationEnabled } from "@/lib/auth/e2e-session";
import type { VerifiedSession } from "@/lib/auth/session";
import type { LeagueMode } from "@/lib/api/engagement-preview";
import { leaguePreviewEnabled } from "@/lib/features/league-preview";
import {
  getServerEngagementPreview,
  getServerLeagueProgress,
  ServerLearningApiError,
} from "@/lib/server/learning-api";

/**
 * Which league this learner has: the real one when staff have switched it on, the test preview for test learners, or none.
 * Null when it cannot be read: the map never depends on it.
 */
export async function learnerLeagueMode(session: VerifiedSession): Promise<LeagueMode | null> {
  try {
    // The API decides whether the real league is open (staff switch in the admin dashboard).
    const live = await liveLeague(session);
    if (live !== undefined) return live;
    if (!leaguePreviewEnabled(isE2EAuthenticationEnabled())) return null;
    return (await getServerEngagementPreview(session)).league.assigned ? "preview" : null;
  } catch (error) {
    if (error instanceof ServerLearningApiError) return null;
    throw error;
  }
}

/** The real league's answer, or undefined when it is switched off. */
async function liveLeague(session: VerifiedSession): Promise<LeagueMode | null | undefined> {
  try {
    return (await getServerLeagueProgress(session)).league.assigned ? "live" : null;
  } catch (error) {
    if (error instanceof ServerLearningApiError && error.code === "league_disabled") return undefined;
    throw error;
  }
}

/** Whether this learner has a league to show. */
export async function learnerHasLeague(session: VerifiedSession): Promise<boolean> {
  return (await learnerLeagueMode(session)) !== null;
}
