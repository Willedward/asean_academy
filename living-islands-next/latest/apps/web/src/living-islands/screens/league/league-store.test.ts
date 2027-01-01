import { beforeEach, describe, expect, it } from "vitest";

import { familyStore } from "../signup/signup-store";
import { DAILY_CAP } from "./league-rules";
import { SAMPLE_YOU } from "./league-data";
import { leagueStore, youToday, youWeek } from "./league-store";
import { levelsGained } from "./use-league-earn";
import { logPaper } from "../review/mastery";

beforeEach(() => { familyStore.reset(); familyStore.ensureSample(); leagueStore.reset(); });

describe("league points in the preview store", () => {
  it("adds right answers and skill steps, up to the daily cap", () => {
    expect(leagueStore.earn({ correct: 4 })).toBe(40);
    expect(youToday(leagueStore.get())).toBe(SAMPLE_YOU.today + 40);
    expect(youWeek(leagueStore.get())).toBe(SAMPLE_YOU.week + 40);
    expect(leagueStore.earn({ levelsUp: 1 })).toBe(20);
    leagueStore.earn({ correct: 100 });
    expect(youToday(leagueStore.get())).toBe(DAILY_CAP);
    expect(leagueStore.get().capHit).toBe(1);
    expect(leagueStore.earn({ correct: 3 })).toBe(0);
  });
  it("adds nothing while the league is off or hidden", () => {
    familyStore.setLeague(false, "en", new Date());
    expect(leagueStore.earn({ correct: 4 })).toBe(0);
    familyStore.clearLeagueChoice(); /* Dimas is 12: waits for the parent */
    expect(leagueStore.earn({ correct: 4 })).toBe(0);
    familyStore.setLeague(true, "en", new Date());
    leagueStore.setShowMe(false);
    expect(leagueStore.earn({ correct: 4 })).toBe(0);
    leagueStore.setShowMe(true);
    expect(leagueStore.earn({ correct: 4 })).toBe(40);
  });
  it("the parent's switch is a consent record", () => {
    const n = familyStore.get().records.length;
    familyStore.setLeague(false, "en", new Date());
    expect(familyStore.get().records).toHaveLength(n + 1);
    expect(familyStore.get().records[0]!.league).toBe(false);
    expect(familyStore.get().league).toBe(false);
  });
  it("cheers: one a day to each student", () => {
    expect(leagueStore.cheer("m1", "nice")).toBe("ok");
    expect(leagueStore.cheer("m1", "keep")).toBe("already");
    expect(leagueStore.cheer("you", "keep")).toBe("self");
  });
  it("end of week: the division moves and the week starts at 0", () => {
    leagueStore.endWeek("promoted");
    leagueStore.startNewWeek();
    expect(leagueStore.get().division).toBe(3);
    expect(youWeek(leagueStore.get())).toBe(0);
    leagueStore.reset(); leagueStore.endWeek("building-up"); leagueStore.startNewWeek();
    expect(leagueStore.get().division).toBe(1);
  });
  it("skill steps up are found from the mastery log", () => {
    const spot = { island: 2, lessonsDone: 3 };
    const before = {};
    const after = logPaper(before, 2, 3, 9, 10); /* lesson 4 of island 3, new: a strong paper takes it up */
    expect(levelsGained(spot, before, after)).toBeGreaterThan(0);
    expect(levelsGained(spot, after, after)).toBe(0);
  });
});
