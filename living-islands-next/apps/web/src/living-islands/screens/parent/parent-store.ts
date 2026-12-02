/* Shared links and the parent's details, shared by the parent's view and the student's shared links page
 * (prototype PV.links, OB.parent, OB.consent, PV.weekly). Kept in memory for the preview; in the app this is the
 * share API (POST /diagnostics/sessions/{id}/share, not built yet) and the student's settings. */
import { useSyncExternalStore } from "react";

import type { LinkStatus, ReportKind } from "./parent-data";
import { familyStore } from "../signup/signup-store";
import { now } from "../../lib/dates";
import { useStoreSelector, guardWrite, registerStudentStore } from "../../lib/store";

export interface SharedLink {
  k: ReportKind;
  code: string;
  /** Shared on (day, month index) and stops working on (day, month index), 2026. */
  sd: number; sm: number; ud: number; um: number;
  status: LinkStatus;
  opened: boolean;
}
export interface ParentState {
  /** Newest first. */
  links: SharedLink[];
  /** The parent's email or WhatsApp number ("" when none). */
  parent: string;
  consent: boolean;
  /** Monthly summary email on (V2). */
  monthly: boolean;
}

const CODES = ["7Kp2-Xq9m", "R4tw-82Hc", "Lw3e-5Tzd", "9fQa-Mm2p", "Hc7v-3Ruk"]; // NEW: sample until the API has it
const SHARE_DATES = { sd: 23, sm: 9, ud: 22, um: 10 }; // NEW: sample until the API has it (23 Oct to 22 Nov 2026)

/* The parent, their consent and the monthly report come from the family account the parent made at sign-up
   (signup-store), so the student's settings and the parent's dashboard always agree (QA T2-18, T3-14). Only the
   shared links live here. */
let links: SharedLink[] = [];
let state: ParentState = derive();
function derive(): ParentState {
  const f = familyStore.get();
  return { links, parent: f.parent?.email ?? "", consent: !!f.parent, monthly: !!f.parent && f.choices.monthlyReport };
}
const subs = new Set<() => void>();
function refresh() { state = derive(); subs.forEach((f) => f()); }
function set(next: ParentState) { guardWrite("parentStore"); links = next.links; refresh(); }
familyStore.subscribe(refresh);

export const parentStore = {
  get: () => state,
  subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
  /** The working link for this report, if any. */
  active: (k: ReportKind) => state.links.find((l) => l.k === k && l.status === "active"),
  /** The newest link for this report, working or not. */
  latest: (k: ReportKind) => state.links.find((l) => l.k === k),
  /** One link per report, made when the student copies or sends it (prototype pvShared). */
  share(k: ReportKind): SharedLink {
    const a = parentStore.active(k); if (a) return a;
    const l: SharedLink = { k, code: CODES[state.links.length % CODES.length] ?? "7Kp2-Xq9m", ...SHARE_DATES, status: "active", opened: false };
    set({ ...state, links: [l, ...state.links] });
    return l;
  },
  setStatus(link: SharedLink, status: LinkStatus) { set({ ...state, links: state.links.map((l) => (l === link ? { ...l, status } : l)) }); },
  markOpened(k: ReportKind) {
    const l = parentStore.latest(k); if (!l || l.opened) return;
    set({ ...state, links: state.links.map((x) => (x === l ? { ...x, opened: true } : x)) });
  },
  /** The parent is set at sign-up now (parent first); this only fills in the sample family when there is none. */
  setParent(_parent: string, _consent: boolean) { familyStore.ensureSample(); },
  /** The parent's choice (e.g. "Stop these emails"): a new consent record on the family account. */
  setMonthly(on: boolean) {
    const f = familyStore.get();
    if (!f.parent) return;
    familyStore.changeChoices({ ...f.choices, monthlyReport: on }, "en", now());
  },
};

export function useParentStore(): ParentState {
  return useSyncExternalStore(parentStore.subscribe, parentStore.get, parentStore.get);
}
/** One part of the state; re-renders only when it changes (audit F-12, lib/store.ts). */
export function useParentSelector<T>(select: (s: ParentState) => T): T {
  return useStoreSelector(parentStore, select);
}

/** The line under "Your parent and shared links" in Me > Settings (prototype settingsTab). */
export function parentLinksLine(s: ParentState): string {
  const n = s.links.filter((l) => l.status === "active").length;
  return (n ? n + " link" + (n > 1 ? "s" : "") + " working" : s.links.length ? "No links working" : "Nothing shared yet") + (s.parent ? " · parent added" : "");
}

/* Cleared when the signed-in student changes (audit F-024, lib/store.ts). */
registerStudentStore("parent-links", () => { guardWrite("parentStore"); links = []; refresh(); });
