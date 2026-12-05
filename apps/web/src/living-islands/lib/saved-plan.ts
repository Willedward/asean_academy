/* ------------------------------------------------------------------------------------------------
 * The study plan's days and mix, kept in this browser for this learner (Q6-1: the plan has no API in the beta).
 * The student stores are cleared whenever a learner leaves the map for a lesson, reloads or signs out (audit F-024),
 * so without this the plan was lost every time. Keyed by learner id and checked on reading: a brother or sister on the
 * same computer never gets another learner's plan, and old or damaged data is ignored. Storage can be blocked or full;
 * the page then works as before, without remembering.
 * ---------------------------------------------------------------------------------------------- */
import type { SavedPlan } from "../student-store";

const MIXES = new Set(["balanced", "maths", "english"]);
const VERSION = 1;
export const planStorageKey = (learnerId: string) => `living-islands:study-plan:${learnerId}`;

/** The saved choices, or null when there are none this version can use. */
export function parseSavedPlan(raw: string | null, learnerId: string): SavedPlan | null {
  if (!raw) return null;
  let v: unknown;
  try { v = JSON.parse(raw); } catch { return null; }
  if (typeof v !== "object" || v === null) return null;
  const { version, learner, days, mix } = v as Record<string, unknown>;
  if (version !== VERSION || learner !== learnerId) return null;
  if (!Array.isArray(days) || days.length !== 7 || !days.every((d) => typeof d === "boolean") || days.filter(Boolean).length < 3) return null;
  if (typeof mix !== "string" || !MIXES.has(mix)) return null;
  return { days: days as boolean[], mix, set: true };
}

export function loadPlan(learnerId: string): SavedPlan | null {
  try { return parseSavedPlan(window.localStorage.getItem(planStorageKey(learnerId)), learnerId); } catch { return null; }
}

/** Keeps only the learner's choices; today's steps are worked out again from their progress. */
export function savePlan(learnerId: string, plan: SavedPlan): void {
  if (!plan.set) return;
  try { window.localStorage.setItem(planStorageKey(learnerId), JSON.stringify({ version: VERSION, learner: learnerId, days: plan.days, mix: plan.mix })); } catch { /* not remembered */ }
}

/** Days and mix as one comparable value, or null when there is no complete plan. */
export function planKeyOf(days: readonly boolean[] | null | undefined, mix: string | null | undefined): string | null {
  return days && days.length === 7 && mix ? `${days.map((d) => (d ? 1 : 0)).join("")}:${mix}` : null;
}
