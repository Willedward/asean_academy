"use client";

/* ------------------------------------------------------------------------------------------------
 * The interest page (prototype intmod.js, v20): the beta waitlist, the public page every Instagram post and WhatsApp
 * message points to (William's /register link, stage 2: waitlist). Brand layer (Figtree, calm teal and cream), phone
 * first, parents first, WhatsApp first. Short form: who is filling it in, parent's name, WhatsApp number, child's grade,
 * an optional "try the early version" tick, and the consent tick. Sign-up gift: a WhatsApp alert when MOE opens 2027
 * registration plus a one-page checklist. Parent-facing copy says "early version", never "beta" (owner, 8 Nov 2026).
 * English is the default language; the EN/ID switch sits in the header. English and Bahasa Indonesia.
 *
 * In the prototype this is a full web page shown in a reviewer frame (phone or computer) inside the app screen, with a
 * reviewer bar on top (screen, device, language) and notes beside the phone. Same here; the page scrolls in its frame.
 * Joining is pretend (a short wait, then the thanks screen); "+62 812 0000 0000" shows "already on the list".
 * Phase 21 (A105): "Try a 15-minute maths check" opens the short public check (no sign-in).
 * Rebuilt 5 Nov 2026 (plan: design/interest-page-plan-2026-11.md): the sections live in ./interest/sections.tsx and the
 * app pictures in ./interest/mockups.tsx; this file keeps the form, its states, the thanks screen and the privacy sheet.
 * The form now sits in the last section; every "Join" button scrolls to it.
 * Calm islands rebuild (1 Dec 2026, design/calm-islands-direction-2026-12.md): Fraunces headlines with one coral italic
 * word, cream and dark teal bands, tilted sticker artefacts in the hero, one teal "Join the list" button. The design
 * system lives in ./interest/calm-ui.tsx and the stickers in ./interest/stickers.tsx.
 * Version 4 below the hero (16 Dec 2026): ./interest/sections-v4.tsx and ./interest/landing-css.ts. The hero, the form, the
 * thanks screen and the privacy sheet did not change.
 * onAction targets: "sign-in" (then onClose), "short-check".
 * 25 Dec 2026: synced with William's PR 833 (feat/january-home) and the 24 Dec site audit fixes
 *   (design/site-audit-2026-12-24/00-fix-list.md): no "we just sent" line, no "alert the day MOE opens" offer,
 *   fixed Bahasa privacy sentence, one name for the join button. The mentor link and the "Can my child apply?"
 *   footer link were dropped with PR 833 (the old copy is in living-islands-next/_archive/).
 * Audit Batch 6 (2 Dec 2026):
 *   F-067  this file is the real page: <InterestPage lang onJoin onAction /> draws it full screen. The reviewer frame
 *          (dark bar, Screen / Device / Language switches, phone or computer frame, notes) is preview-only, in
 *          preview/interest-preview.tsx (InterestPreview). Both draw from InterestCore (the useInterest() logic plus a frame).
 *   F-023  // NEW: joining goes through `onJoin(req: WaitlistRequest): Promise<WaitlistResult>` (api-types.ts), a typed
 *          proposal for William (decision 6). Without onJoin the page keeps the pretend timer. The request carries
 *          consentVersion, consentAt, lang and a honeypot field; a failed send shows "Could not send" and keeps the
 *          answers. Sample numbers: "+62 812 0000 0000" is already on the list, "+62 812 9999 9999" fails to send.
 * ---------------------------------------------------------------------------------------------- */
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import type { WaitlistGrade, WaitlistRequest, WaitlistResult } from "../../api-types";

import { useStill } from "../../lib/viewport";
import { NsLogo } from "../../components/ns-logo";
import { ThanksScene } from "./interest/hero-scene";
import { Hero, PH } from "./interest/sections";
import { BelowHero, FooterV4 } from "./interest/sections-v4";
import { Arrow, CTA, FOCUS, SERIF, SURFACES, TickIcon, V, btn } from "./interest/calm-ui";
import { LANDING_DARK_CSS } from "./interest/landing-dark";
import { PV_SCROLL, PvToast, StageLayer, pvStage, useInsideMain, usePvCompact } from "./stage-layer";

export type InterestState = "page" | "errors" | "joined" | "already" | "full";
export type Lang = "en" | "id";
export type Dev = "phone" | "desk";
type Errs = Partial<Record<"name" | "wa" | "grade" | "ok", string>>;

/* English names the Singapore level first, then the Indonesian grade parents know (fix F-107).
 * Secondary 3 entry is for SMP kelas 8 or 9 (16 Dec 2026). The waitlist has no "smp9" code yet (the API and the
 * database check allow sd5 to smp8 and other), so kelas 9 shares the "other" option until that code is added. */
const GRADES: [string, string, string][] = [["sd5", "Primary 5 (SD kelas 5)", "SD kelas 5"], ["sd6", "Primary 6 (SD kelas 6)", "SD kelas 6"], ["smp7", "Secondary 1 (SMP kelas 7)", "SMP kelas 7"], ["smp8", "Secondary 2 (SMP kelas 8)", "SMP kelas 8"], ["other", "Secondary 3 (SMP kelas 9), or something else", "SMP kelas 9, atau lainnya"]];
const ALREADY_NUMBER = "+6281200000000"; // NEW: sample until the API has it (a number already on the list)
const FAIL_NUMBER = "+6281299999999"; // NEW: sample only: the pretend send fails, to show "Could not send"
/** The privacy notice version the consent box agrees to: its "Updated" date. Change it whenever the notice changes.
 *  // NEW: William stores it with each sign-up (F-023). */
/** Bumped 25 Dec 2026: the "Why" line no longer promises an alert the day MOE opens applications. */
export const CONSENT_VERSION = "2026-12-25";
const SAMPLE_JOINED = { name: "Ibu Rahma", wa: "+62 812 3456 7890" }; // NEW: sample until the API has it
const DRAFT_KEY = "ns-interest-draft"; // half-typed answers for this tab (never the consent tick)
type Draft = { who: "parent" | "student"; name: string; wa: string; grade: string; early: boolean };
function readDraft(): Partial<Draft> { try { const v = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || "{}"); return v && typeof v === "object" ? v : {}; } catch { return {}; } }
function writeDraft(d: Draft) { try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify(d)); } catch { /* storage blocked: the form still works */ } }
function clearDraft() { try { sessionStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ } }
const HONORIFICS = /^(ibu|bu|bapak|pak|mama|papa|bunda|ayah|mr|mrs|ms)\.?$/i;
/** The first name for the greeting, skipping a leading honorific ("Ibu Rahma" gives "Rahma"). */
export function firstName(full: string): string { const w = full.trim().split(/\s+/).filter(Boolean); while (w.length > 1 && HONORIFICS.test(w[0]!)) w.shift(); return w[0] && !HONORIFICS.test(w[0]) ? w[0] : ""; }
/** Indonesian numbers: +62, then 9 to 12 digits starting with 8. Other countries: + and 9 to 15 digits. */
export function waOk(v: string): boolean { const d = toWa(v); return d.startsWith("+62") ? /^\+628\d{8,11}$/.test(d) : /^\+\d{9,15}$/.test(d); }

