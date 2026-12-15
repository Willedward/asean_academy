import { describe, expect, it } from "vitest";

import { ISLANDS } from "../../course";
import { ROUTED, headOf } from "../../preview/routes";
import { TUTORS, sampleTutoring, NOW, TODAY, RINA_STUDENTS, dayLabel, whenLabel } from "./tutoring-data";
import {
  PACKS, addDays, addMonths, canBook, homeworkChoices, homeworkTarget, isSafetyFlag, mentorsFor, meetingLink, packById, packEnds,
  packStatus, ratingDue, ratingSessions, replyWithin, reportReady, upcoming, weakTopics, type TutorSession,
} from "./tutoring-rules";

const COUNTS = ISLANDS.map((x) => x.lessons.length);
const ses = (id: string, tutorId: string, at: string, state: TutorSession["state"] = "done"): TutorSession => ({ id, tutorId, at, state });

describe("packs and their end dates", () => {
  it("has the approved line-up", () => {
    expect(PACKS.map((p) => p.sessions)).toEqual([1, 4, 8, 12, 2, 3]);
  });
  it("Try 1 lasts 2 weeks, 4 a month, 8 two months, 12 three months", () => {
    expect(packEnds(packById("try1"), "2026-11-03")).toBe("2026-11-17");
    expect(packEnds(packById("pack4"), "2026-11-03")).toBe("2026-12-03");
    expect(packEnds(packById("pack8"), "2026-10-20")).toBe("2026-12-20");
    expect(packEnds(packById("pack12"), "2026-11-03")).toBe("2027-02-03");
  });
  it("adds months without spilling into the next month", () => {
    expect(addMonths("2027-01-31", 1)).toBe("2027-02-28");
    expect(addMonths("2026-11-30", 3)).toBe("2027-02-28");
    expect(addMonths("2027-12-15", 1)).toBe("2028-01-15");
    expect(addDays("2026-12-25", 14)).toBe("2027-01-08");
  });
});

describe("sessions left", () => {
  const fp = { packId: "pack8" as const, bought: "2026-10-20" };
  it("counts booked and done sessions, not cancelled ones or ones before the pack", () => {
    const s = [ses("a", "rina", "2026-10-22T16:00"), ses("b", "rina", "2026-11-07T10:00", "booked"), ses("c", "rina", "2026-11-01T10:00", "cancelled"), ses("old", "rina", "2026-10-01T10:00")];
    const st = packStatus(fp, s, "2026-11-03");
    expect(st.used).toBe(2);
    expect(st.left).toBe(6);
    expect(st.ends).toBe("2026-12-20");
    expect(st.daysLeft).toBe(47);
    expect(st.ended).toBe(false);
  });
  it("a new pack doesn't count sessions booked from the old one", () => {
    const s = [{ ...ses("b", "rina", "2026-11-07T10:00", "booked"), pack: "2026-10-20" }];
    expect(packStatus({ packId: "try1", bought: "2026-11-03" }, s, "2026-11-03").left).toBe(1);
    expect(packStatus(fp, s, "2026-11-03").left).toBe(7);
  });
  it("has nothing left once the pack has ended", () => {
    const st = packStatus(fp, [], "2026-12-21");
    expect(st.ended).toBe(true);
    expect(st.left).toBe(0);
    expect(packStatus(fp, [], "2026-12-20").ended).toBe(false);
  });
  it("the sample family has 3 of 8 left", () => {
    const t = sampleTutoring();
    expect(packStatus(t.pack!, t.sessions, TODAY).left).toBe(3);
  });
});

