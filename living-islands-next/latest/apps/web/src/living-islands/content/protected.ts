/* Protected maths questions (T3-02, 4 Nov 2026): every question in a checkpoint form (sample-course.json) or in a
 * unit's recheck reserve pool (review/reserve-questions.json). In the app they stay out of practice papers,
 * "Practise again", Try again new versions and the maths mocks, so a student never meets a checkpoint or recheck
 * question in practice first.
 * // NEW: until William marks reserved questions in the bank (is there a pool or role field in question-v1 that the
 * bank copy dropped?), this list is built from the two files above. Read-only: his content files are not edited. */
import course from "./sample-course.json";
import reserve from "../screens/review/reserve-questions.json";

type Keyed = { key: string };
const forms = (course as unknown as { checkpoints: { forms: Keyed[][] }[] }).checkpoints.flatMap((c) => c.forms.flat());
const pools = Object.values((reserve as unknown as { units: Record<string, Keyed[]> }).units).flat();

/** Keys of questions used in checkpoint forms. */
export const CHECKPOINT_KEYS: ReadonlySet<string> = new Set(forms.map((q) => q.key));
/** Keys of questions in the recheck reserve pools. */
export const RECHECK_KEYS: ReadonlySet<string> = new Set(pools.map((q) => q.key));
/** Both: never served in practice or mocks. */
export const PROTECTED_KEYS: ReadonlySet<string> = new Set([...CHECKPOINT_KEYS, ...RECHECK_KEYS]);

export const isProtected = (key: string) => PROTECTED_KEYS.has(key);
/** Drops protected questions from a list. */
export const unprotected = <Q extends Keyed>(qs: Q[]): Q[] => qs.filter((q) => !PROTECTED_KEYS.has(q.key));
