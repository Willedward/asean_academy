import { describe, expect, it } from "vitest";

import { checkpointFor, lessonAt, practiceFor, sampleCourse } from "../../content/sample-course";
import { ISLANDS } from "../../course";
import { finishMock, initialState, startSet } from "../gat/gat-state";
import { LEVELS, logSpaced, masteryAt, sampleMastery, starsFor, type MasteryLog } from "./mastery";
import { emptyLog } from "./retry-rules";
import { SAMPLE_TODAY, logMisses } from "./spaced-ladder";
import { checkpointResult, recordCheckpointResult, recordPaperResult } from "./session-results";

const N3 = 2; // island index of N3
const spot = { island: N3, lessonsDone: 4 };
const logs = () => ({ tryAgain: emptyLog(), mastery: {} as MasteryLog });

describe("practice paper results reach Try again and the skill meter (T2-03, T2-04)", () => {
  const qs = practiceFor(lessonAt(N3, 3)!);
  /* the journey: 27 of 32 with Q4 and Q7 given up, Q2 and Q6 right after a wrong try, a clue on Q3 */
  const items = qs.map((q, j) => {
    const gaveUp = j === 3 || j === 6, helped = j === 1 || j === 5 || j === 2;
    return { key: q.key, title: q.title, got: gaveUp ? 0 : q.marks, max: q.marks, clean: !gaveUp && !helped, gaveUp, guess: false, secs: 60 };
  });
  const r = recordPaperResult(logs(), { items }, qs, () => ({ i: N3, k: 3, own: true }), SAMPLE_TODAY);

  it("every given-up or helped question joins Try again on step 1, back tomorrow", () => {
    expect(r.tryAgain.later).toHaveLength(5);
    for (const row of r.tryAgain.later) expect(row).toMatchObject({ i: N3, k: 3, right: "Tomorrow", st: 1 });
    expect(r.tryAgain.later.map((x) => x.why)).toContain("You saw the working today");
    expect(r.tryAgain.done).toBe(false);
  });
  it("the meter follows the paper, not the sample history", () => {
    const got = items.reduce((a, x) => a + x.got, 0), max = items.reduce((a, x) => a + x.max, 0);
    const m = masteryAt(spot, N3, 3, r.mastery);
    expect(LEVELS[m.level]).toBe(got / max >= 0.8 ? "Solid" : "Familiar");
    expect(m.slipFrom).toBeUndefined();
    expect(m.best).toBeCloseTo(got / max);
  });
  it("stars follow the best paper: 100% gives 3", () => {
    const full = recordPaperResult(logs(), { items: items.map((x) => ({ ...x, got: x.max, clean: true, gaveUp: false })) }, qs, () => ({ i: N3, k: 4, own: true }), SAMPLE_TODAY);
    expect(starsFor(masteryAt(spot, N3, 4, full.mastery))).toBe(3);
    expect(full.tryAgain.later).toHaveLength(0);
    expect(starsFor(masteryAt(spot, N3, 3, recordPaperResult(logs(), { items: items.map((x) => ({ ...x, got: x.max * 0.5 })) }, qs, () => ({ i: N3, k: 3, own: true }), SAMPLE_TODAY).mastery))).toBe(1);
  });
  it("a lesson with no session results keeps its sample level", () => {
    expect(masteryAt(spot, N3, 0, r.mastery)).toEqual(sampleMastery(spot, N3, 0));
  });
  it("a mixed paper only counts the lesson's own questions on the meter", () => {
    const where = (j: number) => (j % 3 === 0 ? { i: N3, k: 3, own: true } : { i: 0, k: 1, own: false });
    const x = recordPaperResult(logs(), { items }, qs, where, SAMPLE_TODAY);
    expect(Object.keys(x.mastery)).toEqual([`${N3}:3`]);
    expect(x.tryAgain.later.some((row) => row.i === 0 && row.k === 1)).toBe(true);
  });
  it("a question already on the list moves back to step 1 instead of showing twice", () => {
    const again = logMisses(r.tryAgain, [{ i: N3, k: 3, q: qs[3]!, gaveUp: true, clean: false }], "practice", SAMPLE_TODAY);
    expect(again.later.filter((x) => x.q.key === qs[3]!.key)).toHaveLength(1);
    expect(again.later).toHaveLength(5);
  });
});

describe("checkpoint results reach Try again and the skill meter", () => {
  const isl = ISLANDS[N3]!, cp = checkpointFor(N3, 0)!;
  const right = cp.questions.map((_, k) => k !== 1 && k !== 5);
  const res = checkpointResult(isl, cp.questions, right, 0, cp.lessonFor);
  it("reports the score, the misses with their lesson, and a share per lesson", () => {
    expect(res).toMatchObject({ code: "N3", got: 6, total: 8, need: 6, pass: true });
    expect(res.missed.map((x) => x.q.key)).toEqual([cp.questions[1]!.key, cp.questions[5]!.key]);
    expect(res.perLesson).toHaveLength(isl.lessons.length);
    expect(res.perLesson.reduce((a, x) => a + x.max, 0)).toBe(8);
  });
  it("misses join Try again; a passed checkpoint puts every lesson at least Solid", () => {
    const r = recordCheckpointResult(logs(), N3, res, SAMPLE_TODAY);
    expect(r.tryAgain.later.map((x) => x.why)).toEqual(["From the N3 checkpoint today", "From the N3 checkpoint today"]);
    for (let k = 0; k < isl.lessons.length; k++) expect(masteryAt({ island: N3 + 1, lessonsDone: 0 }, N3, k, r.mastery).level).toBeGreaterThanOrEqual(3);
  });
  it("G1 has 7 questions: pass with 5", () => {
    const g1 = ISLANDS.findIndex((x) => x.code === "G1");
    const c = checkpointFor(g1, 0)!;
    expect(c.questions).toHaveLength(7);
    expect(checkpointResult(ISLANDS[g1]!, c.questions, c.questions.map((_, k) => k < 5), 0, c.lessonFor)).toMatchObject({ need: 5, pass: true });
    expect(sampleCourse.checkpoints[g1]?.forms[0]?.length).toBe(7);
  });
  it("spaced answers slip and climb on top of the session", () => {
    const m0 = masteryAt(spot, N3, 3, recordPaperResult(logs(), { items: [{ key: "a", got: 9, max: 10, clean: true, gaveUp: false }] }, [], () => ({ i: N3, k: 3, own: true }), SAMPLE_TODAY).mastery);
    expect(LEVELS[m0.level]).toBe("Solid");
    const slipped = masteryAt(spot, N3, 3, logSpaced({ [`${N3}:3`]: [{ kind: "paper", pct: 0.9 }] }, N3, 3, false));
    expect(LEVELS[slipped.level]).toBe("Familiar");
  });
});

describe("GAT mock blanks (T3-24)", () => {
  it("a blank is counted as left blank, not as a rule mistake", () => {
    const s = startSet(initialState(false), "mock");
    const picked = s.qs.map(() => -1), times = s.qs.map(() => 0);
    const r = finishMock({ ...s, picked, times }).res!;
    expect(r.blank).toBe(s.qs.length);
    expect(r.wrongFam).toEqual({});
  });
});
