import { describe, expect, it } from "vitest";

import { CHEERS_PER_DAY } from "../../lib/cheers";
import {
  zonesLine, DAILY_CAP, DIVISIONS, NOT_SAID, ZONE_LABEL, accessLine, addCapped, canCheer, capLine, capNote, cheersLeft, daysLeft, daysLeftLine,
  divisionName, divisionStep, gapToNextZone, groupByActivity, isSafeNickname, leagueAccess, nextDivision, nickname, nicknameChoices,
  parentSwitchShows, pointsFor, publicCard, rankLabel, rankRows, resultCopy, sameWeek, showsMe, weekEnd, weekLabel, weekResult,
  weekStart, weekday, youLine, zoneFor, zoneLine, zoneSizes, type WeekResult, type Zone,
} from "./league-rules";
import { FINAL_FACTOR, FINAL_YOU, SAMPLE_GROUP, SAMPLE_NICKNAME, SAMPLE_YOU, YOU_ID, groupRows } from "./league-data";
import { SAMPLE_TODAY_DATE } from "../../student-store";

describe("divisions", () => {
  it("has 10, from Harbour up to Lion City", () => {
    expect(DIVISIONS).toHaveLength(10);
    expect(DIVISIONS[0]).toBe("Harbour");
    expect(DIVISIONS[9]).toBe("Lion City");
    expect(new Set(DIVISIONS).size).toBe(10);
    expect(divisionName(-3)).toBe("Harbour");
    expect(divisionName(99)).toBe("Lion City");
    expect(divisionStep(2)).toBe("Division 3 of 10");
  });
});

describe("points", () => {
  it("come from right answers and skill steps, not time", () => {
    expect(pointsFor({ correct: 3 })).toBe(30);
    expect(pointsFor({ levelsUp: 2 })).toBe(40);
    expect(pointsFor({ correct: 4, levelsUp: 1 })).toBe(60);
    expect(pointsFor({})).toBe(0);
    expect(pointsFor({ correct: -2, levelsUp: -1 })).toBe(0);
  });
  it("stop at the daily cap", () => {
    expect(addCapped(60, 50)).toEqual({ added: 50, today: 110, atCap: false, justHitCap: false });
    expect(addCapped(280, 50)).toEqual({ added: 20, today: DAILY_CAP, atCap: true, justHitCap: true });
    expect(addCapped(DAILY_CAP, 50)).toEqual({ added: 0, today: DAILY_CAP, atCap: true, justHitCap: false });
    expect(addCapped(0, -10).added).toBe(0);
    expect(capLine(60)).toBe("60 of 300");
    expect(capLine(400)).toBe("300 of 300");
    expect(capNote(300)).not.toMatch(NOT_SAID);
    expect(capNote(60)).toBe("240 more points can count today.");
  });
});

describe("the week", () => {
  it("runs Monday to Sunday", () => {
    const tue = SAMPLE_TODAY_DATE; // Tuesday 3 Nov 2026
    expect(weekday(tue)).toBe(1);
    expect(weekStart(tue)).toEqual(new Date(2026, 10, 2));
    expect(weekEnd(tue)).toEqual(new Date(2026, 10, 8));
    expect(daysLeft(tue)).toBe(6);
    expect(daysLeft(new Date(2026, 10, 2))).toBe(7);
    expect(daysLeft(new Date(2026, 10, 8))).toBe(1);
    expect(daysLeftLine(new Date(2026, 10, 8))).toBe("Last day of the week");
    expect(daysLeftLine(tue)).toBe("6 days left");
    expect(sameWeek(new Date(2026, 10, 2), new Date(2026, 10, 8))).toBe(true);
    expect(sameWeek(new Date(2026, 10, 8), new Date(2026, 10, 9))).toBe(false);
    expect(weekLabel(tue)).toBe("2 to 8 Nov");
    expect(weekLabel(new Date(2026, 11, 30))).toBe("28 Dec to 3 Jan");
  });
});

