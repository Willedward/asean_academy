/* "Why did I get it wrong?": one tap after a miss, and what the taps add up to. Pure.
 * The student's own answer is the only source: nothing here guesses a reason for them. // NEW (an API field on an attempt) */
export type Reason = "unknown" | "careless" | "time" | "guess";
export const REASONS: Reason[] = ["unknown", "careless", "time", "guess"];

/** tap: the button. most: the page title when it comes up most. advice: one plain thing to do. go: where the button leads. */
export const REASON: Record<Reason, { tap: string; name: string; most: string; advice: string; go: [label: string, target: string] }> = {
  unknown: { tap: "Didn't know it", name: "Didn't know it", most: "Most often, you don't know it yet", advice: "Read the lesson again before you do more questions. Then try the question without looking.", go: ["Go to Practise", "practise"] },
  careless: { tap: "Careless slip", name: "Careless slips", most: "Most often, it's a careless slip", advice: "Before you move on, read the question once more and check your answer is what it asks for. Look at the sign and the unit.", go: ["Start a mixed review", "mixed-review"] },
  time: { tap: "Ran out of time", name: "Ran out of time", most: "Most often, you run out of time", advice: "Stuck for 3 minutes? Put a mark beside it and go on. Come back at the end.", go: ["Speed puzzles (GAT)", "gat-drill:speed"] },
  guess: { tap: "Guessed", name: "Guesses", most: "Most often, you guess", advice: "Cross out the answers you know are wrong, then choose. Afterwards read the working, because you may not know this one yet.", go: ["Go to Review", "try-again"] },
};

export type MissSubject = "maths" | "english" | "gat";
export interface Miss { key: string; title: string; subject: MissSubject; topic: string; /** "Maths mock", "Review" */ where: string }
export interface Tap extends Miss { reason: Reason; /** day number (lib/dates dayOf) */ day: number }

/** Where and which question: tapping again on the same one changes the answer instead of adding another. */
export const tapId = (m: Pick<Miss, "key" | "where">) => `${m.where}|${m.key}`;

/** Set a reason, or take it back when the same one is tapped again. */
export function tapReason(list: Tap[], m: Miss, reason: Reason, day: number): Tap[] {
  const old = list.find((x) => tapId(x) === tapId(m)), rest = list.filter((x) => x !== old);
  return old?.reason === reason ? rest : [...rest, { ...m, reason, day }];
}

export type Counts = Record<Reason, number>;
export function countReasons(list: Pick<Tap, "reason">[]): Counts {
  const c: Counts = { unknown: 0, careless: 0, time: 0, guess: 0 };
  list.forEach((x) => { c[x.reason]++; });
  return c;
}
export const total = (c: Counts) => REASONS.reduce((a, r) => a + c[r], 0);

/** Fewer taps than this say nothing yet. */
export const ENOUGH = 5;

/** The reason with the most taps, or null when there are too few or the top two are level. */
export function mainReason(c: Counts): Reason | null {
  if (total(c) < ENOUGH) return null;
  const s = [...REASONS].sort((a, b) => c[b] - c[a]);
  return c[s[0]!] > c[s[1]!] ? s[0]! : null;
}

export interface WeekCounts { /** first day of the 7 */ from: number; label: string; counts: Counts }
/** The last `n` weeks of 7 days ending today, oldest first. */
export function weekCounts(list: Tap[], today: number, n = 4): WeekCounts[] {
  return Array.from({ length: n }, (_, j) => {
    const ago = n - 1 - j, to = today - ago * 7, from = to - 6;
    return { from, label: ago === 0 ? "This week" : ago === 1 ? "Last week" : `${ago} weeks ago`, counts: countReasons(list.filter((x) => x.day >= from && x.day <= to)) };
  });
}

/** What changed: the last 2 weeks against the 2 before, as shares, so a busy week doesn't look like a bad one.
 *  Null when either half has too few taps or nothing moved by 10 points or more. */
export function changeLine(weeks: WeekCounts[]): string | null {
  const half = Math.floor(weeks.length / 2), sum = (w: WeekCounts[], r: Reason) => w.reduce((a, x) => a + x.counts[r], 0);
  const a = weeks.slice(0, half), b = weeks.slice(half), ta = a.reduce((s, x) => s + total(x.counts), 0), tb = b.reduce((s, x) => s + total(x.counts), 0);
  if (ta < ENOUGH || tb < ENOUGH) return null;
  const d = REASONS.map((r) => ({ r, d: sum(b, r) / tb - sum(a, r) / ta })).sort((x, y) => Math.abs(y.d) - Math.abs(x.d))[0]!;
  if (Math.abs(d.d) < 0.1) return null;
  const of10 = (x: number) => Math.round(x * 10);
  const was = of10(sum(a, d.r) / ta), now = of10(sum(b, d.r) / tb), say = (x: number) => (x ? `${x} in 10 of your misses` : "none of your misses");
  return was === now ? null : `${REASON[d.r].name}: ${say(now)} in the last 2 weeks, and ${say(was)} in the 2 weeks before.`;
}
