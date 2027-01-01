/* ------------------------------------------------------------------------------------------------
 * Paying, as William built it (asean_academy a4976314, 21 Dec 2026): pure rules, tested in pay-rules.test.ts.
 *
 *   Plans     Free, Practice, Practice + AI Tutor. Each paid plan is one month, or once until the April test.
 *             Prices are William's of 16 Dec 2026 (screens/misc/plans/plans-page.tsx, PRICES).
 *   Paying    no payment partner. A static QRIS code or a bank transfer (staff pick one in Admin), or overseas
 *             details for families abroad. The parent pays the exact amount, which carries a unique 3-digit code
 *             (Rp 299.000 becomes Rp 299.047), uploads a screenshot and gets a private status link. A founder checks
 *             it against the bank app and approves within 1-2 days. Nothing renews by itself. No refunds (a founder
 *             can still refund by hand, and the status page then says so).
 *   Status    awaiting_approval, approved, rejected (upload again), refunded, expired (a rejection with no new
 *             screenshot for 30 days).
 *   Renewal   parents and children see a reminder in the last 7 days of access.
 *   Linking   a child shares a one-time code (NS-XXXX-XXXX, 24 hours) from Settings; a parent enters it on /parent.
 *             One parent can link several children.
 * In the app all of this comes from the payments API: // NEW only where marked.
 * ---------------------------------------------------------------------------------------------- */

export type Tier = "practice" | "practice_tutor";
export type Length = "monthly" | "until_test";
export type PayMethod = "qris" | "bank_transfer" | "overseas_transfer";
export type PayStatus = "awaiting_approval" | "approved" | "rejected" | "refunded" | "expired";

/** William's prices, in rupiah. Shared: import PRICES from here (parent-home and the landing should too). `perMonth` is used only for the
 * until-the-test upgrade rate; never show it as a saving (from mid-January the bundle costs more than paying monthly). */
export const PRICES = {
  practice: { monthly: 299_000, until_test: 996_000, perMonth: 249_000 },
  practice_tutor: { monthly: 549_000, until_test: 1_900_000, perMonth: 475_000 },
} as const;
export const TIERS: Tier[] = ["practice", "practice_tutor"];
export const TIER_NAME: Record<Tier, string> = { practice: "Practice", practice_tutor: "Practice + AI Tutor" };

export const priceOf = (tier: Tier, length: Length) => PRICES[tier][length];

/** "Rp 299.047", the way Indonesian banking apps show it. */
export const rp = (n: number) => `Rp ${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(n)}`;
/** What the parent types into the bank app for a static QRIS: digits only. */
export const amountDigits = (n: number) => String(Math.round(n));

/* ---------------- the unique amount ---------------- */

export const CODE_MIN = 1, CODE_MAX = 999;
/** The page holds a parent's code for 3 days; a reload shows the same amount. */
export const HOLD_DAYS = 3;
/** The amount to pay: the price plus the 3-digit code. */
export function withCode(base: number, code: number): number {
  if (!Number.isInteger(code) || code < CODE_MIN || code > CODE_MAX) throw new Error(`amount code out of range: ${code}`);
  return base + code;
}
/** The code inside an amount (its last three digits on top of the price). */
export const codeOf = (amount: number, base: number) => amount - base;
/** A steady sample code for the preview (the server picks a free one). // NEW: payments/amount */
export function sampleCode(seed: string): number {
  let h = 7;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) % 99_991;
  return (h % CODE_MAX) + CODE_MIN;
}
/** "Rp 299.047": the plain price part and the code part, so the page can mark the last 3 digits. */
export function splitAmount(amount: number): { head: string; tail: string } {
  const s = rp(amount);
  return { head: s.slice(0, -3), tail: s.slice(-3) };
}

/* ---------------- days ---------------- */

