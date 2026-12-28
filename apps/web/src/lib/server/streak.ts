/* Server only: lib/server/learning-api enforces it. */
import type { VerifiedSession } from "@/lib/auth/session";
import { getServerPracticeDays, ServerLearningApiError } from "@/lib/server/learning-api";
import { streakFromDays } from "@/living-islands/api/calendar";

/**
 * The learner's streak for the screens outside the map's shell (Help, maths mocks, Mixed problems), counted the same
 * way as the map. Null when the practice days cannot be read: the page still opens, and its chip just says "Streak".
 */
export async function learnerStreakDays(session: VerifiedSession | null, today: string): Promise<number | null> {
  if (!session) return null;
  try {
    return streakFromDays(today, new Set((await getServerPracticeDays(session)).days));
  } catch (error) {
    if (error instanceof ServerLearningApiError) return null;
    throw error;
  }
}
