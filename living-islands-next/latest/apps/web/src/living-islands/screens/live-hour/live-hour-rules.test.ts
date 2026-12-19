import { beforeEach, describe, expect, it } from "vitest";

import { NOW, TUTORS } from "../tutoring/tutoring-data";
import { QUESTIONS_MAX, QUESTION_MAX, childInRecording, endTime, hourState, laterHours, nextHour, pastHours, questionProblem, singaporeTime } from "./live-hour-rules";
import { LIVE_HOURS, liveHourStore } from "./live-hour-store";

describe("live hour", () => {
  beforeEach(() => liveHourStore.reset());
  it("opens 10 minutes before and closes after the hour", () => {
    const at = "2026-11-08T16:00";
    expect(hourState(at, "2026-11-08T15:49")).toBe("later");
    expect(hourState(at, "2026-11-08T15:50")).toBe("open");
    expect(hourState(at, "2026-11-08T16:59")).toBe("open");
    expect(hourState(at, "2026-11-08T17:00")).toBe("over");
  });
  it("shows this week's hour, the ones after it and the finished ones", () => {
    expect(nextHour(LIVE_HOURS, NOW)?.id).toBe("lh-1108");
    expect(nextHour(LIVE_HOURS, "2026-11-08T16:30")?.id).toBe("lh-1108");
    expect(laterHours(LIVE_HOURS, NOW).map((h) => h.id)).toEqual(["lh-1115", "lh-1122", "lh-1129"]);
    expect(pastHours(LIVE_HOURS, NOW).map((h) => h.id)).toEqual(["lh-1101", "lh-1025", "lh-1018"]);
    expect(nextHour(LIVE_HOURS, "2027-01-01T00:00")).toBeUndefined();
  });
  it("gives Singapore time and the end, also over midnight", () => {
    expect(singaporeTime("2026-11-08T16:00")).toBe("17:00");
    expect(singaporeTime("2026-11-08T23:30")).toBe("00:30");
    expect(endTime("2026-11-08T16:00")).toBe("17:00");
  });
  it("keeps contact details out of questions, but not maths", () => {
    for (const t of ["my number is 0812 3456 7890", "+62 812-3456-7890", "mail me a@b.com", "follow @dimas.p"]) expect(questionProblem(t, 0), t).toBe("contact");
    for (const t of ["Why is 3 : 4 the same as 6 : 8?", "Is 0.81234 bigger than 0.8?", "What is 12 345 678 x 2?"]) expect(questionProblem(t, 0), t).toBeNull();
    expect(questionProblem("  ", 0)).toBe("empty");
    expect(questionProblem("a".repeat(QUESTION_MAX + 1), 0)).toBe("long");
  });
  it("stops at three questions and lets one be taken back", () => {
    for (let i = 0; i < QUESTIONS_MAX; i++) expect(liveHourStore.send("lh-1108", `Question ${i}`)).toBeNull();
    expect(liveHourStore.send("lh-1108", "One more")).toBe("full");
    liveHourStore.takeBack(liveHourStore.get().questions[0]!.id);
    expect(liveHourStore.send("lh-1108", "One more")).toBeNull();
  });
  it("keeps the child's camera and voice out unless the parent allowed recordings", () => {
    expect(childInRecording(false)).toEqual({ camera: false, voice: false, typing: true });
    expect(childInRecording(true).voice).toBe(true);
  });
  it("uses mentors on our list", () => {
    for (const h of LIVE_HOURS) expect(TUTORS.some((t) => t.id === h.mentorId), h.id).toBe(true);
  });
});
