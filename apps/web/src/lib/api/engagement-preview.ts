import { createApiClient } from "./client";
import { apiRequestError } from "./errors";
import type { components } from "./schema";

/* Test-only engagement routes (404 outside a local test environment). */
export type EngagementProgress =
  components["schemas"]["TestEngagementProgress"];
export type LeagueStandings = components["schemas"]["TestLeagueStandings"];

export async function getEngagementProgress(): Promise<EngagementProgress> {
  const { data, error, response } = await createApiClient().GET(
    "/api/v1/test/engagement/progress",
    { cache: "no-store" },
  );
  if (error || !data) throw apiRequestError(error, response.status);
  return data;
}

export async function getLeagueStandings(): Promise<LeagueStandings> {
  const { data, error, response } = await createApiClient().GET(
    "/api/v1/test/engagement/standings",
    { cache: "no-store" },
  );
  if (error || !data) throw apiRequestError(error, response.status);
  return data;
}

export async function setLeagueOptIn(optedIn: boolean): Promise<void> {
  const { data, error, response } = await createApiClient().PUT(
    "/api/v1/test/engagement/opt-in",
    { body: { opted_in: optedIn } },
  );
  if (error || !data) throw apiRequestError(error, response.status);
}
