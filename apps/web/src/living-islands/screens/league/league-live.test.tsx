import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LeagueLive, weekOf } from "./league-live";
import type { LeagueView } from "./league-view";

const off: LeagueView = { title: "Test league", eligible: true, optedIn: false, alias: null, weekXp: 10, dayXp: 5, dayCap: 25, table: null };
const on: LeagueView = {
  ...off, optedIn: true, alias: "Hornbill 0123456789AB",
  table: { weekStart: "2026-11-30", timezone: "Asia/Jakarta", rows: [{ id: "a", alias: "Hornbill FFFFFFFFFFFF", xp: 10, rank: 1, you: false }, { id: "b", alias: "Hornbill 0123456789AB", xp: 0, rank: 2, you: true }] },
};

afterEach(cleanup);

describe("LeagueLive", () => {
  it("is off until the learner joins, then shows the table; leaving removes it", async () => {
    const setOptIn = vi.fn(async (want: boolean) => (want ? on : off));
    render(<LeagueLive league={{ load: async () => off, setOptIn }} />);
    const join = await screen.findByRole("button", { name: "Join the league" });
    expect(screen.queryByRole("table")).toBeNull();
    expect(setOptIn).not.toHaveBeenCalled();
    fireEvent.click(join);
    expect(await screen.findByRole("table")).toBeTruthy();
    expect(screen.getByRole("row", { name: /\(you\)/ }).textContent).toContain("0");
    fireEvent.click(screen.getByRole("button", { name: "Leave the league" }));
    await screen.findByRole("button", { name: "Join the league" });
    expect(screen.queryByRole("table")).toBeNull();
    expect(setOptIn.mock.calls).toEqual([[true], [false]]);
  });

  it("hides the old state after a lost answer and reads it again", async () => {
    const load = vi.fn(async () => on);
    render(<LeagueLive league={{ load, setOptIn: async () => { throw new Error("network"); } }} />);
    fireEvent.click(await screen.findByRole("button", { name: "Leave the league" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Check again");
    expect(screen.queryByRole("table")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Check again" }));
    expect(await screen.findByRole("table")).toBeTruthy();
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("lets an excluded account leave but not join", async () => {
    const { unmount } = render(<LeagueLive league={{ load: async () => ({ ...off, eligible: false }), setOptIn: async () => off }} />);
    await screen.findByText("This account is not part of the league.");
    expect(screen.queryByRole("button")).toBeNull();
    unmount();
    render(<LeagueLive league={{ load: async () => ({ ...off, eligible: false, optedIn: true }), setOptIn: async () => off }} />);
    expect(await screen.findByRole("button", { name: "Leave the league" })).toBeTruthy();
  });

  it("names the week", () => expect(weekOf("2026-11-30")).toBe("30 November"));
});
