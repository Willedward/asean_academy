import { describe, expect, it } from "vitest";

import { SAMPLE_MESSAGES, SAMPLE_QUIET, daysLine, fromMin, inQuiet, nextReminder, reminderTimes, sendTime, timeLabel, toMin, unreadCount } from "./messages-rules";

const WEEKDAYS = [true, true, true, true, true, false, false];

describe("messages", () => {
  it("counts unread", () => {
    expect(unreadCount(SAMPLE_MESSAGES, [])).toBe(SAMPLE_MESSAGES.length);
    expect(unreadCount(SAMPLE_MESSAGES, [SAMPLE_MESSAGES[0]!.id])).toBe(SAMPLE_MESSAGES.length - 1);
  });
  it("never says a person marked the essay", () => {
    for (const m of SAMPLE_MESSAGES) expect(`${m.title} ${m.body}`).not.toMatch(/teacher|tutor|mentor|marker|marked by|checked by/i);
  });
  it("has no em dashes", () => {
    for (const m of SAMPLE_MESSAGES) expect(`${m.title} ${m.body}`).not.toContain("\u2014");
  });
});

describe("times and quiet hours", () => {
  it("reads and writes times", () => {
    expect(toMin("19:30")).toBe(1170);
    expect(fromMin(1170)).toBe("19:30");
    expect(fromMin(-30)).toBe("23:30");
    expect(timeLabel("19:00")).toBe("7 pm");
    expect(timeLabel("06:30")).toBe("6:30 am");
    expect(timeLabel("12:00")).toBe("12 pm");
    expect(timeLabel("00:00")).toBe("12 am");
  });
  it("quiet hours can cross midnight", () => {
    const q = { from: "21:00", to: "06:00" };
    expect(inQuiet("21:00", q)).toBe(true);
    expect(inQuiet("23:30", q)).toBe(true);
    expect(inQuiet("05:59", q)).toBe(true);
    expect(inQuiet("06:00", q)).toBe(false);
    expect(inQuiet("20:30", q)).toBe(false);
    expect(inQuiet("14:00", { from: "13:00", to: "15:00" })).toBe(true);
    expect(inQuiet("10:00", { from: "08:00", to: "08:00" })).toBe(false);
  });
  it("offers no reminder time inside quiet hours", () => {
    const t = reminderTimes({ from: "20:00", to: "06:00" });
    expect(t[0]).toBe("15:00");
    expect(t[t.length - 1]).toBe("19:30");
    expect(t.some((x) => inQuiet(x, { from: "20:00", to: "06:00" }))).toBe(false);
  });
  it("moves a reminder out of quiet hours set later by the parent", () => {
    expect(sendTime("21:30", SAMPLE_QUIET)).toBe("20:30");
    expect(sendTime("19:00", SAMPLE_QUIET)).toBe("19:00");
  });
});

describe("the next reminder", () => {
  const tue4pm = new Date(2026, 10, 3, 16);
  it("is today when today is a study day and the time is still ahead", () => {
    const d = nextReminder(tue4pm, { on: true, time: "19:00", days: null }, WEEKDAYS, SAMPLE_QUIET)!;
    expect([d.getDate(), d.getHours()]).toEqual([3, 19]);
  });
  it("follows the days picked instead of the plan", () => {
    const d = nextReminder(tue4pm, { on: true, time: "15:00", days: [false, false, false, false, false, true, false] }, WEEKDAYS, SAMPLE_QUIET)!;
    expect([d.getDay(), d.getDate()]).toEqual([6, 7]);
  });
  it("is null when off or with no days", () => {
    expect(nextReminder(tue4pm, { on: false, time: "19:00", days: null }, WEEKDAYS, SAMPLE_QUIET)).toBeNull();
    expect(nextReminder(tue4pm, { on: true, time: "19:00", days: Array(7).fill(false) as boolean[] }, WEEKDAYS, SAMPLE_QUIET)).toBeNull();
  });
  it("names the days plainly", () => {
    expect(daysLine(WEEKDAYS)).toBe("Weekdays");
    expect(daysLine(Array(7).fill(true) as boolean[])).toBe("Every day");
    expect(daysLine([true, false, true, false, false, true, false])).toBe("Mon, Wed and Sat");
    expect(daysLine(Array(7).fill(false) as boolean[])).toBe("No days");
  });
});