describe("groups and ranks", () => {
  it("makes groups of about 20, matched by activity", () => {
    const st = Array.from({ length: 53 }, (_, i) => ({ id: `s${i}`, activity: i * 10 }));
    const gs = groupByActivity(st);
    expect(gs.map((g) => g.length)).toEqual([18, 18, 17]);
    expect(gs.flat()).toHaveLength(53);
    /* the busiest students are together */
    expect(gs[0]!.every((s) => s.activity >= gs[1]![0]!.activity)).toBe(true);
    expect(groupByActivity([{ id: "a", activity: 1 }])).toHaveLength(1);
    expect(groupByActivity([])).toEqual([]);
  });
  it("ranks by points, ties to whoever got there first", () => {
    const r = rankRows([{ id: "b", points: 50, at: 2 }, { id: "a", points: 80 }, { id: "c", points: 50, at: 1 }]);
    expect(r.map((x) => `${x.id}${x.rank}`)).toEqual(["a1", "c2", "b3"]);
  });
});

describe("zones", () => {
  it("top 5 move up, bottom 3 build up, for a group of 20", () => {
    expect(zoneSizes(20, 2)).toEqual({ up: 5, down: 3 });
    const zones = Array.from({ length: 20 }, (_, i) => zoneFor(i + 1, 20, 2));
    expect(zones.filter((z) => z === "up")).toHaveLength(5);
    expect(zones.filter((z) => z === "keep-going")).toHaveLength(3);
    expect(zones[4]).toBe("up"); expect(zones[5]).toBe("stay"); expect(zones[16]).toBe("stay"); expect(zones[17]).toBe("keep-going");
  });
  it("says plainly what happens at the end of the week, with the real numbers (U-07)", () => {
    expect(zonesLine(2)).toBe("At the end of the week, the top 5 move up a division. The last 3 play in the division below next week. Everyone else stays.");
    expect(zonesLine(0)).toBe("At the end of the week, the top 5 move up a division. Everyone else stays.");
    expect(zonesLine(9)).toMatch(/^At the end of the week, nobody moves up from Lion City, the top division\. The last 3/);
  });
  it("nobody moves up from Lion City or down from Harbour", () => {
    expect(zoneSizes(20, 9).up).toBe(0);
    expect(zoneSizes(20, 0).down).toBe(0);
    expect(zoneFor(20, 20, 0)).toBe("stay");
    expect(zoneFor(1, 20, 9)).toBe("stay");
  });
  it("small groups keep someone in the middle; 0 points never moves up", () => {
    for (let n = 2; n <= 25; n++) for (let d = 0; d < 10; d++) { const z = zoneSizes(n, d); expect(z.up + z.down).toBeLessThan(n); }
    expect(zoneSizes(1, 3)).toEqual({ up: 0, down: 0 });
    expect(zoneFor(1, 20, 2, 0)).toBe("stay");
  });
  it("no rank number in the Keep going zone", () => {
    expect(rankLabel(18, "keep-going")).toBeNull();
    expect(rankLabel(6, "stay")).toBe("6");
  });
  it("end of week: promoted, stayed or building up, one division at a time", () => {
    expect(weekResult("up")).toBe("promoted");
    expect(weekResult("stay")).toBe("stayed");
    expect(weekResult("keep-going")).toBe("building-up");
    expect(nextDivision(2, "promoted")).toBe(3);
    expect(nextDivision(2, "building-up")).toBe(1);
    expect(nextDivision(0, "building-up")).toBe(0);
    expect(nextDivision(9, "promoted")).toBe(9);
  });
  it("the sample week's final tables match the end-of-week cards", () => {
    const fin = (you: number) => groupRows(SAMPLE_GROUP.map((o) => ({ ...o, points: Math.round(o.points * FINAL_FACTOR) })), you).find((r) => r.id === YOU_ID)!;
    expect(fin(FINAL_YOU.promoted).zone).toBe("up");
    expect(fin(FINAL_YOU["building-up"]).zone).toBe("keep-going");
  });
  it("gap to the zone above", () => {
    const rows = groupRows(SAMPLE_GROUP, SAMPLE_YOU.week);
    const you = rows.find((r) => r.id === YOU_ID)!;
    expect(you.rank).toBe(6);
    expect(gapToNextZone(rows, you, 2)).toBe(rows[4]!.points - you.points + 1);
    const top = rows[0]!;
    expect(gapToNextZone(rows, top, 2)).toBe(0);
  });
});

