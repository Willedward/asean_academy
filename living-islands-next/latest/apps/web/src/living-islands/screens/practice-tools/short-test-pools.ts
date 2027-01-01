/* Where a short test and the monthly tryout get their questions: ONLY questions that already exist, read through the
 * same read-only sources the mocks use. Nothing here writes, edits or adds a question.
 *   maths    William's practice bank (openBank(): never checkpoint or recheck questions), no-calculator questions only.
 *            Sec 1 entry: Level 1. Sec 3 entry: Level 1 and Level 2.
 *   english  the cloze questions from the English course, in the pools the English mock may use (never checkpoints,
 *            diagnostics or protected reserve).
 *   gat      the 3 by 3 grid puzzles of one 2024-style GAT mock paper (lib/gatgen, the generator every GAT screen
 *            uses), from a fixed seed.
 * "Ones I got wrong" come from the last mock of each subject (after-mock-store) and from the short tests taken here.
 * Weak topics come from the reasons tapped after a miss (mistake-store) and the marks lost in the last mock.
 * // NEW: in the app a practice session endpoint should pick from the same pools on the server. */
import type { BankQuestion } from "../../content/maths-bank";
import type { EnglishQuestion } from "../../lib/english-course";
import { QUESTION_TYPE_NAME } from "../../lib/english-course";
import { familyOfKind, make, mock, type Kind, type Question as GatQuestion } from "../../lib/gatgen";
import { dayOf, today } from "../../lib/dates";
import type { Track } from "../../student-store";
import { topicsLost, type MockRun } from "../after-mock/after-mock-rules";
import { ENGLISH_ALL, MATHS_BANK } from "../after-mock/after-mock-store";
import { isCloze } from "../english/english-marking";
import { MOCK_POOLS } from "../mocks/english-mock-rules";
import { topicName } from "../mocks/maths-mock-rules";
import type { Tap } from "../review/mistake-rules";
import type { Item, PartKind } from "./short-test-rules";

export type AnyQ = BankQuestion | EnglishQuestion | GatQuestion;

const mathsItem = (q: BankQuestion): Item<BankQuestion> => ({ key: q.key, topic: `${q.level}:${q.topic}`, topicName: `${topicName(q.level, q.topic)} · Level ${q.level}`, difficulty: q.difficulty, cost: Math.max(1, q.marks), q });
const englishItem = (q: EnglishQuestion): Item<EnglishQuestion> => ({ key: q.stable_key, topic: q.question_type, topicName: QUESTION_TYPE_NAME[q.question_type], difficulty: q.difficulty, cost: q.parts.length, q });
export const gatKey = (q: Pick<GatQuestion, "kind" | "seed">) => `${q.kind}-${q.seed}`;
const gatItem = (q: GatQuestion): Item<GatQuestion> => { const f = familyOfKind(q.kind); return { key: gatKey(q), topic: f.id, topicName: f.name, difficulty: q.difficulty, cost: 1, q }; };

export const isGrid = (q: GatQuestion) => !!q.cells && q.cells.length === 3 && q.cells[0]!.length === 3;
export const isShortMaths = (q: BankQuestion, track: Track) => !q.calc && (track === "sec3" || q.level === 1);
export const isOpenCloze = (q: EnglishQuestion) => isCloze(q) && MOCK_POOLS.includes(q.exposure_pool);

/** The GAT paper the grids come from (seeded, so it is the same each time). */
export const GAT_SEED = 2027;
const gatCache = new Map<number, GatQuestion[]>();
export function gatGrids(seed = GAT_SEED): GatQuestion[] {
  if (!gatCache.has(seed)) gatCache.set(seed, mock(seed, "2024").filter(isGrid));
  return gatCache.get(seed)!;
}

export function poolFor(kind: PartKind, track: Track, gatSeed = GAT_SEED): Item<AnyQ>[] {
  /* Sec 3 entry: Level 2 topics come first when nothing is weak */
  if (kind === "maths") return MATHS_BANK.filter((q) => isShortMaths(q, track)).sort((a, b) => (track === "sec3" ? b.level - a.level : 0)).map(mathsItem);
  if (kind === "english") return ENGLISH_ALL.filter(isOpenCloze).map(englishItem);
  return gatGrids(gatSeed).map(gatItem);
}

/** Wrong before: question keys from your last mock in this subject plus your own short tests. */
export function wrongFor(kind: PartKind, track: Track, run: MockRun | undefined, mine: readonly string[], mineGat: readonly GatQuestion[] = []): Item<AnyQ>[] {
  const keys = [...new Set([...mine, ...(run?.items.filter((x) => x.got < x.max).map((x) => x.key) ?? [])])];
  if (kind === "maths") { const by = new Map(MATHS_BANK.map((q) => [q.key, q])); return keys.flatMap((k) => { const q = by.get(k); return q && isShortMaths(q, track) ? [mathsItem(q)] : []; }); }
  if (kind === "english") { const by = new Map(ENGLISH_ALL.map((q) => [q.stable_key, q])); return keys.flatMap((k) => { const q = by.get(k); return q && isOpenCloze(q) ? [englishItem(q)] : []; }); }
  /* a GAT puzzle is rebuilt from its kind and seed (the generator is deterministic); your own ones are kept whole */
  const own = new Map(mineGat.map((q) => [gatKey(q), q]));
  return keys.flatMap((k) => {
    const q = own.get(k) ?? (() => { const m = /^(.+)-(\d+)$/.exec(k); return m ? make(m[1] as Kind, Number(m[2]), { options: 4 }) : null; })();
    return q && isGrid(q) ? [gatItem(q)] : [];
  });
}

/** Misses per topic: taps in the last 4 weeks (matched by topic name) plus marks lost in the last mock. */
export function missesFor(kind: PartKind, pool: Item<AnyQ>[], taps: readonly Tap[], run: MockRun | undefined, day = dayOf(today())): Map<string, number> {
  const byName = new Map(pool.map((it) => [it.topicName, it.topic]));
  const out = new Map<string, number>();
  const bump = (id: string | undefined, n: number) => { if (id) out.set(id, (out.get(id) ?? 0) + n); };
  taps.filter((t) => t.subject === kind && t.day >= day - 28).forEach((t) => bump(byName.get(t.topic), 1));
  if (run) topicsLost(run.items).forEach((t) => bump(pool.some((it) => it.topic === t.id) ? t.id : undefined, t.wrong + t.blank));
  return out;
}
