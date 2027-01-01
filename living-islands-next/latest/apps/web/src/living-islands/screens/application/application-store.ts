/* The family's application: ticks, the child's best 5 and the reminder choices. One store, so the parent's page and the
 * child's Me > Application show the same thing. Kept in memory for the preview. // NEW (applications API).
 * No ID numbers, no papers and no MOE password are ever kept here. */
import { useSyncExternalStore } from "react";

import { today as appToday } from "../../lib/dates";
import { AFTER, BEST_MAX, MOE, PARTS, READY, isoDay, type AfterId, type ApplicationState, type Best, type Channels, type Day, type PartId, type ReadyId } from "./application-rules";

/** The sample child's list. // NEW: sample until the API has it */
export const SAMPLE_BEST: Best[] = [ // NEW
  { id: "b1", kind: "award", title: "Second place, Bandung city maths olympiad", year: 2026, did: "I trained after school for four months and solved the hardest geometry question." },
  { id: "b2", kind: "cca", title: "Scout patrol leader", year: 2026, did: "I led eight younger scouts and planned our two-day camp." },
  { id: "b3", kind: "award", title: "Best speaker, school English debate", year: 2025, did: "I argued that homework should be shorter, in front of the whole school." },
];
const EMPTY: ApplicationState = { ready: [], parts: [], after: [], submitted: null, best: [], remind: { whatsapp: true, email: true } };
const allReady = READY.filter((x) => x.group === "form").map((x) => x.id);
const allParts = PARTS.map((x) => x.id);

/** The Demo menu's moments in the year. `day` stands in for today's date. */
export type ApplicationDemo = "early" | "open" | "press" | "missed" | "sent" | "invited" | "fresh";
export const DEMO_STATES: Record<ApplicationDemo, { day?: Day; s: ApplicationState }> = {
  early: { s: { ...EMPTY, ready: ["email", "id", "school"], best: SAMPLE_BEST } },
  open: { day: "2027-01-25", s: { ...EMPTY, ready: allReady, parts: ["person", "school", "results", "family"], best: SAMPLE_BEST } },
  press: { day: "2027-02-17", s: { ...EMPTY, ready: allReady, parts: allParts, best: SAMPLE_BEST } },
  missed: { day: "2027-02-24", s: { ...EMPTY, ready: allReady, parts: ["person", "school"], best: SAMPLE_BEST } },
  sent: { day: "2027-02-18", s: { ...EMPTY, ready: allReady, parts: allParts, submitted: "2027-02-18", best: SAMPLE_BEST } },
  invited: { day: "2027-03-26", s: { ...EMPTY, ready: [...allReady, "birth", "passport"], parts: allParts, submitted: "2027-02-18", after: ["ack"], best: SAMPLE_BEST } },
  fresh: { s: EMPTY },
};

let state: ApplicationState = DEMO_STATES.early.s;
let demoDay: Day | undefined;
const subs = new Set<() => void>();
function set(p: Partial<ApplicationState>) { state = { ...state, ...p }; subs.forEach((f) => f()); }
const flip = <T,>(list: T[], x: T) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);
let made = 0;

export const applicationStore = {
  get: () => state,
  subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
  demo(k: ApplicationDemo) { demoDay = DEMO_STATES[k].day; set(DEMO_STATES[k].s); },
  /** Today. The preview's sample date (3 Nov 2026) is before MOE gave its 2027 dates, so it never goes back past the day we checked them. */
  today(): Day { if (demoDay) return demoDay; const t = isoDay(appToday()); return t < MOE.checked ? MOE.checked : t; },
  ready(id: ReadyId) { set({ ready: flip(state.ready, id) }); },
  part(id: PartId) { set({ parts: flip(state.parts, id) }); },
  /** Ticking a later step ticks the ones before it: a child at the interview has sat the tests. */
  after(id: AfterId) {
    set({ after: state.after.includes(id) ? state.after.filter((x) => AFTER.indexOf(x) < AFTER.indexOf(id)) : AFTER.slice(0, AFTER.indexOf(id) + 1) });
  },
  submit() { set({ submitted: applicationStore.today() }); },
  unsubmit() { set({ submitted: null, after: [] }); },
  remind(c: Partial<Channels>) { set({ remind: { ...state.remind, ...c } }); },
  /** Add (no id) or change one of the child's best 5. Full list: nothing is added. */
  saveBest(b: Omit<Best, "id"> & { id?: string }) {
    const clean = { ...b, title: b.title.trim(), did: b.did.trim() };
    if (!clean.title) return;
    if (b.id) set({ best: state.best.map((x) => (x.id === b.id ? { ...clean, id: x.id } : x)) });
    else if (state.best.length < BEST_MAX) set({ best: [...state.best, { ...clean, id: `n${++made}` }] });
  },
  removeBest(id: string) { set({ best: state.best.filter((x) => x.id !== id) }); },
};
export function useApplication(): ApplicationState {
  return useSyncExternalStore(applicationStore.subscribe, applicationStore.get, applicationStore.get);
}
