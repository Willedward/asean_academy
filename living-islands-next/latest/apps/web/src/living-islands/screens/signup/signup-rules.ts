/* Sign-up for the invite-only beta, parent first (phase 18, approved by Alvaro on 3 Nov 2026).
 * Pure rules, no React: invite state from a code, the age band from birth month and year, which consent toggles
 * are required, and the consent record. Indonesian law (UU PDP, PP Tunas) needs a parent's verified consent before
 * a child's data is stored, so the parent signs up first and the child is added after the consent screen.
 * In the app: POST /onboarding/accept-invitation takes `invitation_code` (William's onboarding); the consent record
 * and the child account are // NEW (backend still to build). */

import { MIN_AGE } from "../../billing/pay-rules";

/* ---------------- invites ---------------- */

export type InviteStatus = "active" | "expired" | "revoked";
export interface Invite {
  /** As printed in the invite email, e.g. "NS-7K2P-QX4M". */
  code: string;
  /** The email the invite was sent to (the parent's). */
  email: string;
  /** Last day the code works, "YYYY-MM-DD" (inclusive). */
  until: string;
  status: InviteStatus;
}
export type InviteState = "ok" | "empty" | "not-invited" | "expired" | "revoked" | "wrong-account";

/** Upper case, no spaces, and the dashes put back so "ns7k2pqx4m" matches "NS-7K2P-QX4M". */
export function normalizeCode(raw: string): string {
  const s = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (s.length !== 10 || !s.startsWith("NS")) return s;
  return `NS-${s.slice(2, 6)}-${s.slice(6)}`;
}

const sameEmail = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** What happens with this code for the person signed in as `email`, on `today`. */
export function inviteState(raw: string, email: string, invites: readonly Invite[], today: Date): InviteState {
  const code = normalizeCode(raw);
  if (!code) return "empty";
  const inv = invites.find((i) => i.code === code);
  if (!inv) return "not-invited";
  if (inv.status === "revoked") return "revoked";
  if (inv.status === "expired" || isoDay(today) > inv.until) return "expired";
  if (!sameEmail(inv.email, email)) return "wrong-account";
  return "ok";
}

/** "ibu.rahma@example.com" -> "i***a@gmail.com": enough to recognise, not enough to copy. */
export function maskEmail(email: string): string {
  const [user = "", host = ""] = email.split("@");
  if (!host) return email;
  const shown = user.length <= 2 ? (user[0] ?? "") + "***" : (user[0] ?? "") + "***" + user[user.length - 1];
  return `${shown}@${host}`;
}

export const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.trim());
export const isSixDigits = (s: string) => /^\d{6}$/.test(s.trim());
/** Optional WhatsApp number: empty, or an Indonesian or international number (08..., +62..., +65...). */
export const isWhatsApp = (s: string) => { const t = s.replace(/[\s-]/g, ""); return t === "" || /^(\+\d{8,15}|0\d{8,13})$/.test(t); };

/* ---------------- age ---------------- */

export type AgeBand = "under13" | "13to17" | "18plus" | "future";

/** Age in whole years from birth month (1 to 12) and year. The day isn't asked, so the birthday counts from the
 *  first of the month. `today` is passed in so tests and the app agree. */
export function ageFrom(month: number, year: number, today: Date): number {
  const m = today.getMonth() + 1;
  return today.getFullYear() - year - (m < month ? 1 : 0);
}

/** Under 13 and 13 to 17 both go through the parent-consent path; 18 and over gets a polite note. */
export function ageBand(month: number, year: number, today: Date): AgeBand {
  const y = today.getFullYear(), m = today.getMonth() + 1;
  if (year > y || (year === y && month > m)) return "future";
  const age = ageFrom(month, year, today);
  return age >= 18 ? "18plus" : age >= 13 ? "13to17" : "under13";
}
/** Younger than the pay form allows (MIN_AGE, 12): sign-up refuses the same children, so no family gets through
 *  sign-up and is then refused at payment (glitch check 25 Dec). */
export const tooYoung = (month: number, year: number, today: Date) => ageFrom(month, year, today) < MIN_AGE;
export const needsParentConsent = (b: AgeBand) => b === "under13" || b === "13to17";

