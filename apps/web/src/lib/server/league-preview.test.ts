import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  class ServerLearningApiError extends Error {
    constructor(readonly code = "unavailable") {
      super(code);
    }
  }
  return { signIn: vi.fn(), get: vi.fn(), live: vi.fn(), ServerLearningApiError };
});
vi.mock("@/lib/auth/e2e-session", () => ({
  isE2EAuthenticationEnabled: mocks.signIn,
}));
vi.mock("@/lib/server/learning-api", () => ({
  getServerEngagementPreview: mocks.get,
  getServerLeagueProgress: mocks.live,
  ServerLearningApiError: mocks.ServerLearningApiError,
}));

import { learnerHasLeague, learnerLeagueMode } from "./league-preview";

const session = { accessToken: "t" } as Parameters<typeof learnerHasLeague>[0];
const FLAG = "ASEAN_ACADEMY_ENGAGEMENT_TEST_PREVIEW_ENABLED";
const closed = () => new mocks.ServerLearningApiError("league_disabled");

describe("learnerLeagueMode", () => {
  beforeEach(() => {
    mocks.signIn.mockReturnValue(true);
    mocks.get.mockReset().mockResolvedValue({ league: { assigned: true } });
    mocks.live.mockReset().mockRejectedValue(closed());
    vi.stubEnv(FLAG, "true");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("uses the real league when staff have opened it", async () => {
    mocks.live.mockResolvedValue({ league: { assigned: true } });
    expect(await learnerLeagueMode(session)).toBe("live");
    expect(mocks.get).not.toHaveBeenCalled();
  });

  it("is off for real learners while the league is closed", async () => {
    mocks.signIn.mockReturnValue(false);
    expect(await learnerHasLeague(session)).toBe(false);
    mocks.signIn.mockReturnValue(true);
    vi.stubEnv(FLAG, "false");
    expect(await learnerHasLeague(session)).toBe(false);
    expect(mocks.get).not.toHaveBeenCalled();
  });

  it("falls back to the test preview for a test learner while closed", async () => {
    expect(await learnerLeagueMode(session)).toBe("preview");
    mocks.get.mockResolvedValue({ league: { assigned: false } });
    expect(await learnerHasLeague(session)).toBe(false);
  });

  it("stays off when the API refuses or is down, so the map still loads", async () => {
    mocks.live.mockRejectedValue(new mocks.ServerLearningApiError());
    expect(await learnerHasLeague(session)).toBe(false);
    mocks.live.mockRejectedValue(closed());
    mocks.get.mockRejectedValue(new mocks.ServerLearningApiError());
    expect(await learnerHasLeague(session)).toBe(false);
  });
});
