import type { components } from "@/lib/api/schema";

/** The server clock every learner response carries (Wednesday 2 December 2026, Jakarta). */
export const testClock: components["schemas"]["LearnerClockResponse"] = {
  server_time: "2026-12-02T03:00:00Z",
  timezone: "Asia/Jakarta",
  local_date: "2026-12-02",
  week_start: "2026-11-30",
  policy_key: null,
};

/** A learner who has not chosen any preference yet. */
export const testPreferences: components["schemas"]["LearnerPreferencesResponse"] =
  {
    hornbill_name: null,
    look: null,
    focus_outfits: null,
    test_month: null,
    league_nickname_key: null,
    league_nickname: null,
    avatar_key: null,
    updated_at: null,
  };