/* ---------------- consent ---------------- */

export type ConsentKey = "learning" | "aiTutor" | "recordings" | "monthlyReport" | "marketing";
export type Choices = Record<ConsentKey, boolean>;
export interface ConsentItem { key: ConsentKey; required: boolean; defaultOn: boolean }

/** In screen order. Only learning data is required; every optional one starts off, so turning it on is the
 *  parent's own choice (marketing is always off unless they turn it on). */
export const CONSENTS: readonly ConsentItem[] = [
  { key: "learning", required: true, defaultOn: true },
  { key: "aiTutor", required: false, defaultOn: false },
  { key: "recordings", required: false, defaultOn: false },
  { key: "monthlyReport", required: false, defaultOn: false },
  { key: "marketing", required: false, defaultOn: false },
];
export const requiredConsents = (): ConsentKey[] => CONSENTS.filter((c) => c.required).map((c) => c.key);
export const defaultChoices = (): Choices => Object.fromEntries(CONSENTS.map((c) => [c.key, c.defaultOn])) as Choices;
export const missingRequired = (c: Choices): ConsentKey[] => requiredConsents().filter((k) => !c[k]);
/** A required toggle can't be turned off: the parent can only leave sign-up (or delete the account) instead. */
export function setChoice(c: Choices, key: ConsentKey, on: boolean): Choices {
  if (!on && CONSENTS.find((x) => x.key === key)?.required) return c;
  return { ...c, [key]: on };
}
export const changedKeys = (a: Choices, b: Choices): ConsentKey[] => CONSENTS.map((c) => c.key).filter((k) => a[k] !== b[k]);

/** Version of the privacy notice the parent saw (bump when the notice changes, and ask again). */
export const NOTICE_VERSION = "2026-11-v1"; // NEW

export interface ConsentRecord {
  id: string;
  /** Who agreed: the parent or guardian, signed in and verified. */
  by: { name: string; email: string; verifiedWith: "google" | "email-code" };
  /** The child it covers ("" before the child is added). */
  child: string;
  /** ISO time. */
  at: string;
  choices: Choices;
  noticeVersion: string;
  /** Language the parent read the screen in. */
  lang: "en" | "id";
  /** First sign-up, or a later change on the parent dashboard. */
  source: "signup" | "dashboard";
  /** Phase 22: the League switch, once the parent has chosen (undefined: not chosen yet; under 13 that means off). */
  league?: boolean;
}

export function buildConsentRecord(o: {
  by: ConsentRecord["by"]; child?: string; choices: Choices; at: Date; lang: "en" | "id"; source: ConsentRecord["source"]; seq?: number; league?: boolean | null;
}): ConsentRecord {
  const miss = missingRequired(o.choices);
  if (miss.length) throw new Error("Missing required consent: " + miss.join(", "));
  if (!o.by.name.trim() || !isEmail(o.by.email)) throw new Error("A consent record needs the parent's name and verified email");
  const at = o.at.toISOString();
  return {
    id: `cr-${at.slice(0, 10).replace(/-/g, "")}-${String(o.seq ?? 1).padStart(3, "0")}`,
    by: { ...o.by, name: o.by.name.trim(), email: o.by.email.trim().toLowerCase() },
    child: (o.child ?? "").trim(),
    at, choices: { ...o.choices }, noticeVersion: NOTICE_VERSION, lang: o.lang, source: o.source,
    ...(o.league === true || o.league === false ? { league: o.league } : {}),
  };
}

/* ---------------- the child's sign-in ---------------- */

export type ChildSignIn = "google" | "email" | "code";

/** A sign-in code the parent makes for the child: the first name and 4 digits, e.g. "DIMAS-4821". Same seed, same code. */
export function makeSignInCode(name: string, seed: number): string {
  const base = name.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 8) || "STUDENT";
  let h = (seed * 2654435761) >>> 0;
  for (const ch of base) h = (Math.imul(h ^ ch.charCodeAt(0), 16777619)) >>> 0;
  return `${base}-${String(1000 + (h % 9000))}`;
}
