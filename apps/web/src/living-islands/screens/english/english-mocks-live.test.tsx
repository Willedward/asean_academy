import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { EnglishMocksLive } from "./english-mocks-live";

const listEnglishMocks = vi.fn();

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/lib/api/english", () => ({
  listEnglishMocks: () => listEnglishMocks(),
  createEnglishMockSession: vi.fn(),
}));

const base = { estimated_minutes: 90, expected_part_count: 60 };

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("EnglishMocksLive", () => {
  it("lists four mocks, each locked behind the one before it", async () => {
    listEnglishMocks.mockResolvedValue([
      { ...base, purpose: "mock_a", status: "completed", title: "English full mock A", message: "Done", result_session_id: "a-1" },
      { ...base, purpose: "mock_b", status: "start", title: "English full mock B", message: "Ready" },
      { ...base, purpose: "mock_c", status: "locked", title: "English full mock C", message: "Complete mock B first." },
      { ...base, purpose: "mock_d", status: "content_pending", title: "English full mock D", message: "This mock is being prepared." },
    ]);

    render(<EnglishMocksLive />);

    expect(await screen.findByText("Finish mock B first. Then this mock opens.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Start mock" })).toBeInTheDocument();
    expect(screen.getByText("In preparation")).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(4);
  });
});
