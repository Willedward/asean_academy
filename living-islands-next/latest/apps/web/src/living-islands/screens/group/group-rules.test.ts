import { describe, expect, it } from "vitest";

import { CHEERS, CHEERS_PER_DAY } from "../../lib/cheers";
import { SAMPLE_TODAY_DATE } from "../../student-store";
import {
  CODE_CHARS, CHEERS_PER_FRIEND_PER_DAY, DAILY_PLANK_CAP, MAX_MEMBERS, REWARD_XP, addWork, approve, canCheer, checkCode, checkCodeFormat,
  contributionLine, createGroup, dayKey, dayLabel, daysToReset, decline, formatCode, inviteLine, makeCode, normalizeCode, planksFrom,
  questState, removeMember, requestJoin, rollWeek, sendCheer, targetFor, weekStart, type Group,
} from "./group-rules";
import { SAMPLE_GROUPS, sampleGroup } from "./group-data";

const TODAY = SAMPLE_TODAY_DATE; /* Tuesday 3 Nov 2026 */
const kid = (id: string) => ({ id, nickname: id, stage: 1 });
/** A group of n approved members, a..f. */
function groupOf(n: number): Group {
  let g = createGroup("K7P-4QX", "Coral Crew", kid("a"), TODAY);
  for (const id of ["b", "c", "d", "e", "f"].slice(0, n - 1)) g = requestJoin(g, kid(id), TODAY);
  for (const m of g.members) g = approve(g, m.id);
  return g;
}

describe("invite codes", () => {
  it("never uses characters that are easy to mix up", () => {
    for (const ch of "O0I1L") expect(CODE_CHARS.includes(ch)).toBe(false);
  });
  it("makes codes in the shown shape, the same for the same seed", () => {
    for (let s = 0; s < 200; s++) {
      const c = makeCode(s);
      expect(c).toMatch(/^[A-Z2-9]{3}-[A-Z2-9]{3}$/);
      expect(checkCodeFormat(c)).toEqual({ ok: true, code: c });
    }
    expect(makeCode(7)).toBe(makeCode(7));
    expect(new Set(Array.from({ length: 200 }, (_, s) => makeCode(s))).size).toBeGreaterThan(190);
  });
  it("accepts small letters, spaces and missing dashes", () => {
    expect(normalizeCode(" k7p 4qx ")).toBe("K7P4QX");
    expect(formatCode("k7p4qx")).toBe("K7P-4QX");
    expect(checkCodeFormat("k7p4qx")).toEqual({ ok: true, code: "K7P-4QX" });
  });
  it("names each problem", () => {
    expect(checkCodeFormat("")).toEqual({ ok: false, error: "empty" });
    expect(checkCodeFormat("K7P-4Q")).toEqual({ ok: false, error: "length" });
    expect(checkCodeFormat("K7P-4QXX")).toEqual({ ok: false, error: "length" });
    expect(checkCodeFormat("K0P-4QX")).toEqual({ ok: false, error: "chars" });
    expect(checkCodeFormat("NS-7K2P-QX4M")).toEqual({ ok: false, error: "parent-code" });
  });
  it("checks the group exists, has a seat, and you're not in one already", () => {
    const groups = [groupOf(3), { ...groupOf(6), code: "M3T-9RW" }];
    expect(checkCode("K7P-4QX", groups, { id: "me" })).toEqual({ ok: true, code: "K7P-4QX" });
    expect(checkCode("ABC-DEF", groups, { id: "me" })).toEqual({ ok: false, error: "unknown" });
    expect(checkCode("M3T-9RW", groups, { id: "me" })).toEqual({ ok: false, error: "full" });
    expect(checkCode("K7P-4QX", groups, { id: "a" })).toEqual({ ok: false, error: "own" });
    expect(checkCode("M3T-9RW", groups, { id: "me", groupCode: "K7P-4QX" })).toEqual({ ok: false, error: "already" });
  });
});

describe("joining with the parent's approval", () => {
  it("a new member waits until their parent approves", () => {
    let g = groupOf(3);
    g = requestJoin(g, kid("me"), TODAY);
    expect(g.members.find((m) => m.id === "me")?.status).toBe("waiting");
    expect(questState(g).members).toBe(3);
    g = approve(g, "me");
    expect(g.members.find((m) => m.id === "me")?.status).toBe("member");
    expect(questState(g).members).toBe(4);
  });
  it("the maker of a group waits for their parent too", () => {
    expect(createGroup("ABC-DEF", "Kite Club", kid("me"), TODAY).members[0]!.status).toBe("waiting");
  });
  it("declined means out of the group", () => {
    const g = decline(requestJoin(groupOf(3), kid("me"), TODAY), "me");
    expect(g.members.some((m) => m.id === "me")).toBe(false);
  });
  it("a waiting friend holds a seat, so a group never goes over 6", () => {
    let g = groupOf(5);
    g = requestJoin(g, kid("me"), TODAY);
    expect(g.members).toHaveLength(MAX_MEMBERS);
    expect(requestJoin(g, kid("late"), TODAY)).toBe(g);
    expect(checkCode(g.code, [g], { id: "late" })).toEqual({ ok: false, error: "full" });
  });
});

