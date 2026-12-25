import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.resetModules();
});

function pageShow(persisted: boolean) {
  const event = new Event("pageshow") as PageTransitionEvent;
  Object.defineProperty(event, "persisted", { value: persisted });
  window.dispatchEvent(event);
}

async function mount(navigationType: string) {
  const reload = vi.fn();
  vi.spyOn(window, "location", "get").mockReturnValue({ ...window.location, reload });
  vi.spyOn(performance, "getEntriesByType").mockReturnValue([
    { type: navigationType } as unknown as PerformanceEntry,
  ]);
  const { SignedInPageGuard } = await import("./signed-in-page-guard");
  render(<SignedInPageGuard />);
  return reload;
}

describe("SignedInPageGuard", () => {
  it("leaves a normal page load alone", async () => {
    const reload = await mount("navigate");
    pageShow(false);
    expect(reload).not.toHaveBeenCalled();
  });

  it("reloads a page that Back drew from the browser cache", async () => {
    expect(await mount("back_forward")).toHaveBeenCalledOnce();
  });

  it("reloads a page brought back whole from the back/forward cache", async () => {
    const reload = await mount("navigate");
    pageShow(true);
    expect(reload).toHaveBeenCalledOnce();
  });
});
