/* ------------------------------------------------------------------------------------------------
 * Messages and reminders (missing screens 22 Dec 2026, row 8).
 *   inbox      a small list in Me: feedback ready, payment approved, plan ending, a question report answered,
 *              tryout results. Sample items until the API sends real ones (// NEW: a messages endpoint; William's
 *              app only has payment approved or rejected emails today, and they are off).
 *   reminders  on the days of the study plan (or days the student picks), at one time they pick.
 *   quiet      quiet hours set by the parent. No reminder is sent inside them. The child can see them but not change them.
 * Times are "HH:MM", 24-hour, in the family's own time zone.
 * ---------------------------------------------------------------------------------------------- */

export type MessageKind = "feedback" | "payment" | "plan-ending" | "report" | "tryout" | "reminder";
export interface Message {
  id: string;
  kind: MessageKind;
  title: string;
  body: string;
  /** days before today */
  ago: number;
  /** where the button goes, and its words */
  go?: [label: string, target: string];
}

// NEW: sample until the API sends real messages
export const SAMPLE_MESSAGES: Message[] = [
  { id: "m-feedback", kind: "feedback", title: "Your essay feedback is ready", body: "Feedback on \"A day I will remember\" is ready. It points to two lines to rewrite.", ago: 0, go: ["Read the feedback", "english-essay"] },
  { id: "m-tryout", kind: "tryout", title: "Sign up for the January tryout", body: "Sunday 3 January. 30 minutes, the same short paper for everyone.", ago: 1, go: ["See the tryout", "tryout"] },
  { id: "m-payment", kind: "payment", title: "Payment approved", body: "Your parent's payment for the Full plan was approved. Everything is open now.", ago: 2, go: ["See your plan", "billing"] },
  { id: "m-report", kind: "report", title: "We checked a question you reported", body: "You were right: question 4 in Percentage had a typo. It is fixed.", ago: 5, go: ["See your reports", "question-reports"] },
  { id: "m-plan-ending", kind: "plan-ending", title: "Your plan ends in 7 days", body: "Your parent can renew it from their page. Nothing is charged by itself.", ago: 6 },
];

export const KIND_NAME: Record<MessageKind, string> = { feedback: "Feedback", payment: "Payment", "plan-ending": "Plan", report: "Report", tryout: "Tryout", reminder: "Reminder" };

export const unreadCount = (ms: readonly Message[], read: readonly string[]) => ms.filter((m) => !read.includes(m.id)).length;
export const whenLine = (ago: number) => (ago <= 0 ? "Today" : ago === 1 ? "Yesterday" : `${ago} days ago`);

/* ---------- times ---------- */

export const toMin = (t: string) => { const [h, m] = t.split(":").map(Number); return (h ?? 0) * 60 + (m ?? 0); };
export const fromMin = (n: number) => { const x = ((n % 1440) + 1440) % 1440; return `${String(Math.floor(x / 60)).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`; };

/** "19:00" -> "7 pm", "06:30" -> "6:30 am" */
export function timeLabel(t: string): string {
  const n = toMin(t), h = Math.floor(n / 60), m = n % 60, h12 = h % 12 || 12;
  return `${h12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "am" : "pm"}`;
}

export interface Quiet { from: string; to: string; /** who set them: the parent's first name */ setBy: string }
// NEW: sample until the parent's settings API has it
export const SAMPLE_QUIET: Quiet = { from: "21:00", to: "06:00", setBy: "Rahma" };

/** Inside quiet hours? The window can cross midnight (21:00 to 06:00). The end minute itself is not quiet. */
export function inQuiet(t: string, q: Pick<Quiet, "from" | "to">): boolean {
  const x = toMin(t), a = toMin(q.from), b = toMin(q.to);
  if (a === b) return false;
  return a < b ? x >= a && x < b : x >= a || x < b;
}

/** Reminder times to choose from: every half hour from 3 pm to 9:30 pm, without the ones in quiet hours. */
export function reminderTimes(q: Pick<Quiet, "from" | "to">): string[] {
  const out: string[] = [];
  for (let n = 15 * 60; n <= 21 * 60 + 30; n += 30) { const t = fromMin(n); if (!inQuiet(t, q)) out.push(t); }
  return out;
}

export const DEFAULT_REMINDER_TIME = "19:00";

/** The time a reminder really goes: the time picked, or the last free half hour before quiet hours start. */
export function sendTime(t: string, q: Pick<Quiet, "from" | "to">): string {
  if (!inQuiet(t, q)) return t;
  return fromMin(toMin(q.from) - 30);
}

export interface Reminders { on: boolean; time: string; /** null: the study plan's days */ days: boolean[] | null }
export const DAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
export const DAY_FULL = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;

/** Monday 0 ... Sunday 6 */
export const weekday = (d: Date) => (d.getDay() + 6) % 7;

/** The next reminder from `now` (date and time), or null when off or no day is ticked. */
export function nextReminder(now: Date, r: Reminders, planDays: boolean[], q: Pick<Quiet, "from" | "to">): Date | null {
  const days = r.days ?? planDays;
  if (!r.on || !days.some(Boolean)) return null;
  const at = toMin(sendTime(r.time, q));
  for (let k = 0; k < 8; k++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + k, Math.floor(at / 60), at % 60);
    if (days[weekday(d)] && d.getTime() > now.getTime()) return d;
  }
  return null;
}

/** "Mon, Tue, Thu and Sat" */
export function daysLine(days: boolean[]): string {
  const n = DAY_SHORT.filter((_, i) => days[i]);
  if (!n.length) return "No days";
  if (n.length === 7) return "Every day";
  if (n.join() === "Mon,Tue,Wed,Thu,Fri") return "Weekdays";
  return n.length === 1 ? n[0]! : `${n.slice(0, -1).join(", ")} and ${n[n.length - 1]}`;
}
