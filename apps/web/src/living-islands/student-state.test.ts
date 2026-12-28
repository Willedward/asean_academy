/// <reference types="node" />
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { essayStore } from "./screens/english/essay-store";
import { leagueStore } from "./screens/league/league-store";
import { familyStore } from "./screens/signup/signup-store";
import { SAMPLE_PROFILE, studentStore } from "./student-store";
import { today, resetToday, setToday } from "./lib/dates";
import { parseServerDay, startStudentState } from "./lib/student-session";
import { resetStudentStores, setServerModeForTests, studentStoreNames } from "./lib/student-state";
import { chestStore } from "./lib/words";
/* Stores register when their module first loads; load every one so the list below is complete. A store that has
   not loaded yet is still at its start, so it needs no reset. */
import "./billing/plan-store";
import "./screens/group/group-store";
import "./screens/misc/celebrate-store";
import "./screens/parent/parent-store";
import "./screens/start/short-check-store";
import "./screens/tutoring/tutoring-data";

/* Audit F-024 (2 Dec 2026): per-student state never lives on the server and is cleared between students.
 * See lib/student-state.ts for the three rules. */

const here = resolve(__dirname);
const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  if (statSync(p).isDirectory()) return n === "node_modules" || n === "preview" ? [] : walk(p);
  return [p];
});
const src = walk(here).filter((p) => /\.(ts|tsx)$/.test(p) && !/\.test\.ts$/.test(p));
/** Device settings, not about the student (sound on or off, phone buzz on or off): exempt from the reset, still browser only. */
const DEVICE_STORES = new Set(["soundsStore", "hapticsStore"]);

afterEach(() => {
  setServerModeForTests(null);
  resetStudentStores();
  resetToday();
});

describe("every store follows the F-024 rules", () => {
  const stores = src.flatMap((p) => [...readFileSync(p, "utf8").matchAll(/export const (\w+Store) = \{/g)].map((m) => ({ p, name: m[1]! })));

  it("finds the stores", () => {
    expect(stores.length).toBeGreaterThanOrEqual(11);
  });
  it("each student store guards its writes and registers a reset", () => {
    for (const { p, name } of stores) {
      if (DEVICE_STORES.has(name)) continue;
      const s = readFileSync(p, "utf8");
      const file = relative(here, p);
      expect(s.includes("guardWrite("), `${file} (${name}) must call guardWrite in its writes`).toBe(true);
      expect(s.includes("registerStudentStore("), `${file} (${name}) must register a reset`).toBe(true);
    }
  });
  it("registers every student store with the reset", () => {
    expect(studentStoreNames().sort()).toEqual(
      ["celebrate", "essay", "family", "group", "league", "parent-links", "plan", "short-check", "student", "tutoring", "word-chest"].sort(),
    );
  });
});

describe("on the server", () => {
  it("store writes throw, so no family's data can be put in a shared module copy", () => {
    setServerModeForTests(true);
    expect(() => studentStore.toast("hello")).toThrow(/F-024/);
    expect(() => studentStore.setTestMonth("March 2027")).toThrow(/F-024/);
    expect(() => essayStore.reset()).toThrow(/F-024/);
    expect(() => chestStore.set([])).toThrow(/F-024/);
    expect(() => setToday(new Date(2026, 11, 2))).toThrow(/F-024/);
    expect(() => resetStudentStores()).toThrow(/F-024/);
  });
  it("reads still work and show each store's starting value", () => {
    setServerModeForTests(true);
    expect(studentStore.get().profile).toEqual(SAMPLE_PROFILE);
    expect(essayStore.get()).toEqual([]);
  });
});

describe("between students", () => {
  it("resetStudentStores clears what the last student changed", () => {
    const leagueStart = leagueStore.get();
    studentStore.setTestMonth("March 2027");
    studentStore.toast("Sent to your parent");
    leagueStore.setName("Someone", "turtle");
    chestStore.set([]);
    familyStore.ensureSample();
    expect(studentStore.get().profile.testMonth).toBe("March 2027");

    resetStudentStores();

    expect(studentStore.get()).toEqual({ profile: SAMPLE_PROFILE, plan: null, toast: null });
    expect(leagueStore.get()).toEqual(leagueStart);
    expect(chestStore.get().length).toBeGreaterThan(0);
    expect(familyStore.get().parent).toBeNull();
  });
});

describe("the server's day", () => {
  it("parses YYYY-MM-DD as that calendar date in any time zone", () => {
    const d = parseServerDay("2026-12-02");
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2026, 11, 2, 0]);
    expect(parseServerDay("2026-12-02T16:30:00+08:00").getDate()).toBe(2);
    expect(() => parseServerDay("2 Dec")).toThrow();
  });
  it("startStudentState clears the stores and sets today from the server", () => {
    studentStore.setTestMonth("March 2027");
    startStudentState("2026-12-02");
    expect(studentStore.get().profile.testMonth).toBe(SAMPLE_PROFILE.testMonth);
    const t = today();
    expect([t.getFullYear(), t.getMonth(), t.getDate()]).toEqual([2026, 11, 2]);
  });
});
