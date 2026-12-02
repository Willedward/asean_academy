/* The study group the student is in, shared by the Group page, the parent dashboard's Group card and the app shell
 * (phase 22). Kept in memory for the preview, like signup-store and student-store. In the app: // NEW (groups API:
 * create, join, approve or decline, remove, cheers, and planks added by the server from finished work).
 * The rules are in group-rules.ts; this file only keeps state and calls them. */
import { useSyncExternalStore } from "react";

import { studentStore } from "../../student-store";
import { today } from "../../lib/dates";
import {
  GROUP_NAMES, addWork, approve, checkCode, createGroup, makeCode, questState, removeMember, requestJoin, rollWeek, sendCheer,
  type CheerCheck, type CodeCheck, type Group, type Work, type WorkResult,
} from "./group-rules";
import { ME, SAMPLE_GROUPS, SAMPLE_JOINERS, sampleGroup } from "./group-data";
import { useStoreSelector, guardWrite, registerStudentStore } from "../../lib/store";

export type MyStatus = "none" | "waiting" | "member";
export interface GroupState {
  /** Every group the preview knows (the server's list in the app). */
  groups: Group[];
  /** The group the student is in or waiting for. */
  myCode: string | null;
  /** A line for the student about what their parent decided ("declined", "removed"), shown once on the Group page. */
  news: { kind: "declined" | "removed"; group: string } | null;
  /** Counts up each time planks go on the bridge, so the picture can drop the new ones in. */
  lastAdded: { n: number; added: number };
  /** Counts up when the bridge was finished by work in the app (the Group page celebrates). */
  finishedN: number;
  /** The hornbill stage the student had when they joined (for their avatar). */
  myStage: number;
}

const START: GroupState = { groups: SAMPLE_GROUPS, myCode: null, news: null, lastAdded: { n: 0, added: 0 }, finishedN: 0, myStage: 2 };
let state: GroupState = START;
const subs = new Set<() => void>();
function set(next: GroupState) { guardWrite("groupStore"); state = next; subs.forEach((f) => f()); }
const myName = () => studentStore.get().profile.firstName;
const put = (g: Group, extra: Partial<GroupState> = {}) => set({ ...state, ...extra, groups: state.groups.some((x) => x.code === g.code) ? state.groups.map((x) => (x.code === g.code ? g : x)) : [...state.groups, g] });

export function myGroup(s: GroupState = state): Group | null {
  const g = s.groups.find((x) => x.code === s.myCode);
  return g ? rollWeek(g, today()) : null;
}
export function myStatus(s: GroupState = state): MyStatus {
  const m = myGroup(s)?.members.find((x) => x.id === ME);
  return !m ? "none" : m.status;
}

export const groupStore = {
  get: () => state,
  subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
  reset() { set(START); },
  setStage(stage: number) { if (state.myStage !== stage) set({ ...state, myStage: stage }); },
  /** Make a group: a new code to share. The student waits for their parent like anyone joining. */
  create(nameIdx: number): Group | null {
    if (state.myCode) return null;
    const used = new Set(state.groups.map((g) => g.code));
    let seed = state.groups.length + 11, code = makeCode(seed);
    while (used.has(code)) code = makeCode(++seed);
    const g = createGroup(code, GROUP_NAMES[nameIdx % GROUP_NAMES.length]!, { id: ME, nickname: myName(), stage: state.myStage }, today());
    put(g, { myCode: g.code, news: null });
    return g;
  },
  /** Join with a code: checked, then waiting for the parent. */
  join(input: string): CodeCheck {
    const r = checkCode(input, state.groups, { id: ME, groupCode: state.myCode });
    if (!r.ok) return r;
    const g = state.groups.find((x) => x.code === r.code)!;
    put(requestJoin(rollWeek(g, today()), { id: ME, nickname: myName(), stage: state.myStage }, today()), { myCode: r.code, news: null });
    return r;
  },
  /** Parent dashboard: Approve. */
  approve() { const g = myGroup(); if (g) put(approve(g, ME)); },
  /** Parent dashboard: Decline (the student sees a kind line once). */
  decline() { const g = myGroup(); if (g) put(removeMember(g, ME), { myCode: null, news: { kind: "declined", group: g.name } }); },
  /** Parent dashboard: Remove from group (or the student leaves). */
  remove(by: "parent" | "student") { const g = myGroup(); if (g) put(removeMember(g, ME), { myCode: null, news: by === "parent" ? { kind: "removed", group: g.name } : null }); },
  clearNews() { if (state.news) set({ ...state, news: null }); },
  cheer(to: string, cheer: string): CheerCheck {
    const g = myGroup(); if (!g) return "not-member";
    const r = sendCheer(g, ME, to, cheer, today());
    if (r.check === "ok") put(r.group);
    return r.check;
  },
  /** Work finished in the app (the shell's one hook). */
  work(w: Work): WorkResult | null {
    const g = myGroup(); if (!g) return null;
    const r = addWork(g, ME, w, today());
    put(r.group, r.added ? { lastAdded: { n: state.lastAdded.n + 1, added: r.added }, finishedN: state.finishedN + (r.finishedNow ? 1 : 0) } : {});
    return r;
  },
  /* ---- Demo menu ---- */
  demo(kind: "none" | "waiting" | "progress" | "finished") {
    if (kind === "none") { set({ ...START, myStage: state.myStage }); return; }
    const g = sampleGroup(kind, myName(), state.myStage);
    set({ ...state, groups: [...SAMPLE_GROUPS.filter((x) => x.code !== g.code), g], myCode: g.code, news: null, finishedN: state.finishedN + (kind === "finished" ? 1 : 0) });
  },
  /** Demo: two friends join (and their parents approve) a group the student made. */
  friendsJoin(): string {
    const g = myGroup();
    if (!g) return "Make or join a group first.";
    let n = g;
    for (const j of SAMPLE_JOINERS) if (!n.members.some((m) => m.id === j.id)) n = approve(requestJoin(n, j, today()), j.id);
    put(n);
    return n === g ? "Your friends are in already." : "Ayu and Bima joined, and their parents said yes.";
  },
};

export function useGroup(): GroupState {
  return useSyncExternalStore(groupStore.subscribe, groupStore.get, groupStore.get);
}
/** One part of the state; re-renders only when it changes (audit F-12, lib/store.ts). */
export function useGroupSelector<T>(select: (s: GroupState) => T): T {
  return useStoreSelector(groupStore, select);
}

/**
 * The shell's one hook for group planks: call it with the work any screen finished (practice papers, lessons, Try
 * again, English, GAT). It adds the planks, says so in the shell's toast, and gives the reward XP when the bridge is
 * finished. Nothing happens when the student isn't in a group (or is still waiting for their parent).
 */
export function useGroupWork(o: { addXp: (n: number) => void; toast: (t: string) => void }) {
  return (w: Work) => {
    if (myStatus() !== "member") return;
    const before = myGroup();
    const r = groupStore.work(w);
    if (!r || !before) return;
    const q = questState(r.group);
    if (r.finishedNow) {
      if (r.rewardXp) o.addXp(r.rewardXp);
      o.toast(`You finished ${before.name}'s bridge! +${r.rewardXp || 0} XP for everyone.`);
    } else if (r.added) o.toast(`+${r.added} plank${r.added === 1 ? "" : "s"} for ${before.name}'s bridge (${q.planks} of ${q.target}).`);
    else if (r.capped) o.toast("You've added 6 planks today, the most for one day. Your friends get a turn too!");
  };
}

/* Cleared when the signed-in student changes (audit F-024, lib/store.ts). */
registerStudentStore("group", () => set(START));
