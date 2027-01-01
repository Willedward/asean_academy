/* The parent home (23 Dec 2026, missing screens list rows 3 and 5): the data shape and sample families.
 * The shape follows William's /parent page (apps/web/src/app/(learner)/parent/parent-app.tsx at a4976314): one parent,
 * several children, each with consents, progress and access (his ChildAccess schema). Fields his API doesn't have yet
 * are marked `// NEW: sample until the API has it`. Prices are his public /plans page's (plans-page.tsx PRICES). */
import type { LockReason } from "../../billing/plan-rules";
import { makeReference } from "../../billing/pay-rules";
import type { Lang, Words } from "../parent/parent-data";
import type { Choices, ConsentKey } from "../signup/signup-rules";
import type { Track } from "../signup/signup-store";

/* ---------------- William's shape ---------------- */

export type PaymentStatus = "awaiting_approval" | "approved" | "rejected" | "refunded" | "expired";
/** components["schemas"]["ChildAccess"] in his API. ends_at: access ends at the start of this day. */
export interface ChildAccess {
  active: boolean;
  ends_at: string | null;
  latest_payment_at: string | null;
  latest_payment_reference: string | null;
  latest_payment_status: PaymentStatus | null;
  plan_label: string | null;
  renewal_due: boolean;
  source: "paid" | "free_beta" | "staff" | "none";
}
export interface ChildProgress { lessons_started: number; lessons_learned: number; last_active_on: string | null; latest_readiness_percent: number | null }
/** This week in four numbers. // NEW: sample until the API has it (his progress has totals only) */
export interface WeekNumbers {
  lessons: number; minutes: number; days: number;
  lastMock: { en: string; id: string; score: number; outOf: number; on: string } | null;
}
export interface ParentChild {
  student_id: string;
  display_name: string | null;
  linked_at: string;
  consents: Choices;
  progress: ChildProgress;
  deletion_requested: boolean;
  access: ChildAccess;
  track: Track; // NEW: sample until the API has it
  week: WeekNumbers; // NEW: sample until the API has it
}

/* ---------------- plans and prices (William's /plans page) ---------------- */

export type PlanKey = "practice" | "practice_tutor";
export type Length = "monthly" | "until_test";
export const PRICES: Record<PlanKey, Record<Length, number>> = {
  practice: { monthly: 299_000, until_test: 996_000 },
  practice_tutor: { monthly: 549_000, until_test: 1_900_000 },
};
export const PLAN_NAME: Record<PlanKey, string> = { practice: "Practice", practice_tutor: "Practice + AI Tutor" };
/** What each plan adds, in his words (plans-page.tsx), shortest first. */
export const PLAN_GIVES: Record<PlanKey, [string, string][]> = {
  practice: [
    ["All maths lessons and practice", "Semua pelajaran dan latihan matematika"],
    ["English practice", "Latihan bahasa Inggris"],
    ["Unlimited worked solutions", "Pembahasan soal tanpa batas"],
    ["Checkpoints and full mock tests", "Checkpoint dan tes simulasi lengkap"],
    ["GAT full practice test and short tests", "Tes latihan GAT lengkap dan tes singkat"],
    ["Full study planner to test day", "Rencana belajar lengkap sampai hari tes"],
  ],
  practice_tutor: [
    ["Everything in Practice", "Semua yang ada di Practice"],
    ["AI tutor on every question, up to 50 messages a day", "Tutor AI di setiap soal, hingga 50 pesan per hari"],
    ["Instant feedback on 15 essays a month", "Masukan instan untuk 15 esai per bulan"],
  ],
};
/** "Rp 299.000", the way Indonesian banking apps show it (his rupiah()). */
export const rp = (amount: number) => `Rp ${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(amount)}`;
/** The pay target another screen handles ("pay:<plan>", with the length as the second part). */
export const payTarget = (plan: PlanKey, length: Length = "monthly") => `pay:${plan}${length === "monthly" ? "" : `:${length}`}`;
/** The plan a child is on, from his plan_label. Free beta and staff count as everything. */
export function planOf(a: ChildAccess): PlanKey | "all" | null {
  if (!a.active) return null;
  if (a.source === "free_beta" || a.source === "staff") return "all";
  return /tutor/i.test(a.plan_label ?? "") ? "practice_tutor" : "practice";
}

