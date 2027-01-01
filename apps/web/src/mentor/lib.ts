/* The mentor app's API calls, types, words and times (25 Dec 2026). Calls go through the app's /api/v1 proxy,
 * which adds the signed-in person's token. */

export type Lang = "en" | "id";
export type Pair = [string, string];

export class ApiError extends Error {
  constructor(message: string, readonly code: string, readonly status: number) {
    super(message);
  }
}

export async function api<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const response = await fetch(`/api/v1/${path}`, {
    method: init?.method ?? "GET",
    cache: "no-store",
    headers: { Accept: "application/json", "Content-Type": "application/json", "X-Request-ID": crypto.randomUUID() },
    body: init?.body === undefined ? undefined : JSON.stringify(init.body),
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(
      body?.error?.message ?? "Something went wrong. Try again.",
      body?.error?.code ?? "unknown",
      response.status,
    );
  }
  return body as T;
}

/* ---------------- types (mirror services/learning_api/src/learning_api/mentoring.py) ---------------- */

export type ProfileFields = {
  name: string;
  from_city: string;
  school: string;
  year: number;
  now: Pair;
  subjects: ("maths" | "english" | "gat" | "interview")[];
  entry: "Sec 1" | "Sec 3";
  hello: Pair;
  about: Pair;
  helps: Pair[];
  ask_me: string;
  photo_url?: string | null;
};

export type StepKey = "details" | "profile" | "training" | "agreement" | "times";
export type TrainingKey = "sessions" | "safety" | "reports" | "homework";

export type Mentor = {
  mentor_id: string;
  full_name: string | null;
  email: string | null;
  status: "getting_ready" | "active" | "paused" | "left";
  steps: Record<StepKey, boolean>;
  team_checks: { scholarship: boolean; call: boolean };
  ready_for_team: boolean;
  training: Record<TrainingKey, boolean>;
  agreement: {
    version: string;
    signed_version: string | null;
    signed_at: string | null;
    signed_name: string | null;
    lines: { en: string; id: string }[];
  };
  profile: {
    approved: ProfileFields | null;
    draft: ProfileFields | null;
    status: "draft" | "pending" | "approved" | "returned" | null;
    team_note: string | null;
    photo_consent: boolean;
  };
  availability: {
    time_zone: string;
    max_per_week: number;
    taking_bookings: boolean;
    slots: { weekday: number; start: string }[];
    away: string[];
  };
  room: { provider: "zoom" | "meet" | null; link: string | null };
  reviews: { body: string; language: Lang; by_line: string; created_at: string }[];
  sessions_taught: number;
  family_time_zone: string;
};

export type Session = {
  session_id: string;
  student_id: string;
  mentor_id: string;
  mentor_name: string;
  student_name?: string;
  starts_at: string;
  minutes: number;
  kind: "lesson" | "interview";
  status: "booked" | "taught" | "child_absent" | "mentor_absent" | "cancelled";
  family_note: string | null;
  moved_from: string | null;
  room_open: boolean;
  room_link: string | null;
  room_provider: "zoom" | "meet" | null;
  report_due_at?: string;
  has_report?: boolean | null;
  can_change?: "ok" | "late" | "started" | "not_booked";
  can_say_mentor_absent?: boolean;
};

export type LiveHour = {
  live_hour_id: string;
  starts_at: string;
  minutes: number;
  topic: Pair;
  plan: string[];
  status: "scheduled" | "held" | "cancelled";
  max_children: number;
  came: number | null;
  host_note: string | null;
  signed_up: number | null;
  room_open: boolean;
  room_link?: string | null;
  signups?: { first_name: string; questions: string[] }[];
};

export type Snapshot = {
  student_id: string;
  first_name: string;
  track: string | null;
  parent_first_name: string | null;
  lessons_started: number;
  lessons_learned: number;
  last_active_at: string | null;
  weakest: { lesson_key: string; title: string; percent: number; state: string }[];
  try_again: { due: number; queued: number };
  readiness_percent: number | null;
  latest_mock: { paper_key: string; submitted_at: string; marks: number | null; out_of: number | null } | null;
};

export type Homework = {
  homework_id: string;
  kind: "lesson" | "practice" | "try_again";
  lesson_key: string | null;
  title: string;
  note: string | null;
  set_at: string;
  done: boolean;
  done_at: string | null;
  mentor_name: string;
};

export type ScoreSheet = {
  rows: Partial<Record<ScoreRowKey, { level: 1 | 2 | 3 | 4; note: string }>>;
  keep: string;
  fix: string[];
};
export type ScoreRowKey = "answering" | "examples" | "own_form" | "clear_speaking" | "being_yourself";

export type Report = {
  report_id?: string;
  session_id?: string;
  session_at?: string;
  kind?: "lesson" | "interview";
  mentor_name?: string;
  status?: "draft" | "sent";
  language: Lang;
  did: string;
  went_well: string;
  practise: string;
  next_step: string;
  score_sheet: ScoreSheet | null;
  sent_at: string | null;
};

export type Choice = { lesson_key: string; title: string; unit_key: string };

export type SessionDetail = {
  session: Session;
  report: Report | null;
  can_say: Record<"taught" | "child_absent" | "mentor_absent", boolean>;
  visible: boolean;
  snapshot: Snapshot | { first_name: string };
  homework?: Homework[];
  reports?: Report[];
  homework_choices?: Choice[];
};

export type StudentDetail = {
  snapshot: Snapshot;
  homework: Homework[];
  reports: Report[];
  sessions: Session[];
  homework_choices: Choice[];
};

