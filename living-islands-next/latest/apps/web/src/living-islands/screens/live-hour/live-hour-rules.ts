/* The weekly live hour: when it can be joined, what a child may send before it, and whether their camera and voice are
 * in it. No React here. Times are WIB, written "YYYY-MM-DDTHH:MM". */

export interface LiveHour {
  id: string;
  at: string;
  mentorId: string;
  topic: [en: string, id: string];
  plan: string[];
  bring: string[];
  /** A finished hour that can be watched again: its length in minutes. */
  watch?: number;
}

export const LENGTH_MIN = 60;
/** The room opens this many minutes before the start. */
export const OPENS_MIN = 10;
export const QUESTION_MAX = 240;
export const QUESTIONS_MAX = 3;

const ms = (at: string) => Date.parse(`${at}:00Z`);
export const minutesUntil = (at: string, now: string) => Math.round((ms(at) - ms(now)) / 60000);

export type HourState = "later" | "open" | "over";
export function hourState(at: string, now: string): HourState {
  const m = minutesUntil(at, now);
  return m > OPENS_MIN ? "later" : m > -LENGTH_MIN ? "open" : "over";
}

/** The hour to show first: one that is running or about to, else the next one. */
export const nextHour = (list: readonly LiveHour[], now: string): LiveHour | undefined =>
  [...list].sort((a, b) => a.at.localeCompare(b.at)).find((h) => hourState(h.at, now) !== "over");
export const laterHours = (list: readonly LiveHour[], now: string): LiveHour[] => {
  const n = nextHour(list, now);
  return n ? list.filter((h) => h.at > n.at).sort((a, b) => a.at.localeCompare(b.at)) : [];
};
export const pastHours = (list: readonly LiveHour[], now: string): LiveHour[] =>
  list.filter((h) => hourState(h.at, now) === "over").sort((a, b) => b.at.localeCompare(a.at));

/** "16:00" in Jakarta is "17:00" in Singapore. */
export const singaporeTime = (at: string) => `${String((+at.slice(11, 13) + 1) % 24).padStart(2, "0")}:${at.slice(14, 16)}`;
export const endTime = (at: string) => new Date(ms(at) + LENGTH_MIN * 60000).toISOString().slice(11, 16);

export type QuestionProblem = "empty" | "long" | "contact" | "full" | null;
/** Children shouldn't send a phone number, an email or a social media name, even to a mentor. */
export function questionProblem(text: string, sent: number): QuestionProblem {
  const t = text.trim();
  if (sent >= QUESTIONS_MAX) return "full";
  if (!t) return "empty";
  if (t.length > QUESTION_MAX) return "long";
  if (/\S+@\S+\.\S+/.test(t) || /(^|\s)@[a-z0-9._]{3,}/i.test(t) || /(?:\+62|\+65|\b08)[\d\s-]{7,}/.test(t)) return "contact";
  return null;
}

/** The parent's "Recordings of alumni sessions" choice decides it. Off: the child listens and types. */
export const childInRecording = (recordings: boolean) => ({ camera: recordings, voice: recordings, typing: true });
