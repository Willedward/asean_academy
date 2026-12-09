import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { AdminLeagueSwitch } from "./admin-league-switch";

describe("AdminLeagueSwitch", () => {
  it("asks for confirmation, then opens the league", async () => {
    const set = vi.fn().mockResolvedValue({ enabled: true, source: "staff", updated_at: "2026-12-06T10:00:00Z" });
    const api = { get: vi.fn().mockResolvedValue({ enabled: false, source: "deploy_setting", updated_at: null }), set };
    render(<AdminLeagueSwitch api={api} />);
    expect(await screen.findByTestId("league-state")).toHaveTextContent("closed");
    fireEvent.click(screen.getByRole("button", { name: "Open the league" }));
    expect(set).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Yes, open it to students" }));
    expect(set).toHaveBeenCalledWith(true);
    expect(await screen.findByTestId("league-state")).toHaveTextContent("open");
  });

  it("keeps the old state and says so when saving fails", async () => {
    const api = {
      get: vi.fn().mockResolvedValue({ enabled: true, source: "staff", updated_at: "2026-12-06T10:00:00Z" }),
      set: vi.fn().mockRejectedValue(new Error("down")),
    };
    render(<AdminLeagueSwitch api={api} />);
    fireEvent.click(await screen.findByRole("button", { name: "Close the league" }));
    fireEvent.click(screen.getByRole("button", { name: "Yes, close it" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("not saved");
    expect(screen.getByTestId("league-state")).toHaveTextContent("open");
  });
});