describe("size and the quest start", () => {
  it("under 3 approved members the quest waits", () => {
    const g = groupOf(2);
    expect(questState(g)).toMatchObject({ started: false, needMore: 1, planks: 0 });
    expect(inviteLine(1)).toBe("Invite 1 more friend to start the quest");
    expect(inviteLine(2)).toBe("Invite 2 more friends to start the quest");
    expect(questState(groupOf(3)).started).toBe(true);
  });
  it("the bridge needs 10 planks for each member", () => {
    expect([3, 4, 5, 6].map(targetFor)).toEqual([30, 40, 50, 60]);
    expect(targetFor(1)).toBe(30);
  });
});

describe("planks", () => {
  it("5 correct answers make a plank, the rest carries over", () => {
    expect(planksFrom({ correct: 9 })).toEqual([1, 4]);
    expect(planksFrom({ correct: 1 }, 4)).toEqual([1, 0]);
    expect(planksFrom({ lessons: 1 })).toEqual([2, 0]);
    expect(planksFrom({ tryAgain: 1, correct: 3 })).toEqual([2, 3]);
  });
  it("a practice paper adds planks for its answers and for finishing", () => {
    const r = addWork(groupOf(3), "a", { correct: 9, lessons: 1 }, TODAY);
    expect(r.added).toBe(3);
    expect(r.group.members[0]).toMatchObject({ planks: 3, carry: 4, dayPlanks: 3 });
    const r2 = addWork(r.group, "a", { correct: 1 }, TODAY);
    expect(r2.added).toBe(1);
    expect(r2.group.members[0]!.carry).toBe(0);
  });
  it("one member adds at most 6 planks a day", () => {
    let g = groupOf(3);
    let r = addWork(g, "a", { lessons: 2 }, TODAY); g = r.group;
    r = addWork(g, "a", { lessons: 2 }, TODAY);
    expect(r.added).toBe(DAILY_PLANK_CAP - 4);
    expect(r.capped).toBe(true);
    expect(addWork(r.group, "a", { lessons: 1 }, TODAY).added).toBe(0);
    const tomorrow = new Date(2026, 10, 4);
    expect(addWork(r.group, "a", { lessons: 1 }, tomorrow).added).toBe(2);
  });
  it("waiting members and quests that haven't started add nothing", () => {
    const g = requestJoin(groupOf(3), kid("me"), TODAY);
    expect(addWork(g, "me", { lessons: 1 }, TODAY).added).toBe(0);
    expect(addWork(groupOf(2), "a", { lessons: 1 }, TODAY).added).toBe(0);
  });
  it("finishing the bridge gives every member the reward once", () => {
    let g = groupOf(3);
    g = { ...g, members: g.members.map((m, i) => ({ ...m, planks: i === 0 ? 8 : 10 })) };
    const r = addWork(g, "a", { lessons: 2 }, TODAY);
    expect(r.added).toBe(2);
    expect(r.finishedNow).toBe(true);
    expect(r.rewardXp).toBe(REWARD_XP);
    expect(r.group.members.every((m) => m.rewarded)).toBe(true);
    expect(questState(r.group).finished).toBe(true);
    expect(addWork(r.group, "b", { lessons: 1 }, TODAY)).toMatchObject({ added: 0, rewardXp: 0 });
  });
  it("planks never go past the target", () => {
    let g = groupOf(3);
    g = { ...g, members: g.members.map((m, i) => ({ ...m, planks: i === 0 ? 9 : 10 })) };
    expect(addWork(g, "a", { lessons: 3 }, TODAY).added).toBe(1);
  });
  it("someone who leaves keeps their planks on the bridge", () => {
    let g = groupOf(4);
    g = { ...g, members: g.members.map((m) => ({ ...m, planks: 5 })) };
    g = removeMember(g, "d");
    expect(questState(g)).toMatchObject({ members: 3, planks: 20, target: 30 });
  });
  it("contribution lines stay warm", () => {
    expect(contributionLine(0)).toBe("Getting ready to build");
    expect(contributionLine(1)).toBe("Added 1 plank");
    expect(contributionLine(7)).toBe("Added 7 planks");
    for (const n of [0, 1, 7]) expect(contributionLine(n)).not.toMatch(/low|least|last|worst|behind/i);
  });
});

