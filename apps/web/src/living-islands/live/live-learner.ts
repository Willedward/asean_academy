/* Live mode (2 Dec 2026): the Living Islands app fed by William's learning API instead of the sample student.
 *
 * Only what the API really has today is used:
 *   GET /api/v1/me                      the learner's name and track          -> profile
 *   GET /api/v1/courses/{key}/map       units and lessons with progress_state -> where you are on the maths islands
 *   GET /api/v1/learning-home           checkpoints, retry counts, next action -> island done, Try again counts, Continue
 * Everything else (English map position, GAT, streak, XP, league, parent, billing) has no endpoint yet, so live mode
 * shows a fresh student there instead of the sample numbers. Nothing here invents backend behaviour.
 *
 * The API shapes below are the few fields this file reads, written out by hand so the prototype doesn't need the
 * generated schema. They match `components["schemas"]` in apps/web/src/lib/api/schema.d.ts (CourseMapResponse,
 * CourseUnitMap, CourseLessonMap, LearningHomeResponse, CheckpointProgressResponse, ProfileResponse). */
import { ISLANDS } from "../course";
import type { MapProgress } from "../api-types";
import type { Track, TryAgainCounts } from "../student-store";

export interface ApiLesson { stable_key: string; position: number; title: string; progress_state: string; href: string; unlocked: boolean }
export interface ApiUnit { stable_key: string; position: number; title: string; checkpoint_available: boolean; lessons: ApiLesson[] }
export interface ApiCourseMap { stable_key: string; units: ApiUnit[] }
export interface ApiCheckpoint { unit_key: string; state: string }
export interface ApiHome {
  next_action: { href: string; type: string; title: string };
  checkpoints: ApiCheckpoint[];
  unresolved_retry_count: number;
  scheduled_retry_count?: number;
  next_retry_due_at?: string | null;
}
export interface ApiProfile { display_name?: string | null; email: string; target_track?: string | null }

/** What the app shell needs from the API to draw a real student. */
export interface LiveLearner {
  firstName: string;
  fullName: string;
  track: Track;
  /** Where the student is on the maths islands, in the same numbers the sample uses. */
  maths: MapProgress["maths"];
  tryAgain: TryAgainCounts;
  links: {
    /** "islandKey:lessonIndex" (0-based, as the map's targets use) -> the real lesson page. */
    lesson: Record<string, string>;
    /** islandKey -> the course page that holds that unit's checkpoint. */
    checkpoint: Record<string, string>;
    /** The API's recommended next step (Continue). */
    next: string;
  };
  /** How many of the 19 islands the API's courses cover (0 = the API sent no course we recognise). */
  matched: number;
}

const DONE = new Set(["proficient", "mastered"]);

/** "g3-sec1-n1" -> "n1", "g3-sec2-n2" -> "l2n2" (the island keys in course.ts). Null for anything else. */
export function islandKeyFor(unitKey: string): string | null {
  const m = /^g3-sec([12])-([a-z0-9]+)$/.exec(unitKey);
  if (!m || !m[2]) return null;
  return m[1] === "1" ? m[2] : `l2${m[2]}`;
}

/** The course page a unit lives on: "g3-sec1-n1" -> "/courses/g3-sec1-math". */
function coursePageFor(map: ApiCourseMap): string {
  return `/courses/${map.stable_key}`;
}

function firstNameOf(p: ApiProfile): { first: string; full: string } {
  const full = (p.display_name ?? "").trim() || p.email.split("@")[0] || "Student";
  return { first: full.split(/\s+/)[0] ?? full, full };
}

function trackOf(t: string | null | undefined): Track {
  return t && /sec\s*-?3|sec3/i.test(t) ? "sec3" : "sec1";
}

/** Days from today until an ISO time (0 = today or earlier). */
function daysUntil(iso: string, now: Date): number {
  const due = new Date(iso);
  if (Number.isNaN(due.getTime())) return 0;
  const a = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const b = Date.UTC(due.getUTCFullYear(), due.getUTCMonth(), due.getUTCDate());
  return Math.max(0, Math.round((b - a) / 86_400_000));
}

/** Try again counts from the home summary. The API gives the number of questions waiting (unresolved), how many have a
 *  due date (scheduled) and the earliest due date; it does not split "due today" from "later", so all waiting
 *  questions count as due once the earliest due date has come. */
export function tryAgainFromHome(home: ApiHome, now: Date): TryAgainCounts {
  const waiting = Math.max(0, home.unresolved_retry_count);
  const scheduled = Math.max(waiting, home.scheduled_retry_count ?? 0);
  if (!waiting && !scheduled) return { due: 0, scheduled: 0, next: null };
  const days = home.next_retry_due_at ? daysUntil(home.next_retry_due_at, now) : 0;
  if (days === 0) return { due: waiting, scheduled, next: waiting ? "today" : null };
  return { due: 0, scheduled, next: days === 1 ? "tomorrow" : `in ${days} days` };
}

/** Turn the API's answers into the numbers the map is drawn from. Pure: same input, same output. */
export function liveFromApi(input: { profile: ApiProfile; courses: ApiCourseMap[]; home: ApiHome; now: Date }): LiveLearner {
  const { profile, courses, home, now } = input;
  const units = new Map<string, { unit: ApiUnit; course: ApiCourseMap }>();
  for (const course of courses) for (const unit of course.units) {
    const key = islandKeyFor(unit.stable_key);
    if (key) units.set(key, { unit, course });
  }
  const passed = new Set(home.checkpoints.filter((c) => c.state === "passed").map((c) => c.unit_key));

  const lesson: Record<string, string> = {};
  const checkpoint: Record<string, string> = {};
  for (const [key, { unit, course }] of units) {
    [...unit.lessons].sort((a, b) => a.position - b.position).forEach((l, i) => { lesson[`${key}:${i}`] = l.href; });
    checkpoint[key] = coursePageFor(course);
  }

  /* the island you are on: the first one (in sailing order) that is not finished. Finished = every lesson proficient
     or mastered and its checkpoint passed. An island the API doesn't have counts as not finished. */
  let island = ISLANDS.findIndex((isl) => {
    const u = units.get(isl.key);
    if (!u) return true;
    const allDone = u.unit.lessons.length > 0 && u.unit.lessons.every((l) => DONE.has(l.progress_state));
    return !(allDone && passed.has(u.unit.stable_key));
  });
  if (island < 0) island = ISLANDS.length; // every island done: Singapore reached
  const isl = ISLANDS[island];
  const here = isl && units.get(isl.key);
  const lessonsDone = isl && here ? Math.min(isl.lessons.length, here.unit.lessons.filter((l) => DONE.has(l.progress_state)).length) : 0;

  const name = firstNameOf(profile);
  return {
    firstName: name.first,
    fullName: name.full,
    track: trackOf(profile.target_track),
    maths: { island, lessonsDone },
    tryAgain: tryAgainFromHome(home, now),
    links: { lesson, checkpoint, next: home.next_action.href },
    matched: units.size,
  };
}

/** Where a map button should go in live mode, or null when the app keeps it (sample screens for what the API lacks).
 *  Maths lessons, practice and Try again open William's real lesson pages; checkpoints open the course page. */
export function liveHref(live: LiveLearner, target: string): string | null {
  const [what, island, idx] = target.split(":");
  if (!island) return null;
  if (what === "lesson" || what === "notes" || what === "practise" || what === "retry") {
    return live.links.lesson[`${island}:${idx ?? 0}`] ?? live.links.lesson[`${island}:0`] ?? null;
  }
  if (what === "checkpoint") return live.links.checkpoint[island] ?? null;
  return null;
}
