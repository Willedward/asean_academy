import { afterEach, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ requireVerifiedSession: vi.fn() }));
vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("NOT_FOUND"); } }));
vi.mock("@/lib/auth/e2e-session", () => ({ isE2EAuthenticationEnabled: () => (process.env.ASEAN_ACADEMY_E2E_AUTH_SECRET?.length ?? 0) >= 32 }));
vi.mock("@/lib/auth/session", () => auth);
import GatTestLayout from "./layout";

afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });

it.each(["production", "preview", "development"])("hides the GAT screen in %s even with the flag set", async environment => {
  vi.stubEnv("ASEAN_ACADEMY_ENV", environment);
  vi.stubEnv("ASEAN_ACADEMY_GAT_TEST_PREVIEW_ENABLED", "true");
  vi.stubEnv("ASEAN_ACADEMY_E2E_AUTH_SECRET", "a".repeat(32));
  await expect(GatTestLayout({ children: "private" })).rejects.toThrow("NOT_FOUND");
  expect(auth.requireVerifiedSession).not.toHaveBeenCalled();
});

it.each([false, true])("requires both explicit opt-in and test authentication (enabled=%s)", async enabled => {
  vi.stubEnv("ASEAN_ACADEMY_ENV", "test");
  vi.stubEnv("ASEAN_ACADEMY_GAT_TEST_PREVIEW_ENABLED", enabled ? "true" : "false");
  vi.stubEnv("ASEAN_ACADEMY_E2E_AUTH_SECRET", enabled ? "" : "a".repeat(32));
  await expect(GatTestLayout({ children: "private" })).rejects.toThrow("NOT_FOUND");
});

it("requires a verified session before rendering the opted-in local test page", async () => {
  vi.stubEnv("ASEAN_ACADEMY_ENV", "test");
  vi.stubEnv("ASEAN_ACADEMY_GAT_TEST_PREVIEW_ENABLED", "true");
  vi.stubEnv("ASEAN_ACADEMY_E2E_AUTH_SECRET", "a".repeat(32));
  auth.requireVerifiedSession.mockResolvedValue({ subject: "synthetic" });
  expect(await GatTestLayout({ children: "private" })).toBe("private");
  expect(auth.requireVerifiedSession).toHaveBeenCalledWith("/gat-test");
});