describe("booking", () => {
  const st = packStatus({ packId: "pack4", bought: "2026-11-03" }, [], "2026-11-03");
  it("books a free time inside the pack", () => {
    expect(canBook(st, "2026-11-07T10:00", NOW)).toEqual({ ok: true });
  });
  it("refuses past times, times after the pack ends and taken times", () => {
    expect(canBook(st, "2026-11-03T10:00", NOW)).toEqual({ ok: false, why: "past" });
    expect(canBook(st, "2026-12-04T10:00", NOW)).toEqual({ ok: false, why: "after-end" });
    expect(canBook(st, "2026-12-03T10:00", NOW)).toEqual({ ok: true });
    expect(canBook(st, "2026-11-07T10:00", NOW, ["2026-11-07T10:00"])).toEqual({ ok: false, why: "taken" });
  });
  it("refuses when no sessions are left", () => {
    const full = packStatus({ packId: "try1", bought: "2026-11-03" }, [ses("x", "rina", "2026-11-05T10:00", "booked")], "2026-11-03");
    expect(canBook(full, "2026-11-07T10:00", NOW)).toEqual({ ok: false, why: "none-left" });
  });
  it("lists upcoming sessions soonest first", () => {
    const s = [ses("b", "rina", "2026-11-09T10:00", "booked"), ses("a", "bayu", "2026-11-05T10:00", "booked"), ses("c", "rina", "2026-11-01T10:00", "booked")];
    expect(upcoming(s, NOW).map((x) => x.id)).toEqual(["a", "b"]);
  });
});

describe("the private rating prompt", () => {
  it("asks after the first session with each new tutor", () => {
    const s = [ses("1", "rina", "2026-10-01T10:00"), ses("2", "rina", "2026-10-02T10:00"), ses("3", "bayu", "2026-10-03T10:00")];
    expect([...ratingSessions(s)]).toEqual(["1", "3"]);
  });
  it("then about every 4th session", () => {
    const s = Array.from({ length: 10 }, (_, i) => ses(String(i + 1), "rina", `2026-10-${String(i + 1).padStart(2, "0")}T10:00`));
    expect([...ratingSessions(s)]).toEqual(["1", "5", "9"]);
  });
  it("a new tutor restarts the count", () => {
    const s = [ses("1", "rina", "2026-10-01T10:00"), ses("2", "rina", "2026-10-02T10:00"), ses("3", "bayu", "2026-10-03T10:00"), ses("4", "rina", "2026-10-04T10:00"), ses("5", "rina", "2026-10-05T10:00"), ses("6", "rina", "2026-10-06T10:00"), ses("7", "rina", "2026-10-07T10:00")];
    expect([...ratingSessions(s)]).toEqual(["1", "3", "7"]);
  });
  it("ignores booked and cancelled sessions", () => {
    expect([...ratingSessions([ses("1", "rina", "2026-10-01T10:00", "booked"), ses("2", "rina", "2026-10-02T10:00", "cancelled")])]).toEqual([]);
  });
  it("shows once per session: answered or skipped ones don't come back", () => {
    const t = sampleTutoring();
    expect(ratingDue(t.sessions, new Set(Object.keys(t.rated)))?.id).toBe("s4");
    expect(ratingDue(t.sessions, new Set(["s1", "s4"]))).toBeNull();
  });
  it("an uncomfortable answer is a same-day safety report", () => {
    expect(isSafetyFlag({ sessionId: "x", uncomfortable: true })).toBe(true);
    expect(isSafetyFlag({ sessionId: "x" })).toBe(false);
    expect(replyWithin("safety")).toBe("same-day");
    expect(replyWithin("other")).toBe("2-working-days");
  });
});

describe("meeting links", () => {
  it("are the same for the same session and differ between sessions", () => {
    expect(meetingLink("s5", "meet")).toBe(meetingLink("s5", "meet"));
    expect(meetingLink("s5", "meet")).not.toBe(meetingLink("s6", "meet"));
    expect(meetingLink("s5", "meet")).toMatch(/^meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}$/);
    expect(meetingLink("s5", "zoom")).toMatch(/^zoom\.us\/j\/\d{10}$/);
  });
});