describe("the week starts on Monday", () => {
  it("finds the Monday", () => {
    expect(weekStart(TODAY)).toBe("2026-11-02");
    expect(weekStart(new Date(2026, 10, 2))).toBe("2026-11-02");
    expect(weekStart(new Date(2026, 10, 8))).toBe("2026-11-02"); /* Sunday */
    expect(weekStart(new Date(2026, 10, 9))).toBe("2026-11-09");
    expect(weekStart(new Date(2027, 0, 1))).toBe("2026-12-28");
    expect(daysToReset(TODAY)).toBe(6);
    expect(daysToReset(new Date(2026, 10, 8))).toBe(1);
  });
  it("resets planks, rewards and cheers, and keeps members", () => {
    let g = groupOf(3);
    g = { ...g, members: g.members.map((m) => ({ ...m, planks: 10, rewarded: true })), cheers: [{ from: "a", to: "b", cheer: "nice", day: dayKey(TODAY) }] };
    expect(rollWeek(g, new Date(2026, 10, 8))).toBe(g);
    const n = rollWeek(g, new Date(2026, 10, 9));
    expect(n.weekOf).toBe("2026-11-09");
    expect(n.members).toHaveLength(3);
    expect(n.members.every((m) => m.planks === 0 && !m.rewarded)).toBe(true);
    expect(n.cheers).toEqual([]);
    expect(questState(n).finished).toBe(false);
  });
  it("work in a new week counts on the new bridge", () => {
    let g = groupOf(3);
    g = { ...g, members: g.members.map((m) => ({ ...m, planks: 10 })) };
    const r = addWork(g, "a", { lessons: 1 }, new Date(2026, 10, 9));
    expect(r.added).toBe(2);
    expect(questState(r.group).planks).toBe(2);
  });
});

describe("cheers", () => {
  it("only preset cheers, only to friends in the group", () => {
    const g = requestJoin(groupOf(3), kid("me"), TODAY);
    expect(canCheer(g, "a", "b", TODAY, "keep")).toBe("ok");
    expect(canCheer(g, "a", "a", TODAY)).toBe("self");
    expect(canCheer(g, "a", "me", TODAY)).toBe("not-member");
    expect(canCheer(g, "a", "b", TODAY, "typed message")).toBe("unknown-cheer");
  });
  it(`at most ${CHEERS_PER_FRIEND_PER_DAY} to one friend and ${CHEERS_PER_DAY} a day`, () => {
    let g = groupOf(6);
    for (let i = 0; i < CHEERS_PER_FRIEND_PER_DAY; i++) g = sendCheer(g, "a", "b", "nice", TODAY).group;
    expect(sendCheer(g, "a", "b", "nice", TODAY).check).toBe("friend-limit");
    let sent = CHEERS_PER_FRIEND_PER_DAY;
    for (const to of ["c", "d", "e", "f"]) for (let i = 0; i < CHEERS_PER_FRIEND_PER_DAY && sent < CHEERS_PER_DAY; i++) { g = sendCheer(g, "a", to, CHEERS[i]!.id, TODAY).group; sent++; }
    expect(sent).toBe(CHEERS_PER_DAY);
    expect(canCheer(g, "a", "f", TODAY)).toBe("day-limit");
    expect(canCheer(g, "a", "f", new Date(2026, 10, 4))).toBe("ok");
  });
  it("labels the day", () => {
    expect(dayLabel("2026-11-03", TODAY)).toBe("today");
    expect(dayLabel("2026-11-02", TODAY)).toBe("yesterday");
    expect(dayLabel("2026-11-01", TODAY)).toBe("Sun");
  });
});

describe("sample groups", () => {
  it("are valid: real codes, 3 to 6 members, planks under the target", () => {
    for (const g of SAMPLE_GROUPS) {
      expect(checkCodeFormat(g.code).ok, g.code).toBe(true);
      expect(g.members.length).toBeGreaterThanOrEqual(3);
      expect(g.members.length).toBeLessThanOrEqual(MAX_MEMBERS);
      expect(g.weekOf).toBe(weekStart(TODAY));
    }
    const s = sampleGroup("progress", "Dimas", 2);
    const q = questState(s);
    expect(q.started).toBe(true);
    expect(q.planks).toBeLessThan(q.target);
    expect(questState(sampleGroup("finished", "Dimas", 2)).finished).toBe(true);
  });
});