/* ---------------- "Show my parent" requests ---------------- */

/** What the child asked for: the lock reasons the student app has today, plus mocks and GAT (William locks those too). */
export type RequestFeature = LockReason | "mocks" | "gat";
export const FEATURE: Record<RequestFeature, { en: string; id: string; lineEn: string; lineId: string }> = {
  tutor: { en: "the AI tutor", id: "Tutor AI", lineEn: "It explains each step of a question when your child is stuck, up to 50 messages a day.", lineId: "Tutor AI menjelaskan langkah demi langkah saat anak Anda bingung mengerjakan soal, hingga 50 pesan per hari." },
  checkpoint: { en: "checkpoints", id: "checkpoint", lineEn: "A short test at the end of each island, to check a topic is really done.", lineId: "Tes singkat di akhir setiap pulau, untuk memastikan satu topik benar-benar sudah dikuasai." },
  lesson: { en: "the next lessons", id: "pelajaran berikutnya", lineEn: "Lesson 1 of every island is free. The rest of each island comes with a plan.", lineId: "Pelajaran 1 di setiap pulau gratis. Pelajaran selanjutnya bisa dibuka dengan paket." },
  planner: { en: "the full study planner", id: "rencana belajar lengkap", lineEn: "A day-by-day plan from now to test day, with the week view and focus topics.", lineId: "Rencana harian dari sekarang sampai hari tes, lengkap dengan tampilan mingguan dan topik fokus." },
  solutions: { en: "more worked solutions", id: "pembahasan soal tambahan", lineEn: "The free plan has 5 worked solutions a week. A plan has no limit.", lineId: "Paket gratis hanya dapat 5 pembahasan soal per minggu. Dengan paket, tanpa batas." },
  mocks: { en: "full mock tests", id: "tes simulasi lengkap", lineEn: "Timed papers in the same order as the real test, with a report after each one.", lineId: "Soal berwaktu dengan urutan seperti tes aslinya, dan ada laporan setelah setiap tes." },
  gat: { en: "GAT practice tests", id: "tes latihan GAT", lineEn: "The full GAT practice test and short timed tests for the picture puzzles.", lineId: "Tes latihan GAT lengkap dan tes singkat berwaktu untuk soal pola gambar." },
};
/** The cheapest plan that has the feature. */
export const planFor = (f: RequestFeature): PlanKey => (f === "tutor" ? "practice_tutor" : "practice");
/** Whether the child's plan already has the feature (then the request needs nothing from the parent). */
export function covered(a: ChildAccess, f: RequestFeature): boolean {
  const p = planOf(a);
  return p === "all" || p === "practice_tutor" || (p === "practice" && planFor(f) === "practice");
}

export type RequestStatus = "open" | "later" | "done";
export interface UnlockRequest {
  id: string; student_id: string; feature: RequestFeature;
  /** WIB, "YYYY-MM-DDTHH:MM". */
  sent_at: string;
  status: RequestStatus;
} // NEW: the whole request is sample until the API has it (William's /ask-parent shows a plain pay address only)

/** Requests still waiting on the parent, newest first. "Not now" ones stay on the list, after the open ones. */
export function waiting(reqs: readonly UnlockRequest[]): UnlockRequest[] {
  const rank = (s: RequestStatus) => (s === "open" ? 0 : 1);
  return reqs.filter((r) => r.status !== "done").sort((a, b) => rank(a.status) - rank(b.status) || b.sent_at.localeCompare(a.sent_at));
}

/* ---------------- dates ---------------- */

const DAYS: Record<Lang, string[]> = { en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], id: ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"] };
const ymd = (iso: string) => { const [y = 0, m = 1, d = 1] = iso.slice(0, 10).split("-").map(Number); return { y, m: m - 1, d }; };
/** "Sun 8 Nov" (no time zone maths: the dates are already WIB). */
export function dayText(iso: string, w: Words, year = false): string {
  const { y, m, d } = ymd(iso);
  const dow = new Date(Date.UTC(y, m, d)).getUTCDay();
  return `${DAYS[w.lang][dow]} ${w.date(d, m, year ? y : undefined, true)}`;
}
/** "19:40" or "19.40". */
export const timeText = (iso: string, lang: Lang) => { const t = iso.slice(11, 16); return lang === "id" ? t.replace(":", ".") : t; };
/** The last day with access: the day before ends_at (his rule). */
export function lastDay(endsAt: string, w: Words): string {
  const { y, m, d } = ymd(endsAt);
  const x = new Date(Date.UTC(y, m, d - 1));
  return w.date(x.getUTCDate(), x.getUTCMonth(), x.getUTCFullYear());
}