export const DAY = 86_400_000;
export const RENEWAL_DAYS = 7;
export const REVIEW_DAYS = { en: "1–2 days", id: "1–2 hari" } as const;
/** A rejected payment with no new screenshot closes after this. */
export const REJECT_CLOSE_DAYS = 30;
/** Screenshots are deleted this long after the check. */
export const SCREENSHOT_KEEP_DAYS = 90;
export const LINK_CODE_HOURS = 24;

export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
/** One month on, keeping the day where the month allows. */
export function addMonth(d: Date): Date {
  const n = new Date(d.getFullYear(), d.getMonth() + 1, 1);
  const last = new Date(n.getFullYear(), n.getMonth() + 1, 0).getDate();
  return new Date(n.getFullYear(), n.getMonth(), Math.min(d.getDate(), last));
}
/** Whole days from `today` to `d` (negative once it has passed). */
export const daysUntil = (d: Date, today: Date) => Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()) / DAY);

/** The sample April test date that "until the test" plans run to. // NEW: each plan carries its own test_date */
export const SAMPLE_TEST_DAY = new Date(2027, 3, 24);

/** The last day of access a plan gives from the day it is approved. */
export const accessEnd = (approved: Date, length: Length, testDay: Date = SAMPLE_TEST_DAY) => (length === "monthly" ? addDays(addMonth(approved), -1) : testDay);

export type AccessPhase = "none" | "active" | "renew" | "ended";
/** Where a family's paid access is on `today`: renew = the last 7 days. */
export function accessPhase(endsOn: Date | null, today: Date): AccessPhase {
  if (!endsOn) return "none";
  const left = daysUntil(endsOn, today);
  if (left < 0) return "ended";
  return left < RENEWAL_DAYS ? "renew" : "active";
}

/** Free beta testers keep access through the beta end date staff set. Warn in its last 7 days. */
export function betaPhase(betaEndsOn: Date | null, today: Date): "open" | "ending" | "ended" {
  if (!betaEndsOn) return "open";
  const left = daysUntil(betaEndsOn, today);
  return left < 0 ? "ended" : left < RENEWAL_DAYS ? "ending" : "open";
}

/* ---------------- upgrades ---------------- */

/**
 * Moving from Practice to Practice + AI Tutor from the status page: pay only the difference for the time left, same
 * end date. The server works this out; the preview uses the price difference over the days left, rounded up to Rp 1.000.
 */
export function upgradeQuote(length: Length, daysLeft: number, monthsLeft = 0): number {
  if (length === "until_test") return (PRICES.practice_tutor.perMonth - PRICES.practice.perMonth) * Math.max(1, monthsLeft);
  const diff = PRICES.practice_tutor.monthly - PRICES.practice.monthly;
  return Math.ceil((diff * Math.min(30, Math.max(1, daysLeft))) / 30 / 1000) * 1000;
}

/* ---------------- the pay form ---------------- */

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
export type ImageProblem = "type" | "size" | null;
export function checkImage(f: { type: string; size: number }): ImageProblem {
  if (!(IMAGE_TYPES as readonly string[]).includes(f.type)) return "type";
  if (f.size > MAX_IMAGE_BYTES) return "size";
  return null;
}

export const MIN_AGE = 12;
export interface PayForm {
  childEmail: string; childEmail2: string; parentName: string; whatsapp: string;
  /** "2013-05" */
  birthMonth: string;
  privacy: boolean; tutor: boolean; screenshot: boolean;
}
export type PayProblem = "email" | "emailMatch" | "name" | "whatsapp" | "birth" | "age" | "privacy" | "tutor" | "screenshot";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** What still stops "I've paid", in form order. The AI tutor box is on every plan (the beta includes the tutor). */
export function payProblems(f: PayForm, today: Date): PayProblem[] {
  const out: PayProblem[] = [];
  if (!EMAIL.test(f.childEmail.trim())) out.push("email");
  else if (f.childEmail.trim().toLowerCase() !== f.childEmail2.trim().toLowerCase()) out.push("emailMatch");
  if (!f.parentName.trim()) out.push("name");
  if (f.whatsapp.replace(/\D/g, "").length < 9) out.push("whatsapp");
  const m = /^(20\d{2})-(0[1-9]|1[0-2])$/.exec(f.birthMonth);
  if (!m) out.push("birth");
  else {
    const y = +m[1]!, mo = +m[2]!;
    const age = today.getFullYear() - y - (today.getMonth() + 1 < mo ? 1 : 0);
    if (age < MIN_AGE) out.push("age");
  }
  if (!f.privacy) out.push("privacy");
  if (!f.tutor) out.push("tutor");
  if (!f.screenshot) out.push("screenshot");
  return out;
}

