import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ signIn: vi.fn(), get: vi.fn() }));
vi.mock("@/lib/auth/e2e-session", () => ({
  isE2EAuthenticationEnabled: mocks.signIn,
}));
vi.mock("@/lib/server/learning-api", () => ({
  getServerEngagementPreview: mocks.get,
  ServerLearningApiError: class ServerLearningApiError extends Error {},
}));

import { ServerLearningApiError } from "@/lib/server/learning-api";
import { learnerHasLeague } from "./league-preview";

const session = { accessToken: "t" } as Parameters<typeof learnerHasLeague>[0];
const FLAG = "ASEAN_ACADEMY_ENGAGEMENT_TEST_PREVIEW_ENABLED";

describe("learnerHasLeague", () => {
  beforeEach(() => {
    mocks.signIn.mockReturnValue(true);
    mocks.get.mockReset().mockResolvedValue({ league: { assigned: true } });
    vi.stubEnv(FLAG, "true");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("is off for real learners without asking the API", async () => {
    mocks.signIn.mockReturnValue(false);
    expect(await learnerHasLeague(session)).toBe(false);
    mocks.signIn.mockReturnValue(true);
    vi.stubEnv(FLAG, "false");
    expect(await learnerHasLeague(session)).toBe(false);
    expect(mocks.get).not.toHaveBeenCalled();
  });

  it("is on only for a test learner with a league", async () => {
    expect(await learnerHasLeague(session)).toBe(true);
    mocks.get.mockResolvedValue({ league: { assigned: false } });
    expect(await learnerHasLeague(session)).toBe(false);
  });

  it("stays off when the API refuses or is down, so the map still loads", async () => {
    mocks.get.mockRejectedValue(
      new (ServerLearningApiError as unknown as new () => Error)(),
    );
    expect(await learnerHasLeague(session)).toBe(false);
  });
});
