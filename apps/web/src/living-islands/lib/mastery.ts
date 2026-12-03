/* ------------------------------------------------------------------------------------------------
 * Five-level mastery per lesson skill (approved by Alvaro on 3 Nov 2026), as pure functions.
 * // NEW: the backend has lesson states (not_started ... proficient, mastered) but not these five levels yet.
 *
 *   New       nothing tried yet
 *   Tried     attempted (a practice paper or a checkpoint question on this lesson)
 *   Familiar  60% or more on a practice paper
 *   Solid     80% or more on a practice paper, or the island checkpoint passed
 *   Mastered  checkpoint passed strongly (8 of 9 or better overall, or 80%+ on this lesson's checkpoint questions),
 *             then 2 later spaced (Try again or recheck) answers on this lesson right first try
 *
 * U-04 (5 Nov 2026): every subject shows progress as Started / Learned / Mastered. The five levels stay as the
 * meter's steps (and in tests), but the word a student sees is levelWord: Tried and Familiar show as Started,
 * Solid as Learned, Mastered as Mastered, and New as "Not started". Stars are gone (A12, T3-03).
 *
 * Levels only go up from papers and checkpoints (a weaker paper never pulls a level down).
 * Slip back: a wrong spaced answer drops one level (never below Tried) and resets the spaced count, with a short
 * "why it went down" line. A later spaced answer right first try climbs back one level, up to where it was
 * (our addition, so a slip can be won back; check with Alvaro).
 * Audit F-066 (2 Dec 2026): moved here from screens/review/mastery.ts (which re-exports it), so the mastery meter in
 * components/ does not import from a screen.
 * ---------------------------------------------------------------------------------------------- */
import type { MathsSpot } from "../api-types";

export const LEVELS = ["New", "Tried", "Familiar", "Solid", "Mastered"] as const;
export type Level = (typeof LEVELS)[number];
/** 0 = New ... 4 = Mastered. */
export type LevelN = 0 | 1 | 2 | 3 | 4;

/** The word a student sees for each level (U-04): the same three words in Maths, English and GAT. */
export const LEVEL_WORDS = ["Not started", "Started", "Started", "Learned", "Mastered"] as const;
export type LevelWord = (typeof LEVEL_WORDS)[number];
export const levelWord = (level: number): LevelWord => LEVEL_WORDS[Math.max(0, Math.min(4, level))]!;

export const FAMILIAR_AT = 0.6;
export const SOLID_AT = 0.8;
/** A strong checkpoint: 8 of 9 overall, or this lesson's checkpoint questions 80%+. */
export const STRONG_CP = 8 / 9;
export const STRONG_LESSON = 0.8;
/** Spaced answers right first try (after a strong checkpoint) needed for Mastered. */
export const SPACED_FOR_MASTERY = 2;

export type MasteryEvent =
  | { kind: "attempt" }
  | { kind: "paper"; pct: number }
  | { kind: "checkpoint"; passed: boolean; got: number; max: number; lessonPct?: number }
  | { kind: "spaced"; clean: boolean };

export interface Mastery {
  level: LevelN;
  /** Highest level reached so far (a slip can be won back up to here). */
  peak: LevelN;
  /** The checkpoint was passed strongly. */
  strongCp: boolean;
  /** Spaced answers right first try since the strong checkpoint (or the last slip). */
  spaced: number;
  /** Set when the last change was a slip: the level it came down from. */
  slipFrom?: LevelN;
  /** Best practice paper score so far (0 to 1). Kept as data; the stars it fed are no longer shown (U-04). */
  best?: number;
}

export const NEW_MASTERY: Mastery = { level: 0, peak: 0, strongCp: false, spaced: 0 };

const up = (m: Mastery, to: number): Mastery => {
  const level = Math.max(m.level, to) as LevelN;
  return { ...m, level, peak: Math.max(m.peak, level) as LevelN, slipFrom: level > m.level ? undefined : m.slipFrom };
};

