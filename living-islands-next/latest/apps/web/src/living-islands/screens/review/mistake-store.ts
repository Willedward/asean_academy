/* The reasons the student tapped. In memory for the preview; the weeks before today are a made-up history so the page
 * has something to show. // NEW (an API field on each attempt) */
import { useSyncExternalStore } from "react";

import { dayOf, today } from "../../lib/dates";
import { tapReason, type Miss, type MissSubject, type Reason, type Tap } from "./mistake-rules";

// NEW: sample until the API has it. [days ago, reason, subject, topic, question, where]
const S: [number, Reason, MissSubject, string, string, string][] = [
  [26, "unknown", "maths", "Percentage · Level 1", "A shop raises a price by 20%, then cuts it by 20%", "Review"],
  [26, "careless", "maths", "Numbers and their operations · Level 1", "Work out 7 − 3 × (2 − 5)", "Review"],
  [25, "unknown", "english", "Open cloze", "Fill the gaps: the ferry that left early", "English mock"],
  [24, "careless", "maths", "Ratio and proportion · Level 1", "Share 84 stickers in the ratio 3 : 4", "Review"],
  [22, "guess", "gat", "Turning parts", "Which picture goes in the gap?", "Review"],
  [22, "unknown", "maths", "Percentage · Level 1", "Find the price before an 8% tax", "Review"],
  [19, "careless", "maths", "Percentage · Level 1", "Write 3/8 as a percentage", "Review"],
  [18, "unknown", "english", "Editing", "Find the mistake in each line", "English mock"],
  [17, "unknown", "maths", "Ratio and proportion · Level 1", "Three friends share the cost of a taxi", "Review"],
  [15, "time", "maths", "Angles, triangles and polygons · Level 1", "Find the angle marked x", "Maths mock"],
  [12, "careless", "maths", "Numbers and their operations · Level 1", "Round 0.04987 to 2 significant figures", "Review"],
  [11, "careless", "maths", "Percentage · Level 1", "Find 35% of 240 g", "Review"],
  [10, "careless", "english", "Grammar", "Choose the verb that fits", "Review"],
  [9, "guess", "gat", "Cancel the shared part", "Which picture goes in the gap?", "Review"],
  [6, "careless", "maths", "Ratio and proportion · Level 1", "Write 45 cm : 1.2 m in its simplest form", "Review"],
  [4, "time", "maths", "Mensuration · Level 1", "Find the area of the shaded part", "Maths mock"],
  [3, "careless", "maths", "Percentage · Level 1", "Find the percentage profit", "Review"],
  [1, "careless", "maths", "Numbers and their operations · Level 1", "Find the HCF of 84 and 126", "Review"],
];
export const sampleTaps = (day: number): Tap[] => S.map(([ago, reason, subject, topic, title, where], i) => ({ key: `sample-${i}`, title, subject, topic, where, reason, day: day - ago }));

const todayNum = () => dayOf(today());
interface State { mine: Tap[]; sample: Tap[] }
let state: State = { mine: [], sample: sampleTaps(todayNum()) };
const subs = new Set<() => void>();
const set = (s: State) => { state = s; subs.forEach((f) => f()); };

export const mistakeStore = {
  get: () => state,
  subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
  today: todayNum,
  tap(m: Miss, r: Reason) { set({ ...state, mine: tapReason(state.mine, m, r, todayNum()) }); },
};
export const useMistakes = () => useSyncExternalStore(mistakeStore.subscribe, mistakeStore.get, mistakeStore.get);
