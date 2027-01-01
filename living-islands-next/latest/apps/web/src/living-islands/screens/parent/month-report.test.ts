import { describe, expect, it } from "vitest";

import {
  SAMPLE_MONTH, SAMPLE_PREV_MONTH, SUBJECT_KEYS, accuracy, compareMonths, costliestTopics, cycleDates, fmtTime, monthReport,
  oneThatImproved, oneToWorkOn, parseTestMonth, subjectRows, totals, type MonthStats, type TopicMonth,
} from "./month-report";

const t = (code: string, asked: number, right: number, marks = 1): TopicMonth => ({ subject: "maths", code, title: code, asked, right, marks });
const month = (topics: TopicMonth[], days = 10): MonthStats => ({
  y: 2026, m: 9, days, topics,
  bySubject: { maths: { minutes: 60, answered: topics.reduce((a, x) => a + x.asked, 0), right: topics.reduce((a, x) => a + x.right, 0) }, english: { minutes: 30, answered: 0, right: 0 }, gat: { minutes: 0, answered: 0, right: 0 } },
});

describe("monthly parent report", () => {
  it("sample months add up: subject totals match their topics", () => {
    for (const s of [SAMPLE_MONTH, SAMPLE_PREV_MONTH])
      for (const k of SUBJECT_KEYS) {
        const ts = s.topics.filter((x) => x.subject === k);
        expect([ts.reduce((a, x) => a + x.asked, 0), ts.reduce((a, x) => a + x.right, 0)]).toEqual([s.bySubject[k].answered, s.bySubject[k].right]);
      }
  });

  it("this month vs last month", () => {
    expect(compareMonths(SAMPLE_MONTH, SAMPLE_PREV_MONTH)).toEqual([
      { k: "time", now: 370, prev: 245, diff: 125 },
      { k: "days", now: 17, prev: 12, diff: 5 },
      { k: "answered", now: 170, prev: 100, diff: 70 },
      { k: "accuracy", now: 72, prev: 66, diff: 6 },
    ]);
    // the first month: nothing to compare with
    expect(compareMonths(SAMPLE_MONTH, null).every((r) => r.prev === null && r.diff === null)).toBe(true);
  });

  it("accuracy is null with no questions, never 0%", () => {
    expect(accuracy(0, 0)).toBeNull();
    expect(accuracy(2, 3)).toBe(67);
    const rows = subjectRows(month([t("A", 4, 2)]), null);
    expect(rows.map((r) => [r.k, r.acc, r.share])).toEqual([["maths", 50, 67], ["english", null, 33], ["gat", null, 0]]);
  });

  it("by subject (sample)", () => {
    expect(subjectRows(SAMPLE_MONTH, SAMPLE_PREV_MONTH).map((r) => [r.k, r.minutes, r.share, r.acc, r.prevAcc])).toEqual([
      ["maths", 220, 59, 75, 71], ["english", 110, 30, 69, 59], ["gat", 40, 11, 69, 60],
    ]);
    expect(totals(SAMPLE_MONTH).minutes).toBe(370);
  });

  it("the 3 topics costing the most marks: marks missed, ties by lower accuracy, then order", () => {
    expect(costliestTopics(SAMPLE_MONTH).map((x) => x.code + ":" + x.lost)).toEqual(["N3:32", "turn:10", "E1.4:8"]);
    expect(costliestTopics(month([t("A", 10, 8), t("B", 4, 2), t("C", 2, 0), t("D", 5, 5)])).map((x) => x.code)).toEqual(["C", "B", "A"]);
    expect(costliestTopics(month([t("A", 5, 5)]))).toEqual([]);
    expect(oneToWorkOn(month([]))).toBeNull();
    expect(oneToWorkOn(SAMPLE_MONTH)?.title).toBe("Percentage");
  });

  it("one that improved: biggest rise with enough questions, never the one to work on", () => {
    const r = monthReport(SAMPLE_MONTH, SAMPLE_PREV_MONTH);
    expect(r.workOn?.code).toBe("N3");
    expect([r.improved?.code, r.improved?.prevAcc, r.improved?.acc]).toEqual(["N2", 56, 88]);
    // 1 of 1 doesn't count; a drop doesn't count
    expect(oneThatImproved(month([t("A", 1, 1), t("B", 6, 2)]), month([t("A", 6, 1), t("B", 6, 4)]))).toBeNull();
    expect(oneThatImproved(month([t("A", 6, 6)]), null)).toBeNull();
    expect(oneThatImproved(month([t("A", 6, 6), t("B", 6, 5)]), month([t("A", 6, 1), t("B", 6, 1)]), 5, { subject: "maths", code: "A" })?.code).toBe("B");
  });

  it("scholarship dates from 1 November 2026 (estimates)", () => {
    expect(cycleDates({ y: 2026, m: 10 }, "April 2027").map((d) => d.k + ":" + d.y + "-" + d.m + ":" + d.away)).toEqual(["open:2027-0:2", "close:2027-1:3", "test:2027-3:5", "interview:2027-4:6"]);
    // in March, applications are done; interviews (May to June) still to come
    expect(cycleDates({ y: 2027, m: 2 }, "April 2027").map((d) => d.k)).toEqual(["test", "interview"]);
    expect(parseTestMonth("Not sure yet", { y: 2026, m: 10 })).toEqual({ y: 2027, m: 3 });
    expect(parseTestMonth("May 2027", { y: 2026, m: 10 })).toEqual({ y: 2027, m: 4 });
  });

  it("time in both languages", () => {
    expect([fmtTime(370, "en"), fmtTime(370, "id"), fmtTime(40, "en"), fmtTime(120, "id")]).toEqual(["6 h 10 min", "6 j 10 mnt", "40 min", "2 j"]);
  });
});