/** One event. */
export function stepMastery(m: Mastery, e: MasteryEvent): Mastery {
  switch (e.kind) {
    case "attempt": return up(m, 1);
    case "paper": return { ...up(m, e.pct >= SOLID_AT ? 3 : e.pct >= FAMILIAR_AT ? 2 : 1), best: Math.max(m.best ?? 0, e.pct) };
    case "checkpoint": {
      if (!e.passed) return up(m, 1);
      const strong = (e.max > 0 && e.got / e.max >= STRONG_CP) || (e.lessonPct ?? 0) >= STRONG_LESSON;
      return { ...up(m, 3), strongCp: m.strongCp || strong };
    }
    case "spaced": {
      if (!e.clean) {
        if (m.level <= 1) return { ...m, level: 1, peak: Math.max(m.peak, 1) as LevelN, spaced: 0 };
        return { ...m, level: (m.level - 1) as LevelN, spaced: 0, slipFrom: m.level };
      }
      let next: Mastery = m;
      if (m.level < m.peak && m.level >= 1) next = { ...m, level: (m.level + 1) as LevelN, slipFrom: undefined };
      const spaced = next.strongCp ? next.spaced + 1 : next.spaced;
      next = { ...next, spaced };
      if (next.strongCp && spaced >= SPACED_FOR_MASTERY) next = up(next, 4);
      return next;
    }
  }
}

/** All events in order. */
export const masteryFrom = (events: MasteryEvent[]): Mastery => events.reduce(stepMastery, NEW_MASTERY);

/** What's left to reach the next level, for the meter's tooltip and the lesson pop-up. */
export function nextHint(m: Mastery): string {
  switch (m.level) {
    case 0: return "Start the lesson to begin.";
    case 1: return "Score 60% on a practice paper to fill the next step.";
    case 2: return "Score 80% on a paper, or pass the checkpoint, to reach Learned.";
    case 3: return m.strongCp
      ? `Get ${SPACED_FOR_MASTERY - m.spaced} more review question${SPACED_FOR_MASTERY - m.spaced === 1 ? "" : "s"} on it right first try to master it.`
      : "Do really well on the checkpoint, then get 2 later questions right first try.";
    default: return "Mastered. It still comes back now and then to stay sharp.";
  }
}

/** The next step for a real learner, from the server's own rules: learn the lesson, then pass the checkpoint. */
export function liveHint(m: Mastery): string {
  if (m.level >= 4) return "Mastered. Questions on it still come back in Try again when you need them.";
  if (m.level >= 3) return "Learned. Pass the island checkpoint to master it.";
  return m.level === 0 ? "Start the lesson to begin." : "Keep practising until it says Learned.";
}

/** The "why it went down" line, or null when it didn't. */
export function slipLine(m: Mastery): string | null {
  if (m.slipFrom === undefined) return null;
  return `Down one step from ${levelWord(m.slipFrom)}: a question on this came back and needs another go. Get the next one right first try to climb back.`;
}

/* ---------------- sample levels for the preview ---------------- */

/** Sample histories for finished lessons, picked by lesson number so the demo shows every level and a slip. */
// NEW: sample until the API has it (attempt history per lesson)
const DONE_ISLAND: MasteryEvent[][] = [
  [{ kind: "paper", pct: 0.9 }, { kind: "checkpoint", passed: true, got: 8, max: 8, lessonPct: 1 }, { kind: "spaced", clean: true }, { kind: "spaced", clean: true }],
  [{ kind: "paper", pct: 0.8 }, { kind: "checkpoint", passed: true, got: 7, max: 8, lessonPct: 0.5 }],
  [{ kind: "paper", pct: 0.85 }, { kind: "checkpoint", passed: true, got: 7, max: 8, lessonPct: 1 }, { kind: "spaced", clean: true }, { kind: "spaced", clean: false }],
  [{ kind: "paper", pct: 0.7 }, { kind: "checkpoint", passed: true, got: 6, max: 8, lessonPct: 0.67 }],
  [{ kind: "paper", pct: 0.95 }, { kind: "checkpoint", passed: true, got: 8, max: 8, lessonPct: 1 }, { kind: "spaced", clean: true }, { kind: "spaced", clean: true }, { kind: "spaced", clean: false }],
];
const CURRENT_ISLAND: MasteryEvent[][] = [
  [{ kind: "paper", pct: 0.67 }],
  [{ kind: "paper", pct: 0.89 }],
  [{ kind: "paper", pct: 0.78 }, { kind: "spaced", clean: false }],
];

/** Sample history of island i, lesson k for a student at `spot`. */
export function sampleEvents(spot: MathsSpot, i: number, k: number): MasteryEvent[] {
  if (i < spot.island) return DONE_ISLAND[(i * 2 + k) % DONE_ISLAND.length]!;
  if (i === spot.island && k < spot.lessonsDone) return CURRENT_ISLAND[k % CURRENT_ISLAND.length]!;
  return [];
}

export const sampleMastery = (spot: MathsSpot, i: number, k: number): Mastery => masteryFrom(sampleEvents(spot, i, k));