/** Turns what a parent types into +country digits (fix F-030): 08... and 62... become +62; a leading 00 counts as +;
 *  a 0 typed right after +62 ("+62 0812...", "0062 0812...") is dropped; a bare mobile starting with 8 (9 to 12
 *  digits, "812 3456 7890") gets +62. */
export function toWa(v: string): string {
  let d = String(v).replace(/[^\d+]/g, "");
  if (/^00/.test(d)) d = "+" + d.slice(2);
  else if (/^0/.test(d)) d = "+62" + d.slice(1);
  else if (/^62/.test(d)) d = "+" + d;
  else if (/^8\d{8,11}$/.test(d)) d = "+62" + d;
  if (/^\+620/.test(d)) d = "+62" + d.slice(4);
  return d;
}
/** Why a number fails (fix F-031), or "" when it is fine. */
export function waProblem(v: string): "" | "empty" | "short" | "long" | "start" {
  if (!String(v).trim()) return "empty";
  if (waOk(v)) return "";
  const d = toWa(v);
  if (!d.startsWith("+")) return "start";
  if (d.startsWith("+62")) { if (!/^\+628/.test(d)) return "start"; return d.length < 12 ? "short" : "long"; }
  return d.length < 10 ? "short" : "long";
}
/** The number for the thanks screen, grouped and hidden in the middle: "+62 812 •••• 890" (fix F-073). */
export function maskWa(v: string): { shown: string; last: string } {
  const d = toWa(v), last = d.slice(-3);
  if (d.length <= 7) return { shown: d, last };
  return { shown: (d.startsWith("+62") ? `+62 ${d.slice(3, 6)}` : `+${d.slice(1, 1 + ccLength(d.slice(1)))}`) + " •••• " + last, last };
}
/** How many digits the country code has (ITU zones): +1 and +7 one, the common two-digit ones (+65 Singapore, +60
 *  Malaysia, +44 ...) two, the rest three. Other countries used to show a digit of the number ("+659 •••• 567"). */
const ccLength = (d: string) => (/^[17]/.test(d) ? 1 : /^(2[07]|3[0-469]|4[013-9]|5[1-8]|6[0-6]|8[1246]|9[0-58])/.test(d) ? 2 : 3);

/** The page's main landmark. Inside the preview the app box already is the <main>, so this is a plain div there;
 *  standalone it is the main (fix F-082). A div with a role, so switching never remounts the page. */
function PageMain({ className, children }: { className: string; children: ReactNode }) {
  return <div role={useInsideMain() ? undefined : "main"} className={className}>{children}</div>;
}

function Logo() {
  return <NsLogo className="mr-auto text-[17px] in-[.in-desk]:text-[18px]" />;
}

/* ---------------- Tailwind class bundles ----------------
 * They replace the prototype's .in* classes (pages.css). Rules for one kind of child (".insec p") are written as
 * `[&_p]:` on the parent, the computer rules (".in-desk .inhero") as `in-[.in-desk]:` (the stage carries in-desk).
 * Like the prototype, the parent rules win over a child's own class: a paragraph in the hero or a section is 16px,
 * a title straight inside a card is 16px. */
/* The form, header, thanks screen and privacy sheet take every UI part (brand buttons, focus ring, tick, placeholder
 * chip, CTA, Arrow, SERIF) from ./interest/calm-ui, the landing page's one kit (F-017).
 * Brand layer only: Figtree for text, Fraunces (SERIF) for titles. */
const MAIN_FX = "mx-auto box-border flex flex-col px-4 pt-10 pb-12 animate-[li-pvfade_.35s_ease_both] motion-reduce:animate-none in-[.in-desk]:px-10 in-[.in-desk]:py-16";
const FIELD = `[&_:is(input,select)]:box-border [&_:is(input,select)]:h-12 [&_:is(input,select)]:w-full [&_:is(input,select)]:rounded-[12px] [&_:is(input,select)]:border [&_:is(input,select)]:border-[#7f9292] [&_:is(input,select)]:bg-white [&_:is(input,select)]:px-4 [&_:is(input,select)]:font-[Figtree,sans-serif] [&_:is(input,select)]:text-[16px] [&_:is(input,select)]:leading-[normal] [&_:is(input,select)]:text-[#0f3d40] [&_:is(input,select)]:transition-[border-color,box-shadow] [&_:is(input,select)]:scroll-mt-24 [&_:is(input,select)]:duration-150 [&_:is(input,select):hover]:border-[#4e6667] [&_:is(input,select):focus]:border-[#1b7f88] [&_:is(input,select):focus]:outline-2 [&_:is(input,select):focus]:outline-offset-2 [&_:is(input,select):focus]:outline-[#0f3d40] [&_select]:cursor-pointer [&_select]:appearance-none [&_select]:bg-[url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20'%3E%3Cpath d='M5 8l5 5 5-5' fill='none' stroke='%234e6667' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E")] [&_select]:bg-[length:20px_20px] [&_select]:bg-[position:right_14px_center] [&_select]:bg-no-repeat [&_select]:pr-11`;
const FLD = `flex flex-col gap-1.5 [&_label]:text-[15px] [&_label]:font-semibold ${FIELD}`;
const C = {
  head: "sticky top-0 z-[3] border-b border-[#e4e1d8] bg-[#fffaf0] [&>div]:mx-auto [&>div]:flex [&>div]:h-16 [&>div]:w-full [&>div]:max-w-[1120px] [&>div]:items-center [&>div]:gap-1 [&>div]:px-4 max-[350px]:[&>div]:px-2 in-[.in-desk]:[&>div]:gap-3 in-[.in-desk]:[&>div]:h-[72px] in-[.in-desk]:[&>div]:px-10",
  langTrack: "inline-flex h-12 items-center rounded-full border border-[#7f9292] bg-white p-1",
  langBtn: `h-10 min-w-10 cursor-pointer rounded-full px-1.5 in-[.in-desk]:min-w-11 in-[.in-desk]:px-2 font-[Figtree,sans-serif] text-[13px] font-bold text-[#0f3d40] transition-colors duration-150 aria-pressed:bg-[#0f3d40] aria-pressed:text-white ${FOCUS}`,
  link: `cursor-pointer bg-transparent p-0 font-semibold text-[#176f77] underline decoration-[#176f77]/40 underline-offset-4 hover:decoration-[#176f77] ${FOCUS}`,
  /* narrow phones (360 px): Sign in lives in the footer, so the header fits */
  sign: `inline-flex max-[385px]:hidden h-11 shrink-0 cursor-pointer items-center whitespace-nowrap bg-transparent px-1 text-[14px] font-medium text-[#4e6667] underline underline-offset-4 decoration-[#4e6667]/40 hover:text-[#0f3d40] hover:decoration-[#0f3d40] in-[.in-desk]:px-2 in-[.in-desk]:no-underline in-[.in-desk]:hover:underline ${FOCUS}`,
  thx: `${MAIN_FX} max-w-[560px] items-stretch gap-5 [&>p]:m-0 [&>p]:text-[16px] [&>p]:leading-[1.6] [&>p]:text-[#4e6667]`,
  thxH1: `m-0 ${SERIF} text-[34px] leading-[1.08] [font-weight:560] tracking-[-0.02em] text-balance in-[.in-desk]:text-[44px]`,
  form: "flex flex-col gap-4 [&_p]:m-0",
  h3: `block ${SERIF} text-[26px] leading-[1.1] [font-weight:560] tracking-[-0.015em] in-[.in-desk]:text-[30px]`,
  small: "text-[14px] leading-[1.45] text-[#4e6667]",
  who: "m-0 border-0 p-0 [&_legend]:mb-1.5 [&_legend]:p-0 [&_legend]:text-[15px] [&_legend]:font-semibold",
  seg: "grid grid-cols-2 gap-2",
  segOpt: `relative flex h-12 cursor-pointer items-center justify-center gap-2 rounded-[12px] border border-[#7f9292] bg-white text-[15px] font-semibold text-[#0f3d40] transition-colors duration-150 hover:border-[#4e6667] has-[:checked]:border-[#1b7f88] has-[:checked]:shadow-[inset_0_0_0_1px_#1b7f88] has-[:checked]:bg-[#e6f0ef] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[#0f3d40] [&_input]:absolute [&_input]:opacity-0 [&_svg]:hidden has-[:checked]:[&_svg]:block`,
  fld: FLD,
  fldBad: `${FLD} [&_:is(input,select)]:border-[#a3291d] [&_:is(input,select)]:shadow-[inset_0_0_0_1px_#a3291d] [&_:is(input,select):hover]:border-[#a3291d] [&_:is(input,select):focus]:border-[#a3291d]`,
  hint: "text-[13px] text-[#4e6667]",
  err: "text-[14px] font-semibold text-[#a3291d]",
  chk: "grid min-h-11 grid-cols-[24px_1fr] items-start gap-3 py-1 text-[15px] leading-[1.5] [&_input]:mt-0.5 [&_input]:h-6 [&_input]:w-6 [&_input]:cursor-pointer [&_input]:accent-[#1b7f88]",
  btn: btn("main"),
  btnBig: `${CTA} w-full`,
  btnGhost: btn("secondary"),
  rowSp: "flex flex-nowrap items-center justify-between gap-2",
};

