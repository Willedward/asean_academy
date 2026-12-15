/* "Needs a hello" for the NextScholar team: who never started, went quiet or is stuck, why, and a WhatsApp text for the
 * parent. Maths, English and GAT count together, so a child who only did English this week is not quiet.
 * A person sends every message by hand. No React here. */
import { addDays, dayOf } from "../tutoring/tutoring-rules";

export type Day = string;
export type Subject = "maths" | "english" | "gat";
export const SUBJECTS: Subject[] = ["maths", "english", "gat"];
export const SUBJECT_NAME: Record<Subject, string> = { maths: "Maths", english: "English", gat: "GAT" };

export interface QuietStudent {
  id: string; name: string;
  /** How we write to the parent: "Ibu Wulan". */
  parent: string;
  /** The language the parent chose in the app. */
  lang: "en" | "id";
  entry: "Sec 1" | "Sec 3";
  joined: Day;
  /** The last thing they finished in each subject. */
  last: Partial<Record<Subject, { on: Day; what: string }>>;
  /** The step they keep failing: its name in both languages and how many tries. */
  stuck?: { subject: Subject; what: [en: string, id: string]; tries: number; on: Day };
}

export const QUIET_DAYS = 7, START_DAYS = 3, STUCK_TRIES = 3;
export const REPLY_DAYS = 4, SNOOZE_DAYS = 7;

export type ReasonKind = "never" | "quiet" | "stuck";
export const KIND_NAME: Record<ReasonKind, string> = { never: "Never started", quiet: "Went quiet", stuck: "Stuck" };
export interface Reason { kind: ReasonKind; days: number; /** Changes when the child does something, so "Solved" only covers this time. */ key: string }

export const daysSince = (d: Day, today: Day) => dayOf(today) - dayOf(d);
/** The newest activity in any subject, a failed try included: trying is not being quiet. */
export function lastActive(s: QuietStudent): Day | null {
  const all = [...SUBJECTS.flatMap((x) => s.last[x]?.on ?? []), ...(s.stuck ? [s.stuck.on] : [])].sort();
  return all[all.length - 1] ?? null;
}

export function reasonFor(s: QuietStudent, today: Day): Reason | null {
  const last = lastActive(s);
  if (!last) { const d = daysSince(s.joined, today); return d >= START_DAYS ? { kind: "never", days: d, key: "never" } : null; }
  const d = daysSince(last, today);
  if (d >= QUIET_DAYS) return { kind: "quiet", days: d, key: `quiet-${last}` };
  if (s.stuck && s.stuck.tries >= STUCK_TRIES) return { kind: "stuck", days: d, key: `stuck-${s.stuck.what[0]}` };
  return null;
}

const n = (x: number, one: string) => `${x} ${one}${x === 1 ? "" : "s"}`;
const tries = (x: number) => `${x} ${x === 1 ? "try" : "tries"}`;
const ago = (d: number) => (d === 0 ? "today" : d === 1 ? "yesterday" : `${d} days ago`);
/** Why they are on the list, in one or two plain sentences. */
export function reasonText(s: QuietStudent, today: Day): string {
  const r = reasonFor(s, today);
  if (!r) return `${s.name} is doing fine.`;
  if (r.kind === "never") return `Signed up ${ago(r.days)} and hasn't opened a lesson yet.`;
  if (r.kind === "quiet") return `Nothing in maths, English or GAT for ${n(r.days, "day")}.${s.stuck && s.stuck.tries >= STUCK_TRIES ? ` Stopped after ${tries(s.stuck.tries)} at ${s.stuck.what[0]}.` : ""}`;
  return `${tries(s.stuck!.tries)} at ${s.stuck!.what[0]} without passing. The last one was ${ago(daysSince(s.stuck!.on, today))}.`;
}

/** The suggested text, for the parent. No blame and no countdown; one small next step and an easy way to answer. */
export function message(s: QuietStudent, today: Day, lang: "en" | "id"): string {
  const r = reasonFor(s, today), kind = r?.kind ?? "quiet", stuck = s.stuck && s.stuck.tries >= STUCK_TRIES ? s.stuck : undefined;
  if (lang === "id") {
    const hi = `Halo ${s.parent}, ini tim NextScholar.`;
    if (kind === "never") return `${hi} Terima kasih sudah mendaftarkan ${s.name}. Kami lihat ${s.name} belum mulai pelajaran pertamanya. Apakah ada kendala saat masuk atau memilih pelajaran? Kalau mau, kami bisa bantu lewat telepon 5 menit.`;
    if (kind === "stuck" || stuck) return `${hi} ${s.name} sudah berusaha beberapa kali di ${stuck!.what[1]}. Bagian itu memang sulit untuk banyak anak. ${stuck!.subject === "maths" ? "Kalau mau, kirim foto coretannya ke sini" : "Kalau mau, tulis di sini bagian mana yang membingungkan"}, nanti kami tunjukkan apa yang perlu dilatih dulu.`;
    return `${hi} Sudah beberapa hari ${s.name} belum belajar di aplikasi. Mungkin sedang sibuk di sekolah, dan itu tidak apa-apa. Kalau sudah siap, satu pelajaran singkat cukup untuk mulai lagi. Apakah ada yang bisa kami bantu?`;
  }
  const hi = `Hello ${s.parent}, this is the NextScholar team.`;
  if (kind === "never") return `${hi} Thank you for signing ${s.name} up. We noticed ${s.name} hasn't started the first lesson yet. Was there a problem signing in or choosing a lesson? We're happy to help in a 5 minute call.`;
  if (kind === "stuck" || stuck) return `${hi} ${s.name} has tried ${stuck!.what[0]} a few times. Many children find that part hard. If you like, ${stuck!.subject === "maths" ? "send us a photo of the working" : "tell us which part is confusing"}, and we'll show what to practise first.`;
  return `${hi} ${s.name} hasn't studied in the app for a few days. School may be busy, and that's fine. When ${s.name} is ready, one short lesson is enough to start again. Is there anything we can help with?`;
}

/* ---------------- what the team did ---------------- */

export type MarkKind = "messaged" | "snoozed" | "solved";
export interface Mark { kind: MarkKind; on: Day; /** The reason it was for. */ key: string }
export const backOn = (m: Mark): Day | null => (m.kind === "messaged" ? addDays(m.on, REPLY_DAYS) : m.kind === "snoozed" ? addDays(m.on, SNOOZE_DAYS) : null);

/** Off the list for now? Solved covers this reason only; the others come back after a few days if nothing changed. */
export function isSetAside(r: Reason, m: Mark | undefined, today: Day): boolean {
  if (!m || m.key !== r.key) return false;
  const back = backOn(m);
  return back === null || today < back;
}

export interface Row { s: QuietStudent; r: Reason; mark?: Mark }
const ORDER: ReasonKind[] = ["stuck", "never", "quiet"];
/** Who needs a hello now, and who was dealt with. Stuck children first (they are still trying), then the longest wait. */
export function split(all: readonly QuietStudent[], marks: Readonly<Record<string, Mark>>, today: Day): { todo: Row[]; aside: Row[]; fine: number } {
  const rows = all.flatMap((s): Row[] => { const r = reasonFor(s, today); return r ? [{ s, r, mark: marks[s.id] }] : []; })
    .sort((a, b) => ORDER.indexOf(a.r.kind) - ORDER.indexOf(b.r.kind) || b.r.days - a.r.days || a.s.name.localeCompare(b.s.name));
  return { todo: rows.filter((x) => !isSetAside(x.r, x.mark, today)), aside: rows.filter((x) => isSetAside(x.r, x.mark, today)), fine: all.length - rows.length };
}