/* ---------------- what the student did in this session (T2-04) ---------------- */

/** Mastery events recorded in this session, per lesson ("island:lesson", see mKey). The shell keeps it and passes it
 *  to masteryAt, so the meter and Me > Progress follow the latest paper and checkpoint. In the app the
 *  attempt history comes from the API instead. */
export type MasteryLog = Record<string, MasteryEvent[]>;
export const mKey = (i: number, k: number) => `${i}:${k}`;
const add = (log: MasteryLog, i: number, k: number, ...e: MasteryEvent[]): MasteryLog => ({ ...log, [mKey(i, k)]: [...(log[mKey(i, k)] ?? []), ...e] });

/** A finished practice paper on island i, lesson k (got / max marks). */
export const logPaper = (log: MasteryLog, i: number, k: number, got: number, max: number): MasteryLog =>
  max > 0 ? add(log, i, k, { kind: "paper", pct: got / max }) : log;

/** A finished checkpoint on island i: one checkpoint event per lesson, with that lesson's own share right.
 *  `perLesson[k]` = { got, max } questions on lesson k (from CheckpointResult.perLesson). */
export function logCheckpoint(log: MasteryLog, i: number, lessons: number, r: { pass: boolean; got: number; total: number; perLesson: { got: number; max: number }[] }): MasteryLog {
  let next = log;
  for (let k = 0; k < lessons; k++) {
    const pl = r.perLesson[k];
    next = add(next, i, k, { kind: "checkpoint", passed: r.pass, got: r.got, max: r.total, lessonPct: pl && pl.max ? pl.got / pl.max : undefined });
  }
  return next;
}

/** A spaced answer (Try again or recheck) on island i, lesson k: right first try or not. */
export const logSpaced = (log: MasteryLog, i: number, k: number, clean: boolean): MasteryLog => add(log, i, k, { kind: "spaced", clean });

/**
 * The lesson's mastery with this session's results. A lesson with a real paper this session drops its sample
 * history (the sample stands for work done before the session, which this student hasn't done in the preview);
 * otherwise the session's events (a checkpoint, spaced answers) come on top of the sample history.
 */
export function masteryAt(spot: MathsSpot, i: number, k: number, log?: MasteryLog): Mastery {
  const own = log?.[mKey(i, k)] ?? [];
  const base = own.some((e) => e.kind === "paper") ? [{ kind: "attempt" } as MasteryEvent] : sampleEvents(spot, i, k);
  return masteryFrom([...base, ...own]);
}

/** Stars for a finished lesson (0 to 3), from its best practice paper: 90%+ three, 70%+ two, otherwise one.
 *  With no paper on record, from the level (Mastered 3, Solid 2, else 1).
 *  U-04 (A12, T3-03): stars are no longer shown anywhere; this stays only as data for the tests. */
export function starsFor(m: Mastery): number {
  if (m.best !== undefined) return m.best >= 0.9 ? 3 : m.best >= 0.7 ? 2 : 1;
  return m.level >= 4 ? 3 : m.level >= 3 ? 2 : m.level >= 1 ? 1 : 0;
}

/** Weight for mixed practice: weaker and slipped lessons come up more. */
export const mixWeight = (m: Mastery) => 5 - m.level + (m.slipFrom !== undefined ? 2 : 0);

/** Where the student is, from the map's islands (the current one, or 19 when every island is done). */
export function spotOfIslands(islands: { state: string; lessonsDone?: number }[]): MathsSpot {
  const i = islands.findIndex((x) => x.state === "current");
  return i < 0 ? { island: islands.length, lessonsDone: 0 } : { island: i, lessonsDone: islands[i]!.lessonsDone ?? 0 };
}

/** The short "why it went down" for lists, or null. */
export const slipShort = (m: Mastery): string | null => (m.slipFrom === undefined ? null : `Down one step: needs another go`);

/**
 * The meter for a lesson from its server state (port slice 6, P3 mapping): not_started 0 ("Not started");
 * in_progress and practice_completed 1 ("Started"); proficient 3 ("Learned"); mastered 4 ("Mastered").
 * Slips, spaced counts and stars have no server source yet, so they stay unset.
 */
export function masteryFromState(state: "not_started" | "in_progress" | "practice_completed" | "proficient" | "mastered"): Mastery {
  const level: LevelN = state === "mastered" ? 4 : state === "proficient" ? 3 : state === "not_started" ? 0 : 1;
  return { level, peak: level, strongCp: state === "mastered", spaced: 0 };
}
