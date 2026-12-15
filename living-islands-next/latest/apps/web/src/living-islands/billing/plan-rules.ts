/* ------------------------------------------------------------------------------------------------
 * Phase 21: the free plan and billing, as pure rules (approved by Alvaro, decisions A68, A72, A82; 2 and 3 Nov 2026).
 *
 *   Free:   the readiness check and its report, Lesson 1 of each unit (maths island or English stop), practice on
 *           those lessons, 5 worked solutions a week (refill on Monday), hints and clues, group Q&A with alumni.
 *   Locked: the AI tutor, checkpoints, the full planner (the Plan page shows a simple view), lessons after Lesson 1.
 *   Full:   everything. Beta: everything while the beta runs.
 *
 * Payments (A72): parents pay on the payment partner's page. No refunds; monthly plans can be cancelled any time
 * (they stop renewing). Cards and linked e-wallets renew by themselves; QRIS and bank transfer get a WhatsApp
 * reminder with a payment link before the month ends. App prices are not set yet: PRICE is null ("Price to be set").
 * Discounts: a creator code takes 10% off one month; a webinar ticket (Rp 100.000) is credited in full; the first 10
 * webinar buyers also get 20% off the first month.
 * Everything here is // NEW (the billing API and the payment partner).
 * ---------------------------------------------------------------------------------------------- */

export type PlanKind = "free" | "full" | "beta";
export type PayMethod = "qris" | "ewallet" | "va" | "card";
export type LockReason = "tutor" | "checkpoint" | "lesson" | "planner" | "solutions";

/** The monthly price in rupiah. Not set yet (A82: the paid beta is cheaper than launch, launch mid-January 2027). */
export const PRICE: number | null = null;
export const PRICE_TBC = { en: "Price to be set", id: "Harga belum ditetapkan" };
/** Whether the app price is set. Until it is, parents see BETA_FREE and never "Renews by itself" (U-15). */
export const priceSet = (p: number | null = PRICE) => p !== null;
export const BETA_FREE = {
  short: { en: "Free in the first beta", id: "Gratis di beta pertama" },
  line: { en: "Free in the first small beta. A bigger beta later costs less than launch. We'll show you the price and ask before anything is charged.", id: "Gratis di beta kecil pertama. Beta yang lebih besar nanti lebih murah dari harga peluncuran. Kami akan menunjukkan harganya dan meminta persetujuan Anda sebelum ada tagihan apa pun." },
} as const;

/** Worked solutions a week on the free plan. */
export const FREE_SOLUTIONS = 5;

/** true when every feature is open. */
export const hasFull = (k: PlanKind) => k !== "free";

/** Lesson 1 of each unit is free. `index0` is 0-based (maths targets); English uses 1-based positions. */
export const lessonOpen = (k: PlanKind, index0: number) => hasFull(k) || index0 <= 0;
export const englishLessonOpen = (k: PlanKind, position: number) => lessonOpen(k, position - 1);

/**
 * Which lock, if any, stops a target on this plan. Only the decided locks: lessons after Lesson 1 (and their
 * practice and notes), maths and English checkpoints, and the AI tutor. Everything else stays open.
 *   lesson:<island>:<k>  practise:<island>:<k>  retry:<island>:<k>  notes:<island>:<k>   (k 0-based)
 *   english-lesson:<code>:<n>                                                            (n 1-based)
 *   checkpoint:<island>   english-checkpoint:<form>   tutor
 */
export function lockFor(k: PlanKind, target: string): LockReason | null {
  if (hasFull(k)) return null;
  const [what, , c] = target.split(":");
  if (what === "tutor") return "tutor";
  if (what === "checkpoint" || what === "english-checkpoint") return target.split(":").length > 1 ? "checkpoint" : null;
  if ((what === "lesson" || what === "practise" || what === "retry" || what === "notes") && c !== undefined && /^\d+$/.test(c)) return lessonOpen(k, +c) ? null : "lesson";
  if (what === "english-lesson" && c !== undefined && /^\d+$/.test(c)) return englishLessonOpen(k, +c) ? null : "lesson";
  return null;
}

/* ---------------- worked solutions ---------------- */

/** Worked solutions left this week (Infinity on the full and beta plans). */
export const solutionsLeft = (k: PlanKind, used: number) => (hasFull(k) ? Infinity : Math.max(0, FREE_SOLUTIONS - used));