export type StudentRow = {
  student_id: string;
  first_name: string;
  track: string | null;
  next_at: string | null;
  last_at: string | null;
  sessions_taught: number;
  weakest: Snapshot["weakest"];
  open_homework: number;
  visible_until: string | null;
};

export type Home = { coming_up: Session[]; reports_to_write: Session[]; this_week: number; live_hour: LiveHour | null };

export type PayMonth = {
  month: string;
  sessions: number;
  child_absent: number;
  live_hours: number;
  reports_on_time: number;
  reports_late: number;
  reports_missing: number;
  status: "counting" | "checked" | "paid";
  paid_at: string | null;
};

export type Concern = {
  concern_id: string;
  kind: "child_safety" | "family" | "session" | "tech" | "other";
  body: string;
  status: "open" | "closed";
  team_note: string | null;
  created_at: string;
};

/* ---------------- words ---------------- */

export const t = (lang: Lang) => (en: string, id: string) => (lang === "id" ? id : en);
export type T = ReturnType<typeof t>;

/* ---------------- times ---------------- */

const ZONE_NAMES: Record<string, string> = {
  "Asia/Singapore": "SGT",
  "Asia/Jakarta": "WIB",
  "Asia/Pontianak": "WIB",
  "Asia/Makassar": "WITA",
  "Asia/Jayapura": "WIT",
  "Asia/Kuala_Lumpur": "MYT",
};
export const zoneName = (zone: string) => ZONE_NAMES[zone] ?? zone.split("/").pop()?.replace("_", " ") ?? zone;
const locale = (lang: Lang) => (lang === "id" ? "id-ID" : "en-GB");

export function clock(iso: string, zone: string, lang: Lang = "en"): string {
  const text = new Intl.DateTimeFormat(locale(lang), { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: zone })
    .format(new Date(iso));
  return `${text} ${zoneName(zone)}`;
}
export function day(iso: string, zone: string, lang: Lang = "en"): string {
  return new Intl.DateTimeFormat(locale(lang), { weekday: "short", day: "numeric", month: "short", timeZone: zone })
    .format(new Date(iso));
}
export function longDay(iso: string, zone: string, lang: Lang = "en"): string {
  return new Intl.DateTimeFormat(locale(lang), { weekday: "long", day: "numeric", month: "long", timeZone: zone })
    .format(new Date(iso));
}
/** "17:00 SGT · 16:00 WIB": the mentor's time first, the family's after. */
export function both(iso: string, mine: string, family: string, lang: Lang = "en"): string {
  if (mine === family) return clock(iso, mine, lang);
  return `${clock(iso, mine, lang)} · ${clock(iso, family, lang)}`;
}
export function hoursLeft(iso: string, now = Date.now()): number {
  return Math.round((Date.parse(iso) - now) / 3_600_000);
}
export function monthLabel(isoDay: string, lang: Lang): string {
  return new Intl.DateTimeFormat(locale(lang), { month: "long", year: "numeric", timeZone: "UTC" })
    .format(new Date(`${isoDay}T00:00:00Z`));
}
export const WEEKDAYS: Record<Lang, string[]> = {
  en: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  id: ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"],
};

/** A local time on a weekday in one zone, shown in another: "17:00" SGT on Monday is "16:00" WIB. */
export function shiftClock(start: string, from: string, to: string): string {
  const [h, m] = start.split(":").map(Number);
  const probe = new Date(Date.UTC(2027, 0, 4, 12, 0)); // a Monday with no clock changes in either zone
  const offset = (zone: string) => {
    const parts = new Intl.DateTimeFormat("en-GB", { timeZone: zone, hour: "2-digit", minute: "2-digit", hour12: false })
      .format(probe).split(":").map(Number);
    return (parts[0]! * 60 + parts[1]!) - 12 * 60;
  };
  let minutes = (h! * 60 + m!) - offset(from) + offset(to);
  minutes = ((minutes % 1440) + 1440) % 1440;
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

/* ---------------- labels ---------------- */

export const SUBJECTS: Record<ProfileFields["subjects"][number], Pair> = {
  maths: ["Maths", "Matematika"],
  english: ["English", "Bahasa Inggris"],
  gat: ["GAT", "GAT"],
  interview: ["Interview", "Wawancara"],
};

export const SCORE_ROWS: [ScoreRowKey, Pair][] = [
  ["answering", ["Answering the question", "Menjawab pertanyaannya"]],
  ["examples", ["Real examples", "Contoh nyata"]],
  ["own_form", ["Knowing your own form", "Paham isi formulir sendiri"]],
  ["clear_speaking", ["Speaking so we can follow", "Berbicara dengan jelas"]],
  ["being_yourself", ["Being yourself", "Menjadi diri sendiri"]],
];
export const LEVELS: Record<1 | 2 | 3 | 4, Pair> = {
  1: ["Just starting", "Baru mulai"],
  2: ["Getting there", "Mulai bisa"],
  3: ["Good", "Baik"],
  4: ["Strong", "Sangat baik"],
};

export const CONCERN_KINDS: [Concern["kind"], Pair][] = [
  ["child_safety", ["A child's safety", "Keamanan anak"]],
  ["family", ["A family", "Sebuah keluarga"]],
  ["session", ["Something in a session", "Sesuatu di sesi"]],
  ["tech", ["A tech problem", "Masalah teknis"]],
  ["other", ["Something else", "Hal lain"]],
];

export const firstName = (name: string | null | undefined) => (name ?? "").split(/\s+/)[0] || "";
