import { apiRequestError, fetchOrOffline } from "./errors";
import type { components } from "./schema";

/* The league: the real routes (/api/v1/league) when the league is switched on, or the test-only routes
   (404 outside a local test environment). Both answer in the same shape. */
export type LeagueMode = "live" | "preview";
export type EngagementProgress = components["schemas"]["LeagueProgress"];
export type LeagueStandings = components["schemas"]["LeagueTable"];

const base = (mode: LeagueMode) => (mode === "live" ? "/api/v1/league" : "/api/v1/test/engagement");

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetchOrOffline(path, {
    ...init,
    cache: "no-store",
    headers: { Accept: "application/json", "Content-Type": "application/json", ...init?.headers },
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) throw apiRequestError(body, response.status);
  return body as T;
}

export const getEngagementProgress = (mode: LeagueMode = "preview") =>
  call<EngagementProgress>(`${base(mode)}/progress`);

export const getLeagueStandings = (mode: LeagueMode = "preview") =>
  call<LeagueStandings>(`${base(mode)}/standings`);

export async function setLeagueOptIn(optedIn: boolean, mode: LeagueMode = "preview"): Promise<void> {
  await call(`${base(mode)}/opt-in`, { method: "PUT", body: JSON.stringify({ opted_in: optedIn }) });
}
