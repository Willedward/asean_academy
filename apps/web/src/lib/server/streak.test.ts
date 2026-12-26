import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ days: vi.fn() }));
vi.mock("@/lib/server/learning-api", () => ({
  getServerPracticeDays: mocks.days,
  ServerLearningApiError: class ServerLearningApiError extends Error {},
}));

import { ServerLearningApiError } from "@/lib/server/learning-api";
import { learnerStreakDays } from "./streak";

const session = { accessToken: "t" } as Parameters<typeof learnerStreakDays>[0];
const refused = () =>
  new (ServerLearningApiError as unknown as new () => Error)();

describe("the streak outside the map", () => {
  beforeEach(() => { mocks.days.mockReset(); });

  it("counts the days in a row like the map", async () => {
    mocks.days.mockResolvedValue({ days: ["2026-12-23", "2026-12-24", "2026-12-25"] });
    expect(await learnerStreakDays(session, "2026-12-25")).toBe(3);
  });

  it("is zero, not missing, for a learner who has not practised", async () => {
    mocks.days.mockResolvedValue({ days: [] });
    expect(await learnerStreakDays(session, "2026-12-25")).toBe(0);
  });

  it("is null when the days cannot be read, so the page still opens", async () => {
    mocks.days.mockRejectedValue(refused());
    await expect(learnerStreakDays(session, "2026-12-25")).resolves.toBeNull();
  });

  it("is null without a session", async () => {
    expect(await learnerStreakDays(null, "2026-12-25")).toBeNull();
    expect(mocks.days).not.toHaveBeenCalled();
  });
});
