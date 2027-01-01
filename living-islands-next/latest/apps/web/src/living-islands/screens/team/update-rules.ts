/* The parent update sender (NextScholar team, 23 Dec 2026): one short WhatsApp text per family with real numbers from
 * the last 7 days (lessons, minutes by subject), the last mock and one next step. A person copies it into WhatsApp and
 * marks it sent; nothing is sent from the app (automatic emails alone did nothing in Berens et al., 2026).
 * No ranks, no percentiles, no odds of getting in. No React here. */
import type { Day, Subject } from "./quiet-rules";
import { SUBJECTS, daysSince } from "./quiet-rules";

export type Lang = "en" | "id";

export interface UpdateFamily {
  id: string;
  child: string;
  /** How we write to the parent: "Ibu Ratna". */
  parent: string;
  lang: Lang;
  entry: "Sec 1" | "Sec 3";
  /** The last 7 days. */
  week: { lessons: number; minutes: Partial<Record<Subject, number>> };
  /** The newest mock: a full or short paper, its score as marks. */
  lastMock?: { on: Day; name: [en: string, id: string]; got: number; max: number; prev?: number };
  /** The step the app suggests next, when there is one (the weakest lesson, a paper to redo). */
  focus?: [en: string, id: string];
}

const SUBJECT_WORD: Record<Lang, Record<Subject, string>> = {
  en: { maths: "maths", english: "English", gat: "GAT" },
  id: { maths: "Matematika", english: "Bahasa Inggris", gat: "GAT" },
};
const MON: Record<Lang, string[]> = {
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  id: ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"],
};
/** "12 Dec" (or "12 Des"). */
export const shortDate = (iso: Day, l: Lang) => `${Number(iso.slice(8, 10))} ${MON[l][Number(iso.slice(5, 7)) - 1]}`;

export const totalMinutes = (f: UpdateFamily) => SUBJECTS.reduce((a, s) => a + (f.week.minutes[s] ?? 0), 0);

/** "maths 50, English 24" in the subjects' own order, only the ones with minutes. */
export function minutesLine(f: UpdateFamily, l: Lang): string {
  return SUBJECTS.filter((s) => (f.week.minutes[s] ?? 0) > 0).map((s) => `${SUBJECT_WORD[l][s]} ${f.week.minutes[s]}`).join(", ");
}

export type NextKind = "restart" | "first-mock" | "subject" | "focus" | "keep";
export interface NextStep { kind: NextKind; text: string; subject?: Subject }

/** One small next step, in this order: back to one lesson after a quiet week, the first short mock, a subject that got
 *  no time this week, the app's own suggestion, or keep the same rhythm. */
export function nextStep(f: UpdateFamily, l: Lang): NextStep {
  const id = l === "id";
  if (f.week.lessons === 0 || totalMinutes(f) === 0)
    return { kind: "restart", text: id ? `satu pelajaran singkat dulu, 15 menit cukup` : `one short lesson, 15 minutes is enough` };
  if (!f.lastMock)
    return { kind: "first-mock", text: id ? `coba tryout pendek pertama (30 menit) di akhir pekan` : `the first short mock (30 minutes) at the weekend` };
  const skipped = SUBJECTS.find((s) => !(f.week.minutes[s] ?? 0));
  if (skipped)
    return { kind: "subject", subject: skipped, text: id ? `satu pelajaran ${SUBJECT_WORD.id[skipped]}, karena minggu ini belum ada` : `one ${SUBJECT_WORD.en[skipped]} lesson, since there was none this week` };
  if (f.focus) return { kind: "focus", text: f.focus[id ? 1 : 0] };
  return { kind: "keep", text: id ? `lanjutkan ritme yang sama` : `keep the same rhythm` };
}

const lessonsEn = (n: number) => `${n} ${n === 1 ? "lesson" : "lessons"}`;

/** The mock line: "Last mock (Maths short paper, 12 Dec): 31 of 50, up from 26." No ranks or percentiles. */
export function mockLine(f: UpdateFamily, l: Lang): string | null {
  const m = f.lastMock;
  if (!m) return null;
  const when = shortDate(m.on, l), name = m.name[l === "id" ? 1 : 0];
  if (l === "id") {
    const vs = m.prev === undefined ? "" : m.got > m.prev ? `, naik dari ${m.prev}` : m.got < m.prev ? `, sebelumnya ${m.prev}` : `, sama seperti sebelumnya`;
    return `Hasil tryout terakhir (${name}, ${when}): benar ${m.got} dari ${m.max}${vs}.`;
  }
  const vs = m.prev === undefined ? "" : m.got > m.prev ? `, up from ${m.prev}` : m.got < m.prev ? `, ${m.prev} last time` : `, same as last time`;
  return `Last mock (${name}, ${when}): ${m.got} of ${m.max}${vs}.`;
}

/** The whole WhatsApp text. Plain, warm, short; numbers first, one next step, an easy way to answer. */
export function buildUpdate(f: UpdateFamily, l: Lang): string {
  const mins = totalMinutes(f), step = nextStep(f, l), mock = mockLine(f, l);
  if (l === "id") {
    const lines = [`Halo ${f.parent}, ini tim NextScholar. Kami kirim kabar belajar ${f.child} 7 hari terakhir ya.`];
    lines.push(mins === 0
      ? `Minggu ini ${f.child} belum sempat belajar di aplikasi. Tidak apa-apa, minggu sekolah memang kadang padat.`
      : `${f.child} menyelesaikan ${f.week.lessons} pelajaran, total ${mins} menit (${minutesLine(f, "id")}).`);
    if (mock) lines.push(mock);
    lines.push(`Saran kami untuk minggu depan: ${step.text}.`);
    lines.push(`Kalau ada pertanyaan, balas saja pesan ini.`);
    return lines.join("\n\n");
  }
  const lines = [`Hello ${f.parent}, this is the NextScholar team. Here is ${f.child}'s week in the app (the last 7 days).`];
  lines.push(mins === 0
    ? `${f.child} didn't study in the app this week. That's fine, school weeks get busy.`
    : `${f.child} finished ${lessonsEn(f.week.lessons)}, ${mins} minutes in all (${minutesLine(f, "en")}).`);
  if (mock) lines.push(mock);
  lines.push(`Our suggestion for next week: ${step.text}.`);
  lines.push(`If you have any questions, just reply to this message.`);
  return lines.join("\n\n");
}

/* ---------------- the log ---------------- */

export interface SentUpdate { familyId: string; on: Day; lang: Lang; /** The text as it was sent (the team may edit it). */ text: string; by: string }

/** Days since the family last got an update, or null if never. */
export function lastSent(log: readonly SentUpdate[], familyId: string): SentUpdate | null {
  return log.filter((x) => x.familyId === familyId).sort((a, b) => b.on.localeCompare(a.on))[0] ?? null;
}

/** Due again 7 days after the last one. */
export const UPDATE_EVERY = 7;

/** True when the family has never had an update, or the last one was 7 or more days ago. */
export function isDue(log: readonly SentUpdate[], familyId: string, today: Day): boolean {
  const l = lastSent(log, familyId);
  return !l || daysSince(l.on, today) >= UPDATE_EVERY;
}