/** The page's skin inside its scroll box: cream, Figtree, ink, and the themed selection, caret and scrollbar. */
export const PAGE_SKIN = `${SURFACES} bg-[#fffaf0] font-[Figtree,system-ui,sans-serif] font-normal text-[#0f3d40]`;

export interface InterestOptions {
  /** A sample state to show (preview only; the real page always starts on "page"). Changing it re-applies it. */
  state?: InterestState;
  lang?: Lang;
  /** "phone" draws the phone layout (and the slim join bar), "desk" the computer one. */
  dev: Dev;
  /** true on a real phone or tablet */
  compact: boolean;
  /** Sends a sign-up. Missing: the pretend timer (sample numbers above). // NEW: William's waitlist route (F-023) */
  onJoin?: (req: WaitlistRequest) => Promise<WaitlistResult>;
  onAction?: (t: string) => string | void;
  /** Escape and Sign in close the page (preview layers). The real page has nothing to close. */
  onClose?: () => void;
  /** Called after a sample state is applied (the preview moves focus to its Close button). */
  onOpened?: () => void;
}

/** Which reviewer note fits what the page shows now. */
export type InterestView = "page" | "thanks" | "error" | "closed" | "privacy";

/** Everything the interest page does: the form and its checks, joining, the thanks screen, the privacy sheet, the
 *  phone join bar. InterestPage (the real page) and InterestPreview (the reviewer frame) only place the parts,
 *  through InterestCore's `frame`. */