/* ---------------- references and links ---------------- */

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function pickChars(seed: string, n: number): string {
  let h = 2166136261, out = "";
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  for (let i = 0; i < n; i++) { h = Math.imul(h ^ (i + 101), 16777619) >>> 0; out += ALPHABET[h % ALPHABET.length]; }
  return out;
}
/** "NSP-7KQ2MX": the payment reference parents quote. */
export const makeReference = (seed: string) => `NSP-${pickChars(seed, 6)}`;
/** The parent's private status link. The token sits after #, so no server log sees it. */
export const statusLink = (token: string) => `nextscholar.id/pay/status#t=${token}`;
export const PAY_LINK = "nextscholar.id/pay";
export const PLANS_LINK = "nextscholar.id/plans";
export const CONTACT_EMAIL = "nextscholar1@gmail.com";

/** "NS-4F7K-Q2MX": the one-time code a child shares so a parent can link. */
export const makeLinkCode = (seed: string) => { const c = pickChars(seed, 8); return `NS-${c.slice(0, 4)}-${c.slice(4)}`; };
export const normaliseLinkCode = (raw: string) => {
  const c = raw.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^NS/, "");
  return c.length === 8 ? `NS-${c.slice(0, 4)}-${c.slice(4)}` : raw.trim().toUpperCase();
};
export interface LinkCode { code: string; child: string; madeAt: Date; used: boolean }
export type LinkResult = { ok: true; child: string } | { ok: false; why: "empty" | "format" | "wrong" | "expired" | "used" | "already" };
/** A parent typed a code. `codes` are the codes children have shared; `linked` the children already on this account. */
export function checkLinkCode(raw: string, codes: LinkCode[], linked: string[], now: Date): LinkResult {
  if (!raw.trim()) return { ok: false, why: "empty" };
  const code = normaliseLinkCode(raw);
  if (!/^NS-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code)) return { ok: false, why: "format" };
  const hit = codes.find((c) => c.code === code);
  if (!hit) return { ok: false, why: "wrong" };
  if (hit.used) return { ok: false, why: linked.includes(hit.child) ? "already" : "used" };
  if (now.getTime() - hit.madeAt.getTime() > LINK_CODE_HOURS * 3_600_000) return { ok: false, why: "expired" };
  if (linked.includes(hit.child)) return { ok: false, why: "already" };
  return { ok: true, child: hit.child };
}
/** "23 hours left" style: whole hours left on a code (0 once it has run out). */
export const hoursLeft = (madeAt: Date, now: Date) => Math.max(0, Math.ceil((madeAt.getTime() + LINK_CODE_HOURS * 3_600_000 - now.getTime()) / 3_600_000));

/** The message a child sends a parent from "Ask your parent". Bahasa first: parents pay. */
export function askParentMessage(lang: "en" | "id", child: string, childEmail: string): string {
  return lang === "id"
    ? `Ma, Pa, aku mau lanjut belajar di NextScholar. Bisa tolong bayar paketnya di sini? ${PAY_LINK}?lang=id\nBayarnya pakai QRIS atau transfer bank. Nanti isi email akunku: ${childEmail}\nTerima kasih! ${child}`
    : `Hi, I'd like to keep learning on NextScholar. Could you pay for a plan here? ${PAY_LINK}\nYou can pay with QRIS or a bank transfer. Use my account email: ${childEmail}\nThank you! ${child}`;
}