/* ---------------- words for statuses ---------------- */

export const PAYMENT_WORDS: Record<PaymentStatus, [string, string]> = {
  awaiting_approval: ["Waiting for us to check it", "Sedang kami cek"],
  approved: ["Approved", "Sudah dikonfirmasi"],
  rejected: ["Not approved. Open your status link to send a new screenshot.", "Belum bisa dikonfirmasi. Buka link status pembayaran untuk kirim ulang bukti transfer."],
  refunded: ["Refunded", "Sudah dikembalikan"],
  expired: ["Closed", "Ditutup"],
};
export const planWords = (a: ChildAccess, w: Words) =>
  !a.active ? w.t("Free plan", "Paket gratis")
    : a.source === "free_beta" ? w.t("Free beta", "Beta gratis")
      : a.source === "staff" ? w.t("Staff", "Staf") : a.plan_label ?? w.t("Active", "Aktif");
/** Consents a parent sees on the home. Recordings belong to human tutoring sessions, which the beta doesn't run (his SHOWN). */
export const HOME_CONSENTS: ConsentKey[] = ["learning", "aiTutor", "monthlyReport", "marketing"];

/* ---------------- sample family (// NEW: sample until the API has it) ---------------- */

/** The code the sample sign-in "sends". Any 6 digits work in the preview. */
export const SAMPLE_SIGNIN_CODE = "482913";
export const SAMPLE_CHILDREN: ParentChild[] = [
  {
    student_id: "stu_dimas", display_name: "Dimas", linked_at: "2026-11-03", track: "sec1", deletion_requested: false,
    consents: { learning: true, aiTutor: true, recordings: false, monthlyReport: true, marketing: false },
    /* glitch check 25 Dec: the same Dimas as the rest of the preview: 13 maths lessons learned (his Me page), and the
     * sample family's plan in billing/plan-store.ts (Practice + AI Tutor, paid 27 Oct, last day 26 Nov) */
    progress: { lessons_started: 14, lessons_learned: 13, last_active_on: "2026-11-07", latest_readiness_percent: 64 },
    access: { active: true, ends_at: "2026-11-27", latest_payment_at: "2026-10-27", latest_payment_reference: makeReference("oct"), latest_payment_status: "approved", plan_label: "Practice + AI Tutor", renewal_due: false, source: "paid" },
    week: { lessons: 6, minutes: 142, days: 4, lastMock: { en: "Maths mock 2", id: "Simulasi matematika 2", score: 58, outOf: 100, on: "2026-11-07" } },
  },
  {
    student_id: "stu_alya", display_name: "Alya", linked_at: "2026-11-05", track: "sec3", deletion_requested: false,
    consents: { learning: true, aiTutor: false, recordings: false, monthlyReport: true, marketing: false },
    progress: { lessons_started: 4, lessons_learned: 2, last_active_on: "2026-11-08", latest_readiness_percent: null },
    access: { active: false, ends_at: null, latest_payment_at: null, latest_payment_reference: null, latest_payment_status: null, plan_label: null, renewal_due: false, source: "none" },
    week: { lessons: 2, minutes: 35, days: 2, lastMock: null },
  },
];
export const SAMPLE_REQUESTS: UnlockRequest[] = [
  { id: "r1", student_id: "stu_alya", feature: "tutor", sent_at: "2026-11-08T19:40", status: "open" },
  { id: "r2", student_id: "stu_alya", feature: "checkpoint", sent_at: "2026-11-06T16:05", status: "open" },
];
/** "This week" in the sample: Mon 2 to Sun 8 Nov 2026. */
export const SAMPLE_WEEK = { from: "2026-11-02", to: "2026-11-08" };