function useInterest({ state = "page", lang: lang0 = "en", dev, compact, onJoin, onAction, onClose, onOpened }: InterestOptions) {
  const [lang, setLang] = useState<Lang>(lang0);
  const scroll = useRef<HTMLDivElement | null>(null);
  /* the frame puts this on the page's scroll box (a callback ref, so the hook keeps the box to itself) */
  const scrollRef = useCallback((el: HTMLDivElement | null) => { scroll.current = el; }, []);
  const still = useStill();
  const [scr, setScr] = useState<"page" | "thanks">("page");
  const [draft0] = useState(readDraft);
  const [who, setWho] = useState<"parent" | "student">(draft0.who === "student" ? "student" : "parent");
  const [name, setName] = useState(typeof draft0.name === "string" ? draft0.name : "");
  const [wa, setWa] = useState(typeof draft0.wa === "string" ? draft0.wa : "");
  const [grade, setGrade] = useState(typeof draft0.grade === "string" ? draft0.grade : "");
  const [early, setEarly] = useState(draft0.early === true);
  const [ok, setOk] = useState(false);
  const [err, setErr] = useState<Errs>({});
  const [sending, setSending] = useState(false);
  const [bar, setBar] = useState(false);
  const [closed, setClosed] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [sheetOut, setSheetOut] = useState(false); // the privacy sheet is playing its exit
  const [already, setAlready] = useState(false);
  const [toast, setToast] = useState("");
  const [sendErr, setSendErr] = useState(false); // the last send failed: "Could not send" (F-023)
  const [fullAtJoin, setFullAtJoin] = useState(false); // joined, but the early version's group was full
  const [trap, setTrap] = useState(""); // honeypot: people never see or fill it
  const nameIn = useRef<HTMLInputElement>(null);
  const formBox = useRef<HTMLDivElement>(null);
  const sheetBox = useRef<HTMLDivElement>(null);
  const sheetClose = useRef<HTMLButtonElement>(null);
  const sheetFrom = useRef<HTMLElement | null>(null);
  const heroBox = useRef<HTMLDivElement>(null);
  const thxH1 = useRef<HTMLHeadingElement>(null);
  const focusBad = useRef(false);
  const focusThanks = useRef(false);
  /* true while the fields hold the reviewer bar's sample answers: those never go into the visitor's draft (F-076) */
  const sample = useRef(false);
  /* every pending timer, cleared when the page closes (F-076) */
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = (fn: () => void, ms: number) => { const id = setTimeout(() => { timers.current = timers.current.filter((x) => x !== id); fn(); }, ms); timers.current.push(id); };
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; timers.current.forEach(clearTimeout); timers.current = []; }; }, []);
  /* the visitor typed: from now on the answers are theirs, so they are kept for this tab */
  const typed = <T,>(set: (v: T) => void) => (v: T) => { sample.current = false; set(v); };

  const t = (en: string, id: string) => (lang === "id" ? id : en);
  const validate = (l: Lang = lang, v = { name, wa, grade, ok }, w = who): Errs => {
    const tt = (en: string, id: string) => (l === "id" ? id : en);
    const e: Errs = {};
    if (!v.name.trim()) e.name = w === "student" ? tt("Add your parent's name.", "Isi nama orang tuamu.") : tt("Add your name.", "Isi nama Anda.");
    const ex = tt(" For example 0812 3456 7890.", " Contoh: 0812 3456 7890.");
    const wp = waProblem(v.wa);
    if (wp === "empty") e.wa = (w === "student" ? tt("Add your parent's WhatsApp number.", "Isi nomor WhatsApp orang tuamu.") : tt("Add your WhatsApp number.", "Isi nomor WhatsApp Anda.")) + ex;
    else if (wp === "short") e.wa = tt("This number is too short. Add the rest of the digits.", "Nomor ini terlalu pendek. Tambahkan sisa angkanya.") + ex;
    else if (wp === "long") e.wa = tt("This number is too long. Check the digits.", "Nomor ini terlalu panjang. Periksa lagi angkanya.") + ex;
    else if (wp === "start") e.wa = tt("Indonesian numbers start with 08 or +62.", "Nomor Indonesia diawali 08 atau +62.") + ex;
    if (!v.grade) e.grade = w === "student" ? tt("Pick your grade.", "Pilih kelasmu.") : tt("Pick your child's grade.", "Pilih kelas anak.");
    if (!v.ok) e.ok = tt("Tick the consent box to join.", "Centang kotak persetujuan untuk bergabung.");
    return e;
  };

  /* the reviewer bar's "Screen" buttons (prototype inOpen) */
  const open = (s: InterestState, l: Lang = lang) => {
    setPrivacy(false); setSheetOut(false); setSending(false); setSendErr(false); setFullAtJoin(false);
    if (s === "page") { setScr("page"); setErr({}); setClosed(false); }
    else if (s === "errors") { const v = { name: "", wa: "0812 345", grade: "", ok: false }; sample.current = true; setScr("page"); setClosed(false); setName(v.name); setWa(v.wa); setGrade(v.grade); setOk(v.ok); setErr(validate(l, v)); }
    else if (s === "joined" || s === "already") { if (!name || !wa || s === "joined") sample.current = true; if (!name) setName(SAMPLE_JOINED.name); if (!wa) setWa(SAMPLE_JOINED.wa); if (s === "joined") setEarly(true); setScr("thanks"); setAlready(s === "already"); }
    else { setScr("page"); setClosed(true); setErr({}); }
    if (scroll.current) scroll.current.scrollTop = 0;
    if (s === "errors" || s === "full") later(() => formBox.current?.scrollIntoView({ block: "start" }), 0);
  };
  useEffect(() => { open(state, lang0); onOpened?.(); }, [state, lang0]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!toast) return; const x = setTimeout(() => setToast(""), 2600); return () => clearTimeout(x); }, [toast]);
  useEffect(() => {
    if (!focusBad.current) return; focusBad.current = false;
    scroll.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [err]);
  /* after a real join, the new heading takes focus so screen readers hear it */
  useEffect(() => { if (scr === "thanks" && focusThanks.current) { focusThanks.current = false; thxH1.current?.focus({ preventScroll: true }); } }, [scr]);
  /* keep half-typed answers for this tab (not the consent tick) */
  useEffect(() => { if (scr === "page" && !sample.current) writeDraft({ who, name, wa, grade, early }); }, [who, name, wa, grade, early, scr]);
  /* phone: a slim join bar once the hero has scrolled away, hidden while the form is on screen */
  useEffect(() => {
    const root = scroll.current, hero = heroBox.current, f = formBox.current;
    if (scr !== "page" || dev !== "phone" || !root || !hero || !f || typeof IntersectionObserver === "undefined") { setBar(false); return; }
    /* shown between the hero and the form: hidden while the form is on screen, and once the reader has passed it */
    let heroIn = true, formIn = false, formPassed = false;
    const io = new IntersectionObserver((es) => {
      for (const e of es) {
        if (e.target === hero) heroIn = e.isIntersecting;
        else { formIn = e.isIntersecting; formPassed = !e.isIntersecting && !!e.rootBounds && e.boundingClientRect.top < e.rootBounds.top; }
      }
      setBar(!heroIn && !formIn && !formPassed);
    }, { root, threshold: 0 });
    io.observe(hero); io.observe(f);
    return () => io.disconnect();
  }, [scr, dev, compact]);

  /* the sticky header and the phone join bar never hide the field or link that has focus (F-026, F-106) */
  useEffect(() => {
    const el = scroll.current; if (!el) return;
    el.style.scrollPaddingTop = scr === "page" ? "88px" : "";
    el.style.scrollPaddingBottom = bar ? "80px" : "";
    /* 20 Dec 2026: no bottom padding for the bar. A sticky element stops at the scroll box's padding edge, so the
       old 72px padding lifted the bar 72px off the bottom with text showing under it. The bar is hidden by the end
       of the page anyway (it hides once the form is reached). */
  }, [bar, scr, compact]);

  /* privacy sheet: focus moves in when it opens, Tab stays inside, focus goes back when it closes */
  useEffect(() => {
    if (privacy) { sheetFrom.current = document.activeElement as HTMLElement | null; sheetClose.current?.focus(); }
    else sheetFrom.current?.focus?.({ preventScroll: true });
  }, [privacy]);
  const trapTab = (e: React.KeyboardEvent) => {
    if (e.key !== "Tab" || !sheetBox.current) return;
    const f = [...sheetBox.current.querySelectorAll<HTMLElement>("button, a[href], input, select, textarea")];
    if (!f.length) return;
    const first = f[0]!, last = f[f.length - 1]!;
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };

  /* the sheet slides out first, then unmounts; under reduced motion it goes at once (F-039) */
  const closeSheet = () => { if (still) { setPrivacy(false); return; } setSheetOut(true); later(() => { setPrivacy(false); setSheetOut(false); }, 160); };
  const openSheet = () => { setSheetOut(false); setPrivacy(true); };

  /* the pretend send, used while there is no onJoin: a short wait, then the sample answers */
  const pretendJoin = (req: WaitlistRequest) => new Promise<WaitlistResult>((done) => later(() => done(
    req.whatsapp === ALREADY_NUMBER ? { status: "already" } : req.whatsapp === FAIL_NUMBER ? { status: "error", reason: "network" } : { status: "joined" },
  ), still ? 0 : 900));
  const join = () => {
    if (sending) return; // the button stays focusable while joining (aria-disabled), so a second press does nothing
    const e = validate(); setErr(e);
    if (Object.keys(e).length) { focusBad.current = true; return; }
    setSending(true); setSendErr(false);
    /* // NEW (F-023): the payload William's route receives; see WaitlistRequest in api-types.ts */
    const req: WaitlistRequest = { who, name: name.trim(), whatsapp: toWa(wa), grade: grade as WaitlistGrade, early, consentVersion: CONSENT_VERSION, consentAt: new Date().toISOString(), lang, website: trap };
    let sent: Promise<WaitlistResult>;
    try { sent = (onJoin ?? pretendJoin)(req); } catch { sent = Promise.resolve({ status: "error", reason: "network" }); }
    sent.catch((): WaitlistResult => ({ status: "error", reason: "network" })).then((res) => {
      if (!alive.current) return;
      setSending(false);
      /* nothing was saved: say so, keep every answer, and leave focus on the button so a second press retries */
      if (res.status === "error") { setSendErr(true); return; }
      clearDraft(); focusThanks.current = true; setScr("thanks"); setAlready(res.status === "already"); setFullAtJoin(res.status === "full");
      if (scroll.current) scroll.current.scrollTop = 0;
    });
  };
  const changeLang = (l: Lang) => { setLang(l); if (Object.keys(err).length) setErr(validate(l)); };
  const changeWho = (w: "parent" | "student") => { sample.current = false; setWho(w); if (err.name || err.wa || err.grade) setErr(validate(lang, { name, wa, grade, ok }, w)); };

  const cur: "page" | "errors" | "joined" | "already" | "full" = scr === "thanks" ? (already ? "already" : "joined") : closed ? "full" : Object.keys(err).length ? "errors" : "page";
  const view: InterestView = privacy ? "privacy" : cur === "already" || cur === "joined" ? "thanks" : cur === "errors" ? "error" : cur === "full" ? "closed" : "page";

  const langSwitch = (
    <span className={C.langTrack} role="group" aria-label={t("Language", "Bahasa")}>
      <button type="button" className={C.langBtn} aria-pressed={lang === "en"} onClick={() => changeLang("en")}>EN</button>
      <button type="button" className={C.langBtn} aria-pressed={lang === "id"} onClick={() => changeLang("id")}>ID</button>
    </span>
  );

  /* the error sits right under its field; a hint comes after it */
  const field = (id: string, label: string, inner: ReactNode, e?: string, hint?: string) => (
    <div className={e ? C.fldBad : C.fld}>
      <label htmlFor={id}>{label}</label>{inner}
      {e && <span className={C.err} id={`${id}Err`}>{e}</span>}
      {hint && <span className={C.hint} id={`${id}Hint`}>{hint}</span>}
    </div>
  );
  const desc = (id: string, e?: string, hint?: boolean) => [e && `${id}Err`, hint && `${id}Hint`].filter(Boolean).join(" ") || undefined;
  /* glitch check 25 Dec: scroll only the page's own scroller; scrollIntoView also moved the window around it (in the
   * preview the frame header slid under the Demo bar) */
  const scrollInside = (el: HTMLElement | null | undefined, block: "start" | "center") => {
    const sc = scroll.current, behavior = still ? "auto" : "smooth";
    if (!el) return;
    if (!sc || sc.scrollHeight <= sc.clientHeight) return el.scrollIntoView({ block, behavior });
    /* the preview draws the page scaled, so screen pixels are turned back into the scroller's own */
    const r = el.getBoundingClientRect(), box = sc.getBoundingClientRect(), k = box.height / (sc.offsetHeight || box.height) || 1;
    sc.scrollTo({ top: sc.scrollTop + (r.top - box.top - (block === "center" ? (box.height - r.height) / 2 : 0)) / k - (parseFloat(getComputedStyle(el).scrollMarginTop) || 0), behavior });
  };
  const goTo = (id: string) => (ev: React.MouseEvent) => { ev.preventDefault(); const el = scroll.current?.querySelector<HTMLElement>(`#${id}`); scrollInside(el, "center"); el?.focus({ preventScroll: true }); };

  const st = who === "student";
  const formFields = (
    <>
      {Object.keys(err).length > 0 && (
        <div className="flex flex-col gap-2 rounded-[12px] border-2 border-[#a3291d] bg-[#fdecea] p-4" role="alert">
          <b className="text-[15px] font-bold text-[#7d1f16]">{Object.keys(err).length > 1 ? t("A few things to fix:", "Ada beberapa yang perlu diperbaiki:") : t("One thing to fix:", "Satu hal yang perlu diperbaiki:")}</b>
          <ul className="m-0 flex list-disc flex-col gap-1 pl-5 text-[15px] leading-[1.45] marker:text-[#a3291d]">
            {([["name", "inName"], ["wa", "inWa"], ["grade", "inGrade"], ["ok", "inOk"]] as const).filter(([k]) => err[k]).map(([k, id]) => (
              <li key={k}><a href={`#${id}`} onClick={goTo(id)} className={`font-semibold text-[#7d1f16] underline decoration-[#a3291d]/50 underline-offset-4 hover:decoration-[#a3291d] ${FOCUS}`}>{err[k]}</a></li>
            ))}
          </ul>
        </div>
      )}
      <fieldset className={C.who}>
        <legend>{t("Who's filling this in?", "Siapa yang mengisi?")}</legend>
        <div className={C.seg} role="radiogroup">
          {([["parent", t("I'm a parent", "Saya orang tua")], ["student", t("I'm a student", "Saya siswa")]] as const).map(([v, l]) => (
            <label key={v} className={C.segOpt}><input type="radio" name="inWho" value={v} checked={who === v} onChange={() => changeWho(v)} /><TickIcon />{l}</label>
          ))}
        </div>
      </fieldset>
      {st && <p className="rounded-[10px] bg-[#fdf1de] px-[10px] py-2">{t("We'll message your parent, not you. Ask them first.", "Kami akan menghubungi orang tuamu, bukan kamu. Tanyakan dulu ke mereka.")}</p>}
      {field("inName", st ? t("Your parent's name", "Nama orang tuamu") : t("Your name", "Nama Anda"),
        <input ref={nameIn} id="inName" name="name" type="text" autoComplete="name" maxLength={80} required aria-required="true" value={name} onChange={(e) => typed(setName)(e.target.value)} aria-describedby={desc("inName", err.name)} aria-invalid={!!err.name} />, err.name)}
      {field("inWa", st ? t("Your parent's WhatsApp number", "Nomor WhatsApp orang tuamu") : t("WhatsApp number", "Nomor WhatsApp"),
        <input id="inWa" name="whatsapp" type="tel" inputMode="tel" autoComplete="tel" required aria-required="true" placeholder="+62 812 3456 7890" value={wa} onChange={(e) => typed(setWa)(e.target.value)} aria-describedby={desc("inWa", err.wa, true)} aria-invalid={!!err.wa} />,
        err.wa, t("We send the alert and updates here.", "Pengingat dan kabar terbaru kami kirim ke sini."))}
      {field("inGrade", st ? t("Your grade now", "Kelasmu sekarang") : t("Child's grade now", "Kelas anak sekarang"),
        <select id="inGrade" name="grade" required aria-required="true" value={grade} onChange={(e) => typed(setGrade)(e.target.value)} aria-describedby={desc("inGrade", err.grade)} aria-invalid={!!err.grade}>
          <option value="">{t("Choose", "Pilih")}</option>
          {GRADES.map((g) => <option key={g[0]} value={g[0]}>{lang === "id" ? g[2] : g[1]}</option>)}
        </select>, err.grade)}
      <div className={`${C.chk} gap-y-1`}>
        <input id="inEarly" name="early" type="checkbox" checked={early} onChange={(e) => typed(setEarly)(e.target.checked)} aria-describedby="inEarlyHint" />
        <label htmlFor="inEarly" className="font-semibold">{t("I'd like to try the early version (free, small groups)", "Saya ingin mencoba versi awal (gratis, kelompok kecil)")} <span className="font-normal text-[#4e6667]">{t("(optional)", "(opsional)")}</span></label>
        <span className="col-start-2 text-[14px] leading-[1.45] text-[#4e6667]" id="inEarlyHint">{t("An early, free version of NextScholar for small groups of families. We'll WhatsApp you when there's a place.", "Versi awal NextScholar, gratis, untuk kelompok kecil keluarga. Kami kabari lewat WhatsApp saat ada tempat.")}</span>
      </div>
      <div className={`${C.chk}${err.ok ? " rounded-[12px] bg-[#fdecea] p-2" : ""}`}>
        <input id="inOk" name="consent" type="checkbox" required aria-required="true" checked={ok} onChange={(e) => setOk(e.target.checked)} aria-invalid={!!err.ok} aria-describedby={[err.ok && "inOkErr", "inPrivacy"].filter(Boolean).join(" ")} />
        {/* the label holds text only; the privacy button sits on its own line below and describes the box (F-035) */}
        <label htmlFor="inOk">{t("I'm a parent, or I'm a student and my parent knows and agrees. I've read the privacy notice.", "Saya orang tua, atau saya siswa dan orang tua saya tahu dan setuju. Saya sudah membaca pemberitahuan privasi.")}</label>
        {err.ok && <span className={`${C.err} col-start-2`} id="inOkErr">{err.ok}</span>}
        <button type="button" id="inPrivacy" className={`${C.link} col-start-2 inline-flex min-h-11 items-center justify-self-start text-left text-[15px]`} onClick={openSheet}>{t("Read the privacy notice", "Baca pemberitahuan privasi")}</button>
      </div>
      {/* // NEW (F-023): honeypot. Hidden from people and screen readers, skipped by Tab; bots fill it in. Sent as
          `website`; the server drops the request when it is not empty. */}
      <div aria-hidden="true" className="absolute -left-[10000px] top-0 h-px w-px overflow-hidden">
        <label htmlFor="inWebsite">Website</label>
        <input id="inWebsite" name="website" type="text" tabIndex={-1} autoComplete="off" value={trap} onChange={(e) => setTrap(e.target.value)} />
      </div>
      {/* // NEW (F-023): the send failed (no network, server error). Nothing was saved; the answers stay. */}
      {sendErr && (
        <p role="alert" className="rounded-[12px] border-2 border-[#a3291d] bg-[#fdecea] p-3 text-[15px] leading-[1.45] font-semibold text-[#7d1f16]">
          {t("Could not send. Check your internet connection, then press Join the list again.", "Gagal mengirim. Periksa koneksi internet Anda, lalu tekan Gabung daftar tunggu lagi.")}
        </p>
      )}
      {/* while joining the button keeps focus (aria-disabled, not disabled) and the live line says what is happening (F-034) */}
      <button type="submit" className={`${C.btnBig} aria-disabled:cursor-progress`} aria-disabled={sending || undefined}>
        {sending ? <><span className="h-4 w-4 rounded-full border-[3px] border-[rgba(251,250,247,.4)] border-t-[#fbfaf7] animate-[li-pvspin_.8s_linear_infinite] motion-reduce:animate-none" aria-hidden="true" />{t("Joining…", "Mendaftar…")}</> : <>{t("Join the list", "Gabung daftar tunggu")}<Arrow /></>}
      </button>
      <span className="sr-only" role="status" aria-live="polite">{sending ? t("Joining…", "Mendaftar…") : ""}</span>
      <span className="text-center text-[14px] leading-[1.45] text-[#4e6667]">{t("We only use this for the alert and a few updates about the early version on WhatsApp. Reply STOP any time.", "Kami hanya memakai ini untuk pengingat dan beberapa kabar tentang versi awal lewat WhatsApp. Balas STOP kapan saja.")}</span>
    </>
  );

  /* a real form: Enter in a field joins, autofill and a later real submit work (F-032); our own checks, not the browser's */
  const onSubmit = (e: React.FormEvent) => { e.preventDefault(); join(); };
  const form = closed ? (
    <form className={C.form} id="inForm" noValidate onSubmit={onSubmit} aria-label={t("Join the list", "Gabung daftar tunggu")}>
      <b className={C.h3}>{t("The first group is full", "Grup pertama sudah penuh")}</b>
      <p className="text-[16px] leading-[1.55] text-[#4e6667]">{t("Invites for the first group of the early version have gone out. Join anyway and we'll WhatsApp you when MOE opens 2027 registration, and when the next group opens.", "Undangan untuk grup pertama versi awal sudah dikirim. Tetap daftar, dan kami akan mengirim WhatsApp saat MOE membuka pendaftaran 2027, dan saat grup berikutnya dibuka.")}</p>
      <span className={C.small}>{t("Every field is needed unless it says optional.", "Semua wajib diisi, kecuali yang bertanda opsional.")}</span>
      {formFields}
    </form>
  ) : (
    <form className={C.form} id="inForm" noValidate onSubmit={onSubmit} aria-labelledby="inFormTitle">
      <div className="flex flex-col gap-[2px]"><b className={C.h3} id="inFormTitle">{t("Join the waiting list", "Gabung daftar tunggu")}</b><span className={C.small}>{t("Free. Takes about 30 seconds. Every field is needed unless it says optional.", "Gratis. Sekitar 30 detik. Semua wajib diisi, kecuali yang bertanda opsional.")}</span></div>
      {formFields}
    </form>
  );

  const toForm = () => {
    scrollInside(formBox.current, "start");
    nameIn.current?.focus({ preventScroll: true });
  };
  const toCheck = () => onAction?.("short-check");
  const toSignIn = () => { onAction?.("sign-in"); onClose?.(); };

  const page = (
    <>
      <header className={C.head}><div>
        {/* skip link: first stop for keyboard users, hidden until it has focus (F-106) */}
        <a href="#inForm" onClick={(e) => { e.preventDefault(); toForm(); }} className={`absolute left-2 top-2 z-[4] -translate-y-[200%] rounded-full bg-[#0f3d40] px-4 py-3 text-[14px] font-semibold text-white focus-visible:translate-y-0 motion-safe:transition-transform ${FOCUS}`}>{t("Skip to the sign-up form", "Langsung ke formulir pendaftaran")}</a>
        <Logo />{langSwitch}
        <button type="button" className={C.sign} onClick={toSignIn}>{t("Sign in", "Masuk")}</button>
        {/* phone: the header Join steps aside while the bottom join bar shows, so there is one at a time (F-026) */}
        {!bar && <button type="button" className={`${btn("main", "sm")} px-3 in-[.in-desk]:px-4`} onClick={toForm}><span className="in-[.in-desk]:hidden">{t("Join", "Gabung")}</span><span className="hidden in-[.in-desk]:inline">{t("Join the list", "Gabung daftar tunggu")}</span></button>}
      </div></header>
      <PageMain className="flex flex-col">
        <div ref={heroBox}><Hero t={t} lang={lang} full={closed} onJoin={toForm} onCheck={toCheck} /></div>
        <BelowHero t={t} lang={lang} onJoin={toForm} onCheck={toCheck} onPrivacy={openSheet}
          onWhatsApp={() => setToast(t("In the real page this opens WhatsApp with the alumnus.", "Di halaman asli, ini membuka WhatsApp dengan alumni."))}
          form={<div ref={formBox} className="scroll-mt-20">{form}</div>} />
      </PageMain>
      <FooterV4 t={t} lang={lang} onPrivacy={openSheet} onSignIn={toSignIn} onCheck={toCheck} />
      {/* phone: the slim join bar, sticky to the bottom of the page's own scroll box (zero height, so it takes no room) */}
      <div className="sticky bottom-0 z-[3] h-0 in-[.in-desk]:hidden">
        {/* 20 Dec 2026 (Alvaro: "it's not really floating, there's background around it"): no cream band any more,
            just the button floating over the page, with a soft shadow so it still reads on the dark sections */}
        <div className={`pointer-events-none absolute inset-x-0 bottom-0 px-4 pb-[max(16px,calc(env(safe-area-inset-bottom)+8px))] transition-[translate,opacity] duration-200 ease-out motion-reduce:transition-none ${bar ? "translate-y-0 opacity-100" : "translate-y-[calc(100%+8px)] opacity-0"}`} aria-hidden={!bar}>
          <button type="button" tabIndex={bar ? 0 : -1} className={`${CTA} w-full shadow-[0_4px_0_#0a2a2c,0_12px_28px_rgba(10,42,44,.28)] ${bar ? "pointer-events-auto" : ""}`} onClick={toForm}>{t("Join the list", "Gabung daftar tunggu")}<Arrow /></button>
        </div>
      </div>
    </>
  );

  const first = firstName(name);
  /* the number stays on one line; screen readers hear "the number ending 890", not a row of bullets (F-073) */
  const mw = maskWa(wa);
  const masked = <><span className="whitespace-nowrap" aria-hidden="true">{mw.shown}</span><span className="sr-only">{t(`the number ending ${mw.last}`, `nomor berakhiran ${mw.last}`)}</span></>;
  const shareBtns = (
    <div className="grid gap-2">
      <button type="button" className={`${C.btn} w-full`} onClick={() => setToast(t("In the real page this opens WhatsApp with a short message and the link.", "Di halaman asli, ini membuka WhatsApp dengan pesan singkat dan tautannya."))}>{t("Share with another parent", "Bagikan ke orang tua lain")}</button>
      <button type="button" className={`${C.btnGhost} w-full`} onClick={() => setToast(t("In the real page this opens our Instagram.", "Di halaman asli, ini membuka Instagram kami."))}>{t("Follow us on Instagram", "Ikuti kami di Instagram")}</button>
    </div>
  );
  const thanks = (
    <>
      <header className={C.head}><div><Logo />{langSwitch}</div></header>
      <PageMain className={C.thx}>
        <ThanksScene t={t} />
        <h1 ref={thxH1} tabIndex={-1} className={`${C.thxH1} [overflow-wrap:anywhere] focus:outline-none`}>{already ? t("You're already on the list", "Anda sudah terdaftar") : first ? t(`You're on the list, ${first}!`, `Anda sudah terdaftar, ${first}!`) : t("You're on the list!", "Anda sudah terdaftar!")}</h1>
        <p>{already
          ? <>{t("No need to join again. We'll WhatsApp ", "Tidak perlu mendaftar lagi. Kami akan mengirim WhatsApp ke ")}{masked}{t(" with the checklist and the reminders before the 22 February deadline and the April test.", " berisi daftar periksa dan pengingat sebelum batas pendaftaran 22 Februari dan tes bulan April.")}</>
          : <>{t("We'll WhatsApp ", "Kami akan mengirim WhatsApp ke ")}{masked}{t(" with the one-page checklist, then remind you before the 22 February deadline and the April test.", " berisi daftar periksa satu halaman, lalu mengingatkan Anda sebelum batas pendaftaran 22 Februari dan tes bulan April.")}</>}</p>
        {!already && early && fullAtJoin && (
          <p>{t("The first group of the early version is full. We'll WhatsApp you when the next group opens.", "Grup pertama versi awal sudah penuh. Kami akan mengabari lewat WhatsApp saat grup berikutnya dibuka.")}</p>
        )}
        {!already && early && !fullAtJoin && (
          <div className="flex gap-3 rounded-[24px] bg-[#e6f0ef] p-5 text-[16px] leading-[1.55]">
            <span className="flex h-[1.55em] items-center"><TickIcon /></span>
            <span><b className="font-semibold">{t("You're in the queue for the early version.", "Anda masuk antrean versi awal.")}</b>{" "}{t("We open it to small groups of families from ", "Kami membukanya untuk kelompok kecil keluarga mulai ")}<V v={PH.month[lang]} />{t(" and will WhatsApp you when it's your turn. It's free.", " dan akan mengabari lewat WhatsApp saat giliran Anda. Gratis.")}</span>
          </div>
        )}
        <div className="flex flex-col gap-3 pt-2">
          <b className={C.h3}>{t("While you wait", "Sambil menunggu")}</b>
          <p className="m-0 text-[16px] leading-[1.55] text-[#4e6667]">{t("Know another family preparing for the test? Send them the link.", "Kenal keluarga lain yang sedang bersiap untuk tes? Kirimkan tautannya.")}</p>
          {shareBtns}
        </div>
        <p>{t("Wrong number? Fill in the form again with the right one. Reply STOP to any of our messages to stop.", "Nomor salah? Isi formulirnya lagi dengan nomor yang benar. Balas STOP di pesan kami mana pun untuk berhenti.")}</p>
        <button type="button" className={`${C.link} self-start`} onClick={() => { setScr("page"); setErr({}); }}>{t("Back to the page", "Kembali ke halaman")}</button>
      </PageMain>
    </>
  );

  /* placeholders go through V like every other one on the page, so they show as dashed gold chips (F-092) */
  const privRows: [string, ReactNode][] = [
    [t("Who we are", "Siapa kami"), <>{t("NextScholar, a practice platform for the ASEAN Scholarship, run by ASEAN scholars at NUS. Contact: ", "NextScholar, platform latihan untuk Beasiswa ASEAN, dijalankan oleh penerima Beasiswa ASEAN di NUS. Kontak: ")}nextscholar1@gmail.com.</>],
    [t("What we collect", "Data yang kami kumpulkan"), t("The parent's name and WhatsApp number, the child's grade, whether a parent or student filled in the form, whether you'd like to try the early version, the date you agreed, and which link brought you (for example Instagram).", "Nama dan nomor WhatsApp orang tua, kelas anak, apakah formulir diisi orang tua atau siswa, apakah Anda ingin mencoba versi awal, tanggal Anda setuju, dan tautan yang membawa Anda (misalnya Instagram).")],
    [t("Why", "Untuk apa"), t("To send the checklist, reminders before the 2027 application deadline and the test, 3 to 5 messages about the early version and launch, and to offer you a place in the early version if you asked for one.", "Untuk mengirim daftar periksa, pengingat sebelum batas pendaftaran 2027 dan tes, 3 sampai 5 pesan tentang versi awal dan peluncuran, serta menawarkan tempat di versi awal jika Anda memintanya.")],
    [t("Who sees it", "Siapa yang melihat"), <>{t("Only the NextScholar team. We never sell it or share it with schools, MOE or other companies. ", "Hanya tim NextScholar. Kami tidak pernah menjual atau membagikannya ke sekolah, MOE, atau perusahaan lain. ")}{t("Our hosting providers store it for us.", "Data disimpan di server penyedia hosting kami.")}</>],
    [t("Children", "Anak-anak"), t("We ask for the parent's contact, not the child's. A student who fills this in confirms their parent knows and agrees.", "Kami meminta kontak orang tua, bukan anak. Siswa yang mengisi formulir ini menyatakan orang tuanya tahu dan setuju.")],
    [t("How long", "Berapa lama"), t("Until we invite you, or for 12 months after you join, whichever comes first. Then we delete it from the list.", "Sampai kami mengundang Anda, atau paling lama 12 bulan sejak Anda mendaftar, mana yang lebih dulu. Setelah itu kami hapus dari daftar.")],
    [t("Your choices", "Pilihan Anda"), t("Reply STOP to any message to stop. Ask us any time to see, fix or delete your details, and we'll do it within 7 days.", "Balas STOP di pesan mana pun untuk berhenti. Minta kapan saja untuk melihat, memperbaiki, atau menghapus data Anda, dan kami lakukan dalam 7 hari.")],
  ];
  /* privacy sheet (F-039): the scrim fades and the sheet rises (phone) or grows (computer) in 220 ms, exits in 160 ms;
   * tapping the scrim closes it; the sheet's own scroll never drags the page behind */
  const EASE = "ease-[cubic-bezier(.23,1,.32,1)] motion-reduce:transition-none";
  const sheet = privacy && (
    <div className={`absolute inset-0 z-[6] flex items-end justify-center bg-[rgba(10,42,44,.45)] transition-opacity starting:opacity-0 ${EASE} in-[.in-desk]:items-center ${sheetOut ? "opacity-0 duration-[160ms]" : "opacity-100 duration-[220ms]"}`}
      role="dialog" aria-modal="true" aria-labelledby="inPrivTitle" onClick={(e) => { if (e.target === e.currentTarget) closeSheet(); }}>
      <div ref={sheetBox} onKeyDown={trapTab} onClick={(e) => e.stopPropagation()} className={`box-border flex max-h-[88%] w-full max-w-[560px] flex-col gap-3 overflow-y-auto overscroll-contain rounded-t-[24px] bg-[#fffaf0] p-6 font-[Figtree,sans-serif] text-[#0f3d40] transition-[translate,scale] starting:translate-y-6 in-[.in-desk]:rounded-[24px] in-[.in-desk]:starting:translate-y-0 in-[.in-desk]:starting:scale-[.97] ${EASE} ${sheetOut ? "translate-y-6 duration-[160ms] in-[.in-desk]:translate-y-0 in-[.in-desk]:scale-[.97]" : "duration-[220ms]"}`}>
        <div className={C.rowSp}><b className={C.h3} id="inPrivTitle">{t("Privacy notice", "Kebijakan privasi")}</b><button type="button" ref={sheetClose} className={`h-11 w-11 cursor-pointer rounded-full bg-[#f2f0e9] text-[22px] text-[#0f3d40] ${FOCUS}`} aria-label={t("Close", "Tutup")} onClick={closeSheet}>×</button></div>
        <span className={C.small}>{t("Updated 25 December 2026. Short and plain on purpose.", "Diperbarui 25 Desember 2026. Sengaja singkat dan jelas.")}</span>
        <dl className="m-0 flex flex-col gap-1 [&_dd]:m-0 [&_dd]:text-[15px] [&_dd]:leading-[1.5] [&_dd]:text-[#4e6667] [&_dt]:mt-2 [&_dt]:text-[15px] [&_dt]:font-bold">{privRows.map(([d, x]) => <div key={d} style={{ display: "contents" }}><dt>{d}</dt><dd>{x}</dd></div>)}</dl>
        <button type="button" className={C.btn} onClick={closeSheet}>{t("Got it", "Mengerti")}</button>
      </div>
    </div>
  );

  const onKey = (e: React.KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); if (privacy) closeSheet(); else onClose?.(); } };
  return {
    lang, changeLang,
    /** the sample state the page is in now (the reviewer bar's Screen switch) */
    cur, view, open,
    /** the page or the thanks screen, to put in the scroll box */
    /* 21 Dec 2026: the dark mode rules ride along with the page and the thanks screen (they wait for data-theme="dark") */
    content: <><style>{LANDING_DARK_CSS}</style>{scr === "thanks" ? thanks : page}</>,
    sheet, toast, onKey, scrollRef,
  };
}

