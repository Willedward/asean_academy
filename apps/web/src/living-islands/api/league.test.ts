import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ getEngagementProgress: vi.fn(), getLeagueStandings: vi.fn(), setLeagueOptIn: vi.fn() }));
vi.mock("@/lib/api/engagement-preview", () => api);

import { liveLeague, makeLiveLeague } from "./league";

const progress = (opted_in: boolean, eligible = true) => ({
  week_xp: 20, day_xp: 10, daily_xp_cap: 25, league: { title: "Test league", assigned: true, eligible, opted_in, alias: opted_in && eligible ? "Hornbill 0123456789AB" : null },
});
const board = { week_start: "2026-11-30", timezone: "Asia/Jakarta", entries: [{ entry_id: "e1", alias: "Hornbill 0123456789AB", xp: 0, rank: 1, is_you: true }] };

describe("liveLeague", () => {
  beforeEach(() => { vi.resetAllMocks(); api.getLeagueStandings.mockResolvedValue(board); });

  it("does not ask for the standings while the learner is out", async () => {
    api.getEngagementProgress.mockResolvedValue(progress(false));
    expect(await liveLeague.load()).toMatchObject({ optedIn: false, alias: null, table: null, weekXp: 20, dayXp: 10, dayCap: 25 });
    expect(api.getLeagueStandings).not.toHaveBeenCalled();
    expect(api.setLeagueOptIn).not.toHaveBeenCalled();
  });
  it("shows the server's table once the learner is in", async () => {
    api.getEngagementProgress.mockResolvedValue(progress(true));
    expect((await liveLeague.setOptIn(true)).table).toEqual({ weekStart: "2026-11-30", timezone: "Asia/Jakarta", rows: [{ id: "e1", alias: "Hornbill 0123456789AB", xp: 0, rank: 1, you: true }] });
    expect(api.setLeagueOptIn).toHaveBeenCalledWith(true, "preview");
  });
  it("has no table for an excluded account that is still in", async () => {
    api.getEngagementProgress.mockResolvedValue(progress(true, false));
    expect(await liveLeague.load()).toMatchObject({ optedIn: true, eligible: false, table: null });
    expect(api.getLeagueStandings).not.toHaveBeenCalled();
  });
  it("uses the real league routes when the league is switched on", async () => {
    api.getEngagementProgress.mockResolvedValue(progress(true));
    await makeLiveLeague("live").setOptIn(false);
    expect(api.setLeagueOptIn).toHaveBeenCalledWith(false, "live");
    expect(api.getEngagementProgress).toHaveBeenCalledWith("live");
    expect(api.getLeagueStandings).toHaveBeenCalledWith("live");
  });
});
