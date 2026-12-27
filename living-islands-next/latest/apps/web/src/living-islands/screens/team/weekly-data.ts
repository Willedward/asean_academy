/* Sample weeks for the founders' numbers (made up, from the first invitations in late November 2026). // NEW */
import type { Week } from "./weekly-rules";

export const SAMPLE_WEEKS: Week[] = [
  { start: "2026-11-23", invited: 12, started: 5, active: 5, minutes: { maths: 180, english: 60, gat: 40 }, mocks: 0, paid: 0 },
  { start: "2026-11-30", invited: 18, started: 9, active: 11, minutes: { maths: 420, english: 190, gat: 110 }, mocks: 3, paid: 0 },
  { start: "2026-12-07", invited: 25, started: 11, active: 17, minutes: { maths: 610, english: 300, gat: 160 }, mocks: 7, paid: 2 },
  { start: "2026-12-14", invited: 20, started: 8, active: 19, minutes: { maths: 640, english: 350, gat: 210 }, mocks: 9, paid: 4 },
  { start: "2026-12-21", invited: 9, started: 4, active: 15, minutes: { maths: 450, english: 240, gat: 130 }, mocks: 6, paid: 3 },
];
