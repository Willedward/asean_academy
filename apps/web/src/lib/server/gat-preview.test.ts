import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ signIn: vi.fn(), get: vi.fn() }));
vi.mock("@/lib/auth/e2e-session", () => ({
  isE2EAuthenticationEnabled: mocks.signIn,
}));
vi.mock("@/lib/server/learning-api", () => ({
  getServerGatForms: mocks.get,
  ServerLearningApiError: class ServerLearningApiError extends Error {},
}));

import { ServerLearningApiError } from "@/lib/server/learning-api";
import { gatPreviewAvailable, learnerHasGat } from "./gat-preview";

const session = { accessToken: "t" } as Parameters<typeof learnerHasGat>[0];
const FLAG = "ASEAN_ACADEMY_GAT_TEST_PREVIEW_ENABLED";

describe("the GAT gate", () => {
  beforeEach(() => {
    mocks.signIn.mockReturnValue(true);
    mocks.get.mockReset().mockResolvedValue({ forms: [{}] });
    vi.stubEnv("ASEAN_ACADEMY_ENV", "test");
    vi.stubEnv(FLAG, "true");
  });
  afterEach(() => vi.unstubAllEnvs());

  it.each([
    ["test sign-in", () => mocks.signIn.mockReturnValue(false)],
    ["the preview setting", () => vi.stubEnv(FLAG, "false")],
    ["the test environment", () => vi.stubEnv("ASEAN_ACADEMY_ENV", "production")],
  ])("is closed without %s, and the API is never asked", async (_name, off) => {
    off();
    expect(gatPreviewAvailable()).toBe(false);
    expect(await learnerHasGat(session)).toBe(false);
    expect(mocks.get).not.toHaveBeenCalled();
  });

  it("is open only when all three are on and the server has forms", async () => {
    expect(await learnerHasGat(session)).toBe(true);
    mocks.get.mockResolvedValue({ forms: [] });
    expect(await learnerHasGat(session)).toBe(false);
  });

  it("stays closed when the API refuses or is down, so the map still loads", async () => {
    mocks.get.mockRejectedValue(
      new (ServerLearningApiError as unknown as new () => Error)(),
    );
    expect(await learnerHasGat(session)).toBe(false);
  });
});