/** The Monday after `today` (the allowance refills then). A Monday's own refill has already happened, so it is the next one. */
export function nextMonday(today: Date): Date {
  const add = ((8 - today.getDay()) % 7) || 7;
  return new Date(today.getFullYear(), today.getMonth(), today.getDate() + add);
}
/** The Monday that starts `d`'s week (the key the weekly count belongs to). */
export function weekStart(d: Date): Date {
  const back = (d.getDay() + 6) % 7;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - back);
}
/** How many uses count this week: uses from an earlier week don't (the Monday refill). */
export const usedThisWeek = (uses: Date[], today: Date) => uses.filter((u) => weekStart(u).getTime() === weekStart(today).getTime() && u <= today).length;

/** "3 of 5 left this week, more on Monday" (or the empty line). */
export function solutionsLine(left: number): string {
  if (!Number.isFinite(left)) return "";
  if (left <= 0) return `No worked solutions left this week. More on Monday. Hints are still free.`;
  return `${left} of ${FREE_SOLUTIONS} worked solutions left this week, more on Monday`;
}

/* ---------------- the lock copy (students never see prices) ---------------- */

/* U-19 (5 Nov 2026): the child is never asked to get a parent to pay. The free list stays the main message, the note
 * says a parent can turn the feature on, and the button shows the parent (it sends them a link in the app).
 * The student screens are English for now; the ID lines are ready for when they get Bahasa Indonesia. */
export const LOCK_NOTE = "Your parent can turn this on.";
export const LOCK_NOTE_ID = "Orang tuamu bisa menyalakan fitur ini.";
export const SHOW_PARENT = { en: "Show my parent", id: "Tunjukkan ke orang tuaku" } as const;
export const YOURS_NOW = { en: "Yours to use now", id: "Sudah bisa kamu pakai" } as const;
export const LOCK_COPY: Record<LockReason, { title: string; line: string }> = {
  tutor: { title: "The AI tutor", line: "It talks you through each step, whenever you're stuck." },
  checkpoint: { title: "Checkpoints", line: "Test a whole island or harbour stop, then sail on to the next one." },
  lesson: { title: "The next lessons", line: "Lesson 1 of every island and harbour stop is yours to try. The rest come with the full plan." },
  planner: { title: "The full study planner", line: "A day-by-day plan to your test, the week view, your pace and focus topics." },
  solutions: { title: "More worked solutions", line: "You've used this week's 5 worked solutions. More on Monday, and hints are still free." },
};
/** What a student on the free plan has, in one short list. */
export const FREE_FOR_YOU = ["Lesson 1 of every island and harbour stop", "Practice on those lessons, with hints", "5 worked solutions a week", "Your readiness check and report", "Group Q&A with alumni"];

/* ---------------- plans, for the parent ---------------- */

export interface Feature { en: string; id: string; free: boolean | { en: string; id: string } }
/** The comparison table (free vs full). */
export const FEATURES: Feature[] = [
  { en: "Readiness check and report", id: "Cek kesiapan dan laporannya", free: true },
  { en: "Lesson 1 of every maths island and English stop", id: "Pelajaran 1 di setiap pulau matematika dan pelabuhan bahasa Inggris", free: true },
  { en: "Practice on free lessons, with hints", id: "Latihan pada pelajaran gratis, dengan petunjuk", free: true },
  { en: "Worked solutions", id: "Pembahasan langkah demi langkah", free: { en: "5 a week", id: "5 per minggu" } },
  { en: "Group Q&A with alumni", id: "Tanya jawab grup dengan alumni", free: true },
  { en: "Every lesson (all 19 islands, all 10 English stops)", id: "Semua pelajaran (19 pulau, 10 pelabuhan bahasa Inggris)", free: false },
  { en: "Checkpoints", id: "Checkpoint", free: false },
  { en: "AI tutor", id: "Tutor AI", free: false },
  { en: "Full study planner", id: "Perencana belajar lengkap", free: { en: "Simple view", id: "Tampilan sederhana" } },
];