describe("homework", () => {
  it("opens the real lesson, practice paper or Try again", () => {
    expect(homeworkTarget({ kind: "lesson", island: 2, lesson: 3 }).target).toBe("lesson:n3:3");
    expect(homeworkTarget({ kind: "paper", island: 2, lesson: 1 }).target).toBe("practise:n3:1");
    expect(homeworkTarget({ kind: "try-again" }).target).toBe("review");
    expect(homeworkTarget({ kind: "paper", island: 2, lesson: 1 }).title).toBe(`Practice paper: ${ISLANDS[2]!.lessons[1]}`);
  });
  it("offers lessons up to the next one, papers only for finished lessons", () => {
    const c = homeworkChoices({ island: 1, lessonsDone: 1 }, COUNTS);
    const lessons = c.filter((x) => x.kind === "lesson"), papers = c.filter((x) => x.kind === "paper");
    expect(lessons.length).toBe(ISLANDS[0]!.lessons.length + 2);
    expect(lessons[lessons.length - 1]).toEqual({ kind: "lesson", island: 1, lesson: 1 });
    expect(papers.length).toBe(ISLANDS[0]!.lessons.length + 1);
    expect(c[c.length - 1]).toEqual({ kind: "try-again" });
  });
  it("every homework target has a route", () => {
    for (const st of RINA_STUDENTS) for (const p of homeworkChoices(st.spot, COUNTS)) {
      const t = homeworkTarget(p).target;
      expect(ROUTED.has(headOf(t)), t).toBe(true);
    }
  });
});

describe("weak topics and reports", () => {
  it("lists the weakest finished lessons first and never a mastered one", () => {
    const w = weakTopics({ island: 2, lessonsDone: 3 }, COUNTS);
    expect(w.length).toBeGreaterThan(0);
    expect(w.length).toBeLessThanOrEqual(5);
    expect(w.every((x) => x.level !== "Mastered")).toBe(true);
    const rank = ["New", "Tried", "Familiar", "Solid"];
    for (let j = 1; j < w.length; j++) expect(rank.indexOf(w[j]!.level)).toBeGreaterThanOrEqual(rank.indexOf(w[j - 1]!.level));
  });
  it("a slipped lesson comes before others at its level", () => {
    const w = weakTopics({ island: 2, lessonsDone: 3 }, COUNTS, undefined, 50);
    const firstSlip = w.findIndex((x) => x.slip), lvl = w[firstSlip]?.level;
    if (firstSlip >= 0) expect(w.findIndex((x) => x.level === lvl)).toBe(firstSlip);
  });
  it("needs every part of the parent report", () => {
    expect(reportReady({ did: "Ratio", wentWell: "Bars", practise: "Paper 2", next: "Percent" })).toBe(true);
    expect(reportReady({ did: "Ratio", wentWell: "", practise: "Paper 2", next: "Percent" })).toBe(false);
  });
});

describe("sample data", () => {
  it("every tutor has times, subjects and only approved written reviews", () => {
    for (const t of TUTORS) { expect(t.slots.length).toBeGreaterThan(0); expect(t.subjects.length).toBeGreaterThan(0); for (const r of t.reviews) { expect(r.en).toBeTruthy(); expect(r.id).toBeTruthy(); } }
  });
  it("labels dates in English and Indonesian", () => {
    expect(dayLabel("2026-11-07T10:00")).toBe("Sat 7 Nov");
    expect(whenLabel("2026-11-07T10:00", "id")).toBe("Sab 7 Nov, 10.00 WIB");
  });
});

describe("the mentor page (4 Dec 2026)", () => {
  it("filters by subject, and every filter has someone", () => {
    expect(mentorsFor(TUTORS, "all")).toHaveLength(TUTORS.length);
    for (const s of ["maths", "english", "gat", "interview"]) {
      const l = mentorsFor(TUTORS, s);
      expect(l.length, s).toBeGreaterThan(0);
      for (const m of l) expect(m.subjects).toContain(s);
    }
  });
  it("every profile is complete in both languages and marked as a sample", () => {
    for (const m of TUTORS) {
      expect(m.sample, m.id).toBe(true);
      expect(m.helps.length).toBe(3);
      for (const pair of [m.hello, m.about, m.now, ...m.helps]) { expect(pair[0].trim()).not.toBe(""); expect(pair[1].trim()).not.toBe(""); expect(pair[0]).not.toBe(pair[1]); }
    }
  });
  it("never shows an email, a phone number or a handle", () => {
    for (const m of TUTORS) expect([...m.hello, ...m.about, m.askMe].join(" ")).not.toMatch(/@|\d{6,}/);
  });
});
