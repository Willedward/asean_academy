/* Sample live hours and the child's questions, shared by the student page and the parent page.
 * // NEW: in the app the schedule, the link and the questions come from a live-hour API (nothing exists yet). */
import { useSyncExternalStore } from "react";

import { questionProblem, type LiveHour, type QuestionProblem } from "./live-hour-rules";

export const LIVE_HOURS: LiveHour[] = [ // NEW
  { id: "lh-1018", at: "2026-10-18T16:00", mentorId: "bayu", topic: ["Saying your thinking out loud", "Mengucapkan cara berpikirmu"], plan: [], bring: [], watch: 52 },
  { id: "lh-1025", at: "2026-10-25T16:00", mentorId: "sari", topic: ["Essays: start with one small moment", "Esai: mulai dari satu momen kecil"], plan: [], bring: [], watch: 57 },
  { id: "lh-1101", at: "2026-11-01T16:00", mentorId: "adi", topic: ["Plan a study week you can keep", "Menyusun minggu belajar yang bisa dijalani"], plan: [], bring: [], watch: 48 },
  { id: "lh-1108", at: "2026-11-08T16:00", mentorId: "rina", topic: ["Ratio word problems: draw it first", "Soal cerita rasio: gambar dulu"],
    plan: ["Kak Rina draws one problem, step by step", "You try two on paper", "Questions you sent, then new ones"],
    bring: ["Paper and a pencil", "One ratio question you got wrong"] },
  { id: "lh-1115", at: "2026-11-15T16:00", mentorId: "sari", topic: ["English: the first five lines of your essay", "Bahasa Inggris: lima baris pertama esaimu"], plan: ["Read three openings and pick the best", "Write your own five lines", "Questions you sent, then new ones"], bring: ["An essay you've started"] },
  { id: "lh-1122", at: "2026-11-22T16:00", mentorId: "adi", topic: ["GAT patterns: check one thing at a time", "Pola GAT: periksa satu hal dulu"], plan: ["Solve one pattern together", "Try four on your own", "Questions you sent, then new ones"], bring: ["Paper and a pencil"] },
  { id: "lh-1129", at: "2026-11-29T16:00", mentorId: "bayu", topic: ["Interview: your first minute", "Wawancara: menit pertamamu"], plan: ["Hear two openings", "Practise yours on your own", "Questions you sent, then new ones"], bring: ["Your best 5 list"] },
];

export interface SentQuestion { id: string; hourId: string; text: string }
interface State { questions: SentQuestion[] }
let state: State = { questions: [] };
let made = 0;
const subs = new Set<() => void>();
const set = (s: State) => { state = s; subs.forEach((f) => f()); };

export const liveHourStore = {
  get: () => state,
  subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
  reset() { set({ questions: [] }); },
  send(hourId: string, text: string): QuestionProblem {
    const p = questionProblem(text, state.questions.filter((q) => q.hourId === hourId).length);
    if (!p) set({ questions: [...state.questions, { id: `q${++made}`, hourId, text: text.trim() }] });
    return p;
  },
  takeBack(id: string) { set({ questions: state.questions.filter((q) => q.id !== id) }); },
};
export const useLiveHour = () => useSyncExternalStore(liveHourStore.subscribe, liveHourStore.get, liveHourStore.get);
