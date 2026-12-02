/* The family account made at sign-up: the parent, the child and the consent records. Kept in memory for the preview
 * (the parent dashboard reads what the sign-up flow wrote). In the app this is the accounts API: // NEW. */
import { useSyncExternalStore } from "react";

import type { Lang } from "../parent/parent-data";
import {
  buildConsentRecord, defaultChoices, makeSignInCode, type ChildSignIn, type Choices, type ConsentRecord, type Invite,
} from "./signup-rules";
import { useStoreSelector, guardWrite, registerStudentStore } from "../../lib/store";

export type Track = "sec1" | "sec3";
export interface ParentAccount { name: string; email: string; whatsapp: string; verifiedWith: "google" | "email-code" }
export interface ChildAccount { name: string; month: number; year: number; track: Track; signIn: ChildSignIn; login: string }
export interface FamilyState {
  parent: ParentAccount | null;
  child: ChildAccount | null;
  /** The live choices (the newest record's). */
  choices: Choices;
  /** Newest first. */
  records: ConsentRecord[];
  /** Phase 22: the parent's League switch. null: not chosen yet (13 and over: on; under 13: off until the parent turns it on). */
  league: boolean | null;
}

/* ---------------- sample data (// NEW: sample until the API has it) ---------------- */

/** Invites the beta team sent. The first one is the sample parent's. */
export const SAMPLE_INVITES: Invite[] = [ // NEW
  { code: "NS-7K2P-QX4M", email: "ibu.rahma@gmail.com", until: "2026-12-31", status: "active" },
  { code: "NS-4Q9X-LM2T", email: "budi.santoso@gmail.com", until: "2026-10-15", status: "active" },
  { code: "NS-8HD3-PW7N", email: "sari.dewi@gmail.com", until: "2026-12-31", status: "revoked" },
];
export const SAMPLE_CODES = { ok: "NS-7K2P-QX4M", expired: "NS-4Q9X-LM2T", revoked: "NS-8HD3-PW7N", unknown: "NS-3MZ8-KD5R" }; // NEW
/** The two accounts on the sample sign-in chooser: the one the invite went to, and a work account. */
export const SAMPLE_ACCOUNTS = [ // NEW
  { name: "Rahma Sari", email: "ibu.rahma@gmail.com" },
  { name: "Rahma Sari (work)", email: "rahma.sari@kantor.co.id" },
];
export const SAMPLE_PARENT: ParentAccount = { name: "Rahma Sari", email: "ibu.rahma@gmail.com", whatsapp: "0812 3456 7890", verifiedWith: "google" }; // NEW
export const SAMPLE_CHILD: ChildAccount = { name: "Dimas", month: 5, year: 2014, track: "sec1", signIn: "google", login: "dimas.pratama@gmail.com" }; // NEW
/** When the sample family signed up: 3 Nov 2026, 09:12 in Jakarta. */
export const SAMPLE_SIGNUP_AT = new Date(Date.UTC(2026, 10, 3, 2, 12)); // NEW
/** When Rahma turned the League on: 3 Nov 2026, 09:20 in Jakarta (phase 22). */
export const SAMPLE_LEAGUE_ON_AT = new Date(Date.UTC(2026, 10, 3, 2, 20)); // NEW

export function sampleFamily(): FamilyState {
  const choices = { ...defaultChoices(), aiTutor: true, monthlyReport: true };
  /* Dimas is 12, so the league stayed off until Rahma turned it on (phase 22) */
  const rec = buildConsentRecord({ by: SAMPLE_PARENT, child: SAMPLE_CHILD.name, choices, at: SAMPLE_SIGNUP_AT, lang: "en", source: "signup" });
  const on = buildConsentRecord({ by: SAMPLE_PARENT, child: SAMPLE_CHILD.name, choices, at: SAMPLE_LEAGUE_ON_AT, lang: "en", source: "dashboard", seq: 2, league: true });
  return { parent: SAMPLE_PARENT, child: SAMPLE_CHILD, choices, records: [on, rec], league: true };
}

/* ---------------- the store ---------------- */

const EMPTY: FamilyState = { parent: null, child: null, choices: defaultChoices(), records: [], league: null };
let state: FamilyState = EMPTY;
const subs = new Set<() => void>();
function set(next: FamilyState) { guardWrite("familyStore"); state = next; subs.forEach((f) => f()); }

export const familyStore = {
  get: () => state,
  subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
  reset() { set(EMPTY); },
  /** Fill with the sample family if nothing was set up yet (Demo menu: Parent dashboard). */
  ensureSample() { if (!state.parent || !state.child) set(sampleFamily()); },
  /** End of sign-up: the parent, the child and the first consent record, stored together (a new family). */
  finishSignup(parent: ParentAccount, child: ChildAccount, choices: Choices, lang: Lang, at: Date): ConsentRecord {
    const rec = buildConsentRecord({ by: parent, child: child.name, choices, at, lang, source: "signup", seq: 1 });
    set({ parent, child, choices, records: [rec], league: null });
    return rec;
  },
  /** A change on the parent dashboard: a new record, so the history shows who changed what and when. */
  changeChoices(choices: Choices, lang: Lang, at: Date): ConsentRecord | null {
    if (!state.parent) return null;
    const rec = buildConsentRecord({ by: state.parent, child: state.child?.name ?? "", choices, at, lang, source: "dashboard", seq: state.records.length + 1, league: state.league });
    set({ ...state, choices, records: [rec, ...state.records] });
    return rec;
  },
  /** Phase 22: the parent's League switch, saved as a new consent record like the other switches. */
  setLeague(on: boolean, lang: Lang, at: Date): ConsentRecord | null {
    if (!state.parent) return null;
    const rec = buildConsentRecord({ by: state.parent, child: state.child?.name ?? "", choices: state.choices, at, lang, source: "dashboard", seq: state.records.length + 1, league: on });
    set({ ...state, league: on, records: [rec, ...state.records] });
    return rec;
  },
  /** Demo only: as if the parent had never chosen (an under 13 child waits for the parent). */
  clearLeagueChoice() { set({ ...state, league: null, records: state.records.filter((r) => r.league === undefined) }); },
};

export function useFamily(): FamilyState {
  return useSyncExternalStore(familyStore.subscribe, familyStore.get, familyStore.get);
}
/** One part of the state; re-renders only when it changes (audit F-12, lib/store.ts). */
export function useFamilySelector<T>(select: (s: FamilyState) => T): T {
  return useStoreSelector(familyStore, select);
}

export const childCode = (name: string) => makeSignInCode(name, 4); // NEW: the server makes it in the app

/* Cleared when the signed-in student changes (audit F-024, lib/store.ts). */
registerStudentStore("family", () => set(EMPTY));