describe("calm wording", () => {
  it("never shames, never says last, no em dashes", () => {
    const lines: string[] = [];
    for (let d = 0; d < 10; d++) {
      for (const z of ["up", "stay", "keep-going"] as Zone[]) { lines.push(zoneLine(z, d)); for (const r of [1, 4, 18]) lines.push(youLine(z, r, d, 25)); }
      for (const r of ["promoted", "stayed", "building-up"] as WeekResult[]) lines.push(...Object.values(resultCopy(r, d)));
    }
    lines.push(...Object.values(ZONE_LABEL).filter((x): x is string => !!x), capNote(0), capNote(300), accessLine("parent-off")!, accessLine("waiting")!);
    for (const l of lines) { expect(l, l).not.toMatch(NOT_SAID); expect(l, l).not.toMatch(/—/); }
  });
  it("moving down is worded as building up", () => {
    expect(resultCopy("building-up", 1).line).toBe("Next week you'll build up in Harbour again.");
    expect(resultCopy("promoted", 2).title).toBe("You moved up to Mangrove!");
    expect(ZONE_LABEL["keep-going"]).toBe("Keep going");
  });
});

describe("cheers", () => {
  it("a small daily limit, one a day to the same student, never to yourself", () => {
    expect(canCheer([], "a", 1, "me")).toBe("ok");
    expect(canCheer([], "me", 1, "me")).toBe("self");
    expect(canCheer([{ to: "a", cheer: "nice", day: 1 }], "a", 1, "me")).toBe("already");
    expect(canCheer([{ to: "a", cheer: "nice", day: 0 }], "a", 1, "me")).toBe("ok");
    const full = Array.from({ length: CHEERS_PER_DAY }, (_, i) => ({ to: `s${i}`, cheer: "nice", day: 1 }));
    expect(canCheer(full, "z", 1, "me")).toBe("limit");
    expect(cheersLeft(full, 1)).toBe(0);
    expect(cheersLeft(full, 2)).toBe(CHEERS_PER_DAY);
  });
});

describe("safety", () => {
  it("nicknames come from the safe list only", () => {
    expect(nickname(3)).toBe(nickname(3));
    for (let i = 0; i < 300; i++) expect(isSafeNickname(nickname(i)), nickname(i)).toBe(true);
    expect(isSafeNickname("Dimas Pratama")).toBe(false);
    expect(isSafeNickname("Swift Hornbill 5")).toBe(false);
    const c = nicknameChoices(0);
    expect(new Set(c).size).toBe(4);
    expect(nicknameChoices(1)).not.toEqual(c);
    for (const r of SAMPLE_GROUP) expect(isSafeNickname(r.nickname), r.nickname).toBe(true);
    const names = [...SAMPLE_GROUP.map((r) => r.nickname), SAMPLE_NICKNAME];
    expect(new Set(names).size).toBe(names.length);
    for (const r of SAMPLE_GROUP) expect(r.nickname.startsWith(SAMPLE_NICKNAME.replace(/ \d+$/, "")), r.nickname).toBe(false);
  });
  it("a row shows only nickname, avatar, division and this week's points", () => {
    const card = publicCard({ ...SAMPLE_GROUP[0]!, points: 120 }, 2);
    expect(Object.keys(card).sort()).toEqual(["avatar", "division", "nickname", "points"]);
    expect(card.division).toBe("Reef");
  });
  it("parent switch and under 13", () => {
    expect(leagueAccess(null, 12)).toBe("waiting");
    expect(leagueAccess(null, 13)).toBe("on");
    expect(leagueAccess(true, 12)).toBe("on");
    expect(leagueAccess(false, 15)).toBe("parent-off");
    expect(parentSwitchShows(null, 12)).toBe(false);
    expect(parentSwitchShows(null, 14)).toBe(true);
    expect(showsMe("waiting", null)).toBe(false);
    expect(showsMe("waiting", true)).toBe(false);
    expect(showsMe("on", null)).toBe(true);
    expect(showsMe("on", false)).toBe(false);
    expect(accessLine("parent-off")).toBe("Your parent has turned the league off.");
    expect(accessLine("on")).toBeNull();
  });
});