/** Cards and linked e-wallets renew by themselves; QRIS and bank transfer get a WhatsApp reminder instead. */
export const autoRenews = (m: PayMethod) => m === "card" || m === "ewallet";
/** The order methods show at checkout: QRIS first (the main button). */
export const METHOD_ORDER: PayMethod[] = ["qris", "ewallet", "va", "card"];
export const METHOD_NAME: Record<PayMethod, { en: string; id: string }> = {
  qris: { en: "QRIS", id: "QRIS" },
  ewallet: { en: "E-wallet (GoPay, OVO, DANA, ShopeePay)", id: "Dompet digital (GoPay, OVO, DANA, ShopeePay)" },
  va: { en: "Bank transfer (virtual account)", id: "Transfer bank (virtual account)" },
  card: { en: "Credit or debit card", id: "Kartu kredit atau debit" },
};

/** One month on from `d` (the next renewal), keeping the day where the month allows. */
export function addMonth(d: Date): Date {
  const n = new Date(d.getFullYear(), d.getMonth() + 1, 1);
  const last = new Date(n.getFullYear(), n.getMonth() + 1, 0).getDate();
  return new Date(n.getFullYear(), n.getMonth(), Math.min(d.getDate(), last));
}
/** The day the WhatsApp reminder goes out: 3 days before the month ends. */
export const reminderDay = (renews: Date) => new Date(renews.getFullYear(), renews.getMonth(), renews.getDate() - 3);

/* ---------------- discount codes ---------------- */

export type CodeKind = "creator" | "webinar";
export interface CodeResult {
  ok: boolean;
  kind?: CodeKind;
  /** What the code gives, in plain words (EN / ID). */
  lines: { en: string; id: string }[];
  /** Percent off the first month (10 creator, 20 for the first 10 webinar buyers). */
  pctOff: number;
  /** Rupiah credited (the webinar ticket). */
  credit: number;
  error?: { en: string; id: string };
}

export const WEBINAR_TICKET = 100_000;
/** Sample codes for the preview. // NEW: the billing API checks real codes */
export const SAMPLE_CREATOR_CODES = ["RAKA10", "KAKSARI", "BELAJARBARENG"];
/** Webinar tickets are WEB-<number>; the number is the order the ticket was bought in (1 to 10 get 20% off too). */
export const SAMPLE_WEBINAR_CODES = { early: "WEB-0007", later: "WEB-0042" };

const rp = (n: number) => `Rp ${n.toLocaleString("id-ID")}`;

/** Check one code. One code per checkout. */
export function checkCode(raw: string): CodeResult {
  const code = raw.trim().toUpperCase().replace(/\s+/g, "");
  if (!code) return { ok: false, lines: [], pctOff: 0, credit: 0, error: { en: "Type a code first.", id: "Ketik kodenya dulu." } };
  if (SAMPLE_CREATOR_CODES.includes(code)) {
    return { ok: true, kind: "creator", pctOff: 10, credit: 0, lines: [{ en: "Creator code: 10% off one month.", id: "Kode kreator: diskon 10% untuk satu bulan." }] };
  }
  const w = /^WEB-?(\d{1,5})$/.exec(code);
  if (w) {
    const n = +w[1]!;
    if (n < 1) return { ok: false, lines: [], pctOff: 0, credit: 0, error: { en: "That ticket number isn't right. Check the email with your ticket.", id: "Nomor tiket itu tidak benar. Cek email tiket Anda." } };
    const early = n <= 10;
    const lines = [{ en: `Webinar ticket: your ${rp(WEBINAR_TICKET)} is credited in full.`, id: `Tiket webinar: ${rp(WEBINAR_TICKET)} Anda dikreditkan penuh.` }];
    if (early) lines.push({ en: "One of the first 10 webinar buyers: 20% off your first month too.", id: "Salah satu dari 10 pembeli webinar pertama: diskon 20% juga untuk bulan pertama." });
    return { ok: true, kind: "webinar", pctOff: early ? 20 : 0, credit: WEBINAR_TICKET, lines };
  }
  return { ok: false, lines: [], pctOff: 0, credit: 0, error: { en: "We don't know that code. Check the spelling, or leave it empty.", id: "Kode itu tidak dikenal. Cek ejaannya, atau kosongkan saja." } };
}

/** The first month's total for a price (null while prices aren't set). Percent first, then the credit; never below 0. */
export function firstMonthTotal(price: number | null, c: CodeResult | null): number | null {
  if (price === null) return null;
  if (!c?.ok) return price;
  return Math.max(0, Math.round(price * (1 - c.pctOff / 100)) - c.credit);
}
