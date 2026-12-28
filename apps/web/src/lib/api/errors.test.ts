import { afterEach, describe, expect, it, vi } from "vitest";

import { fetchOrOffline, OFFLINE_MESSAGE, OfflineError } from "./errors";

describe("fetchOrOffline", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("turns the browser's 'Failed to fetch' into a plain offline message", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    const failure = fetchOrOffline("/api/v1/me");
    await expect(failure).rejects.toBeInstanceOf(OfflineError);
    await expect(fetchOrOffline("/api/v1/me")).rejects.toThrow(OFFLINE_MESSAGE);
  });

  it("lets aborts and replies through unchanged", async () => {
    const abort = new DOMException("The operation was aborted.", "AbortError");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValueOnce(abort).mockResolvedValueOnce(new Response("{}")));
    await expect(fetchOrOffline("/x")).rejects.toBe(abort);
    await expect(fetchOrOffline("/x").then((r) => r.status)).resolves.toBe(200);
  });
});
