import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  signIn: vi.fn(),
  forms: vi.fn(),
  live: vi.fn(),
}));
vi.mock("@/lib/auth/e2e-session", () => ({
  isE2EAuthenticationEnabled: mocks.signIn,
}));
vi.mock("@/lib/server/learning-api", () => ({
  getServerGatForms: mocks.forms,
  getServerGatAvailability: mocks.live,
  ServerLearningApiError: class ServerLearningApiError extends Error {
    constructor(readonly status = 500) {
      super("refused");
    }
  },
}));

import { ServerLearningApiError } from "@/lib/server/learning-api";
import { gatPreviewAvailable, learnerGatMode } from "./gat-preview";

const session = { accessToken: "t" } as Parameters<typeof learnerGatMode>[0];
const FLAG = "ASEAN_ACADEMY_GAT_TEST_PREVIEW_ENABLED";
const refused = (status = 500) =>
  new (ServerLearningApiError as unknown as new (status: number) => Error)(status);

describe("the GAT gate", () => {
  beforeEach(() => {
    mocks.signIn.mockReturnValue(true);
    mocks.forms.mockReset().mockResolvedValue({ forms: [{}] });
    mocks.live.mockReset().mockResolvedValue({ available: false });
    vi.stubEnv("ASEAN_ACADEMY_ENV", "test");
    vi.stubEnv(FLAG, "true");
  });
  afterEach(() => vi.unstubAllEnvs());

  it.each([
    ["test sign-in", () => mocks.signIn.mockReturnValue(false)],
    ["the preview setting", () => vi.stubEnv(FLAG, "false")],
    ["the test environment", () => vi.stubEnv("ASEAN_ACADEMY_ENV", "production")],
  ])("keeps the preview closed without %s", async (_name, off) => {
    off();
    expect(gatPreviewAvailable()).toBe(false);
    expect(await learnerGatMode(session)).toBeNull();
    expect(mocks.forms).not.toHaveBeenCalled();
  });

  it("opens the real GAT whenever the API says it is available", async () => {
    vi.stubEnv("ASEAN_ACADEMY_ENV", "production");
    mocks.live.mockResolvedValue({ available: true });
    expect(await learnerGatMode(session)).toBe("live");
    expect(mocks.forms).not.toHaveBeenCalled();
  });

  it("falls back to the test preview only when it is on and has forms", async () => {
    expect(await learnerGatMode(session)).toBe("preview");
    mocks.forms.mockResolvedValue({ forms: [] });
    expect(await learnerGatMode(session)).toBeNull();
  });

  it("stays closed when the API refuses or is down, so the map still loads", async () => {
    mocks.live.mockRejectedValue(refused());
    mocks.forms.mockRejectedValue(refused());
    expect(await learnerGatMode(session)).toBeNull();
  });

  it("on the GAT page itself, an API error is thrown so the page can offer a retry, not a 404", async () => {
    mocks.live.mockRejectedValue(refused(429));
    await expect(learnerGatMode(session, { strict: true })).rejects.toBeInstanceOf(ServerLearningApiError);
    mocks.live.mockResolvedValue({ available: false });
    mocks.forms.mockRejectedValue(refused(503));
    await expect(learnerGatMode(session, { strict: true })).rejects.toBeInstanceOf(ServerLearningApiError);
    // The preview's own "switched off" answer is still a plain "not here".
    mocks.forms.mockRejectedValue(refused(404));
    expect(await learnerGatMode(session, { strict: true })).toBeNull();
  });
});
