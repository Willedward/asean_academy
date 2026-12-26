import { describe, expect, it } from "vitest";

import { samplePlayer } from "@/beta-kit/sample-data";

import { ISLANDS } from "../course";
import { buildMap } from "../map-builder";
import { sampleProgress } from "../sample-data";
import { SAMPLE_QUESTS } from "../screens/pages/quests-page";
import { todayPlan } from "../screens/pages/today-card";
import type { HomeState, MapProgress } from "../types";
import { ROUTED, headOf } from "./routes";
import { RINA_STUDENTS } from "../screens/tutoring/tutoring-data";
import { homeworkChoices, homeworkTarget } from "../screens/tutoring/tutoring-rules";

const HOMES: HomeState[] = ["normal", "first", "back", "done"];
const SPOTS: MapProgress[] = [
  sampleProgress,
  { ...sampleProgress, maths: { island: 0, lessonsDone: 0 } },
  { ...sampleProgress, maths: { island: 2, lessonsDone: ISLANDS[2]!.lessons.length } },
  { ...sampleProgress, maths: { island: ISLANDS.length, lessonsDone: 0 }, gat: { practised: [], dailyDone: true } },
];

function mapTargets(): string[] {
  const out: string[] = [];
  for (const p of SPOTS) for (const h of HOMES) {
    const m = buildMap(samplePlayer, p, "maths", h);
    for (const r of Object.values(m.regions)) {
      out.push(r.upNext.primary.target);
      if (r.upNext.secondary) out.push(r.upNext.secondary.target);
      for (const a of r.hud.actions) out.push(a.target);
      for (const lv of r.levels ?? []) for (const a of lv.actions) out.push(a.target);
    }
  }
  return out;
}

describe("every target a screen sends has a route", () => {
  it("quests", () => {
    for (const qs of Object.values(SAMPLE_QUESTS)) for (const q of qs) expect(ROUTED.has(headOf(q.target)), q.target).toBe(true);
  });
  it("the map's journey and Up next cards", () => {
    for (const t of mapTargets()) expect(ROUTED.has(headOf(t)), t).toBe(true);
  });
  it("today's plan", () => {
    for (const p of SPOTS) { const tp = todayPlan(p, 5); for (const s of [tp.main, ...tp.also]) expect(ROUTED.has(headOf(s.target)), s.target).toBe(true); }
  });
  it("the state screens and celebrations", () => {
    for (const t of ["retry", "map", "practise", "new-session", "sign-in", "wear:headphones", "share-parent", "first-visit", "interest", "parent-view:first", "short-check", "short-check:signup", "short-check:result"]) expect(ROUTED.has(headOf(t)), t).toBe(true);
  });
  it("the short public check (phase 21): interest page, short check, sign-up", () => {
    /* interest page -> "short-check"; saved page -> "short-check:signup" or "interest"; Demo -> "short-check:result" */
    for (const t of ["short-check", "short-check:signup", "short-check:result", "interest", "readiness"]) expect(ROUTED.has(headOf(t)), t).toBe(true);
  });
  it("tutoring (phase 21): the parent page, the tutor dashboard, Me > Tutors and every homework item", () => {
    const counts = ISLANDS.map((x) => x.lessons.length);
    const hw = RINA_STUDENTS.flatMap((st) => homeworkChoices(st.spot, counts).map((p) => homeworkTarget(p).target));
    for (const t of ["tutoring", "tutoring:packs", "tutoring:book", "tutoring:rate", "tutor-dashboard", "tutor-dashboard:report", "tutors", "mentors", "mentors:rina", "application", "application:press", "my-application", ...hw]) expect(ROUTED.has(headOf(t)), t).toBe(true);
    });
  it("phase 21: billing pages, the student lock sheet and the simple plan's buttons", () => {
    for (const t of ["billing:home", "billing:plans", "billing:checkout", "billing:cancel", "billing:receipts", "locked:tutor", "lesson:n3:0", "practise:n3:0", "english-lesson:E1:1"]) expect(ROUTED.has(headOf(t)), t).toBe(true);
  });
  it("phase 22: the League, its Demo states and its buttons", () => {
    for (const t of ["league", "league:this-week", "league:promoted", "league:building-up", "league:parent-off", "league:under13", "league:ask-parent", "league:parent"]) expect(ROUTED.has(headOf(t)), t).toBe(true);
  });
  it("phase 22: the Group page, its views and the parent's Group card", () => {
    for (const t of ["group", "group:join", "group:create", "group:how", "group:home", "parent-group"]) expect(ROUTED.has(headOf(t)), t).toBe(true);
  });
});