/** The parts of the page a frame places: the page or thanks screen (put it in the scroll box with `scrollRef`), the
 *  privacy sheet, the toast text, Escape handling, and what the reviewer bar needs. */
export type InterestParts = ReturnType<typeof useInterest>;

/** The interest page's logic with a frame of your choice: `frame` gets the parts and places them. */
export function InterestCore({ frame, ...opts }: InterestOptions & { frame: (p: InterestParts) => ReactNode }) {
  return <>{frame(useInterest(opts))}</>;
}

/**
 * The interest page, full screen: the real public page (the landing build, William's /register route).
 * `lang` is the starting language (the EN/ID switch changes it). `onJoin` sends a sign-up (// NEW, F-023); without it
 * the page pretends. On a phone or tablet it draws the phone layout, otherwise the computer one.
 * It sits in a StageLayer like every layer (the preview's 1280 x 800 box; the landing build stretches it to the window).
 */
export function InterestPage({ lang = "en", onJoin, onAction, onClose }: {
  lang?: Lang;
  onJoin?: (req: WaitlistRequest) => Promise<WaitlistResult>;
  onAction?: (t: string) => string | void;
  onClose?: () => void;
}) {
  const compact = usePvCompact();
  return <InterestCore lang={lang} dev={compact ? "phone" : "desk"} compact={compact} onJoin={onJoin} onAction={onAction} onClose={onClose} frame={(p) => (
    <StageLayer layer="intPage" label="Interest page" z={72} lang={p.lang}>
      {/* ns-land: the landing's dark mode applies inside this wrapper only (./interest/landing-dark.ts) */}
      <div className="ns-land contents" onKeyDown={p.onKey}>
        {compact ? (
          <div className="flex min-h-0 flex-col">
            <div className="pv-phone relative flex min-h-0 flex-1 flex-col bg-[#fffaf0]">
              <div className={PV_SCROLL} ref={p.scrollRef}><div className={`in-phone min-h-full ${PAGE_SKIN}`}>{p.content}</div></div>
              {p.sheet}
              <PvToast text={p.toast} />
            </div>
          </div>
        ) : (
          <div className={pvStage("desk", "in-desk")}>
            <div className="absolute inset-0 flex flex-col overflow-hidden bg-[#fffaf0]">
              <div className={`${PV_SCROLL} ${PAGE_SKIN}`} ref={p.scrollRef}>{p.content}</div>
              {p.sheet}
            </div>
            <PvToast text={p.toast} />
          </div>
        )}
      </div>
    </StageLayer>
  )} />;
}
