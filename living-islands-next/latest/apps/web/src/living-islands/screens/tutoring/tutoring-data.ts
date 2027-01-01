/* Tutoring sample data and the in-memory store the family, tutor and student screens share (phase 21).
 * The tutor sets homework or writes a parent report, and the student's Tutors tab and the parent's Tutoring page
 * show it in the same session. In the app all of this comes from a tutoring API: // NEW (nothing exists yet). */
import { useSyncExternalStore } from "react";

import type { Lang } from "../parent/parent-data";
import type { MathsSpot } from "../review/retry-rules";
import {
  makeHomework, type FamilyPack, type HomeworkItem, type HomeworkPick, type PackId, type ParentReport, type ProblemKind,
  type Provider, type RatingAnswer, type TutorSession,
} from "./tutoring-rules";

/* ---------------- the preview's clock ---------------- */

/** "Now" in the preview: 3 Nov 2026, 16:00 in Jakarta (the same day as the rest of the sample). */
export const NOW = "2026-11-03T16:00"; // NEW
export const TODAY = NOW.slice(0, 10);

/* ---------------- tutors (alumni: former ASEAN scholars) ---------------- */

export type Subject = "maths" | "english" | "gat" | "interview";
export interface Review { en: string; id: string; by: [string, string] }
export interface Tutor {
  id: string;
  name: string;
  /** Where they come from in Indonesia. */
  from: string;
  /** Their Singapore school and the year they started on the ASEAN Scholarship. */
  school: string;
  year: number;
  /** What they do now. */
  now: [string, string];
  subjects: Subject[];
  sessionsTaught: number;
  badges: ("safety" | "interview" | "fifty" | "hundred" | "gat")[];
  /** Approved written reviews only (no star scores are ever shown). */
  reviews: Review[];
  provider: Provider;
  /** Free times in the next week (WIB). */
  slots: string[];
  /** The mentor page (4 Dec 2026). Which test they sat, in their own words, and what they are good at helping with. */
  entry: "Sec 1" | "Sec 3";
  hello: [string, string];
  about: [string, string];
  helps: [string, string][];
  /** One friendly line for the child (Me > Mentors). English, like the rest of the student app. */
  askMe: string;
  /** A real photo, with the mentor's permission (A108). Empty: the drawn card with their first letter. */
  photo?: string;
  /** True until a real mentor replaces this one: every mentor page says "Sample profile". */
  sample: boolean;
}

export const TUTORS: Tutor[] = [ // NEW
  {
    id: "rina", name: "Kak Rina", from: "Surabaya", school: "Raffles Girls' School", year: 2015,
    now: ["Data analyst in Singapore", "Analis data di Singapura"], subjects: ["maths", "gat"], sessionsTaught: 142,
    badges: ["safety", "hundred", "gat"], provider: "meet",
    entry: "Sec 1", sample: true,
    hello: ["Maths got easier when I stopped rushing and started drawing.", "Matematika jadi lebih mudah saat saya berhenti terburu-buru dan mulai menggambar."],
    about: ["I sat the test in Surabaya at 12 and moved to Singapore a few months later. I was quick at maths but lost marks on word problems, so that is what I like teaching most. We draw the problem first, then do the sums.", "Saya ikut tes di Surabaya saat berumur 12 tahun dan pindah ke Singapura beberapa bulan kemudian. Saya cepat di matematika, tetapi sering kehilangan nilai di soal cerita. Karena itu, bagian ini yang paling saya suka ajarkan. Kami gambar soalnya dulu, baru menghitung."],
    helps: [["Word problems, ratio and percentages", "Soal cerita, rasio, dan persentase"], ["Showing working clearly", "Menulis langkah dengan jelas"], ["Spotting GAT patterns step by step", "Menemukan pola GAT langkah demi langkah"]],
    askMe: "Ask me how I survived my first week in a Singapore hostel.",
    slots: ["2026-11-04T16:00", "2026-11-05T19:00", "2026-11-07T10:00", "2026-11-07T13:00", "2026-11-08T09:00", "2026-11-10T16:00"],
    reviews: [
      { en: "Dimas used to rush ratio questions. After three sessions he slows down and draws the bar first.", id: "Dimas dulu terburu-buru di soal rasio. Setelah tiga sesi, dia lebih tenang dan menggambar diagram batang dulu.", by: ["Parent of a Sec 1 student", "Orang tua siswa Sec 1"] },
      { en: "Patient and clear. My daughter now asks her own questions in the session.", id: "Sabar dan jelas. Putri saya sekarang berani bertanya sendiri di sesi.", by: ["Parent of a Sec 3 student", "Orang tua siswa Sec 3"] },
    ],
  },
  {
    id: "bayu", name: "Kak Bayu", from: "Medan", school: "Hwa Chong Institution", year: 2013,
    now: ["Engineer in Singapore", "Insinyur di Singapura"], subjects: ["maths", "interview"], sessionsTaught: 96,
    badges: ["safety", "fifty", "interview"], provider: "zoom",
    entry: "Sec 3", sample: true,
    hello: ["Interviews are a chat about you. You already know the topic.", "Wawancara itu obrolan tentang dirimu. Kamu sudah tahu topiknya."],
    about: ["I came over from Medan at Sec 3, so I know how big the jump in maths feels. I also used to freeze when someone asked me a question in English. Now I run mock interviews and we practise until the first minute feels normal.", "Saya datang dari Medan untuk masuk Sec 3, jadi saya tahu betapa besar lompatan matematikanya. Dulu saya juga membeku saat ditanya dalam bahasa Inggris. Sekarang saya memandu wawancara latihan, dan kami berlatih sampai menit pertama terasa biasa."],
    helps: [["Algebra and graphs for Sec 3 entry", "Aljabar dan grafik untuk masuk Sec 3"], ["Mock interviews with three things to fix", "Wawancara latihan dengan tiga hal untuk diperbaiki"], ["Thinking out loud in English", "Menjelaskan cara berpikir dalam bahasa Inggris"]],
    askMe: "Ask me what I said wrong in my own interview.",
    slots: ["2026-11-04T19:30", "2026-11-06T16:00", "2026-11-08T14:00", "2026-11-09T19:00"],
    reviews: [
      { en: "The mock interview felt real. He gave my son three things to fix and they were the right three.", id: "Wawancara latihannya terasa nyata. Dia memberi anak saya tiga hal untuk diperbaiki, dan memang itu yang penting.", by: ["Parent of a Sec 1 student", "Orang tua siswa Sec 1"] },
    ],
  },
  {
    id: "sari", name: "Kak Sari", from: "Yogyakarta", school: "Nanyang Girls' High School", year: 2016,
    now: ["Student at NUS", "Mahasiswa NUS"], subjects: ["english", "interview"], sessionsTaught: 58,
    badges: ["safety", "fifty", "interview"], provider: "meet",
    entry: "Sec 1", sample: true,
    hello: ["A good essay is one small true story, told well.", "Esai yang baik adalah satu cerita kecil yang nyata, diceritakan dengan baik."],
    about: ["English was my weakest subject in primary school in Yogyakarta. I got better by reading a little every day and rewriting the same story three times. In our sessions we pick one thing to improve and work on it together.", "Bahasa Inggris adalah pelajaran terlemah saya waktu SD di Yogyakarta. Saya membaik dengan membaca sedikit setiap hari dan menulis ulang cerita yang sama tiga kali. Di sesi kami, kami memilih satu hal untuk diperbaiki lalu mengerjakannya bersama."],
    helps: [["Planning an essay about yourself", "Merencanakan esai tentang diri sendiri"], ["Grammar and vocabulary in real sentences", "Tata bahasa dan kosakata dalam kalimat nyata"], ["Speaking calmly in an interview", "Berbicara dengan tenang saat wawancara"]],
    askMe: "Ask me which book I have read five times.",
    slots: ["2026-11-05T16:00", "2026-11-06T19:00", "2026-11-07T15:00", "2026-11-09T16:30"],
    reviews: [
      { en: "Her essay tips were simple and my child actually uses them now.", id: "Tips esainya sederhana, dan anak saya benar-benar memakainya sekarang.", by: ["Parent of a Sec 1 student", "Orang tua siswa Sec 1"] },
    ],
  },
  {
    id: "adi", name: "Kak Adi", from: "Makassar", school: "Dunman High School", year: 2017,
    now: ["Student at NTU", "Mahasiswa NTU"], subjects: ["maths", "english", "gat"], sessionsTaught: 31,
    badges: ["safety"], provider: "zoom",
    entry: "Sec 3", sample: true,
    hello: ["You don't need to be fast first. Be right, then be fast.", "Tidak perlu cepat dulu. Benar dulu, baru cepat."],
    about: ["I'm from Makassar and I prepared mostly on my own, with a few old papers and a lot of guessing. I'd like it to be less lonely for the next person. I keep sessions relaxed and we always end with a short plan for the week.", "Saya dari Makassar dan dulu belajar hampir sendirian, dengan beberapa soal lama dan banyak menebak. Saya ingin orang berikutnya tidak merasa sendirian. Sesi saya santai, dan selalu ditutup dengan rencana singkat untuk minggu itu."],
    helps: [["Planning the study week", "Menyusun minggu belajar"], ["GAT speed without careless slips", "Kecepatan GAT tanpa salah ceroboh"], ["Mixed maths practice", "Latihan matematika campuran"]],
    askMe: "Ask me about the best food near my school.",
    slots: ["2026-11-04T18:00", "2026-11-05T18:00", "2026-11-08T10:00"],
    reviews: [],
  },
];

export const tutorById = (id: string) => TUTORS.find((t) => t.id === id) ?? TUTORS[0]!;

/* ---------------- the sample family: Rahma and Dimas (same as sign-up and the parent's view) ---------------- */

export const FAMILY_ID = "dimas";

/** The 8 session pack bought on 20 Oct 2026 (ends 20 Dec). Rina 3 times, then one with Bayu today. */
const SAMPLE_SESSIONS: TutorSession[] = [ // NEW
  { id: "s1", tutorId: "rina", at: "2026-10-22T16:00", state: "done", pack: "2026-10-20" },
  { id: "s2", tutorId: "rina", at: "2026-10-27T16:00", state: "done", pack: "2026-10-20" },
  { id: "s3", tutorId: "rina", at: "2026-11-02T16:00", state: "done", pack: "2026-10-20" },
  { id: "s4", tutorId: "bayu", at: "2026-11-03T10:00", state: "done", pack: "2026-10-20" },
  { id: "s5", tutorId: "rina", at: "2026-11-07T10:00", state: "booked", pack: "2026-10-20" },
];

const SAMPLE_REPORTS: ParentReport[] = [ // NEW
  { id: "r1", sessionId: "s1", tutorId: "rina", studentId: FAMILY_ID, at: "2026-10-22T17:10",
    did: "Ratio word problems from Island 2, with the bar method.", wentWell: "He set up the bars on his own by the end.", practise: "Island 2 practice paper, lesson 3.", next: "Percentages: one quantity as a percentage of another." },
  { id: "r2", sessionId: "s2", tutorId: "rina", studentId: FAMILY_ID, at: "2026-10-27T17:05",
    did: "Island 3 lesson 1 and two questions from his Review list.", wentWell: "Both review questions right first time.", practise: "The lesson 2 practice paper before Saturday.", next: "Percentages greater than 100%." },
  { id: "r4", sessionId: "s4", tutorId: "bayu", studentId: FAMILY_ID, at: "2026-11-03T11:05",
    did: "Comparing two quantities by percentage, and checking answers by estimating.", wentWell: "He explained his steps out loud, which helped him spot a slip.", practise: "Five review questions this week.", next: "Back with Kak Rina on Saturday." },
];

const SAMPLE_HOMEWORK: HomeworkItem[] = [ // NEW
  makeHomework({ kind: "paper", island: 2, lesson: 1 }, { id: "h1", studentId: FAMILY_ID, tutorId: "rina", set: "2026-11-02", note: "Take your time on question 4." }),
];

/* ---------------- the tutor's other students (sample, read-only) ---------------- */

export interface TutorStudent {
  id: string;
  name: string;
  track: "Sec 1 entry" | "Sec 3 entry";
  parent: string;
  /** Where they are on the maths islands (the live student's comes from the app's progress). */
  spot: MathsSpot;
  next?: string;
}

export const RINA_STUDENTS: TutorStudent[] = [ // NEW
  { id: FAMILY_ID, name: "Dimas", track: "Sec 1 entry", parent: "Rahma Sari", spot: { island: 2, lessonsDone: 3 } },
  { id: "nadia", name: "Nadia", track: "Sec 3 entry", parent: "Yusuf Hakim", spot: { island: 5, lessonsDone: 2 }, next: "2026-11-04T16:00" },
  { id: "bagus", name: "Bagus", track: "Sec 1 entry", parent: "Wulan Prasetyo", spot: { island: 0, lessonsDone: 4 }, next: "2026-11-10T16:00" },
];

/** The sample tutor whose dashboard the Demo menu opens. */
export const ME_TUTOR = "rina";

/* ---------------- the store ---------------- */

export interface ProblemReport { kind: ProblemKind; text: string; at: string; sessionId?: string }

export interface TutoringState {
  pack: FamilyPack | null;
  sessions: TutorSession[];
  /** The tutor the family books with by default (they can pick anyone each time). */
  tutorId: string;
  /** Answers to the private rating prompt, or "skipped". Only NextScholar sees these. */
  rated: Record<string, RatingAnswer | "skipped">;
  problems: ProblemReport[];
  homework: HomeworkItem[];
  reports: ParentReport[];
  n: number;
}

export function sampleTutoring(): TutoringState {
  return {
    pack: { packId: "pack8", bought: "2026-10-20" },
    sessions: SAMPLE_SESSIONS.map((s) => ({ ...s })),
    tutorId: "rina",
    rated: { s1: { sessionId: "s1", helpful: 5, bookAgain: true, uncomfortable: false } },
    problems: [],
    homework: SAMPLE_HOMEWORK.map((h) => ({ ...h })),
    reports: SAMPLE_REPORTS.map((r) => ({ ...r })),
    n: 0,
  };
}

let state: TutoringState = sampleTutoring();
const subs = new Set<() => void>();
const set = (f: (s: TutoringState) => TutoringState) => { state = { ...f(state), n: state.n + 1 }; subs.forEach((x) => x()); };

export const tutoringStore = {
  get: () => state,
  subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
  reset() { state = sampleTutoring(); subs.forEach((x) => x()); },
  /** A new pack from the checkout (the preview takes no payment). Starts today; earlier sessions stay on record. */
  buy(packId: PackId) { set((s) => ({ ...s, pack: { packId, bought: TODAY } })); },
  book(tutorId: string, at: string): TutorSession {
    const ses: TutorSession = { id: `b${state.n + 1}-${at}`, tutorId, at, state: "booked", pack: state.pack?.bought };
    set((s) => ({ ...s, sessions: [...s.sessions, ses] }));
    return ses;
  },
  switchTutor(tutorId: string) { set((s) => ({ ...s, tutorId })); },
  rate(id: string, a: RatingAnswer | "skipped") { set((s) => ({ ...s, rated: { ...s.rated, [id]: a } })); },
  /** Demo menu: ask about this session again. */
  unrate(id: string) { set((s) => { const rated = { ...s.rated }; delete rated[id]; return { ...s, rated }; }); },
  report(p: ProblemReport) { set((s) => ({ ...s, problems: [p, ...s.problems] })); },
  setHomework(studentId: string, p: HomeworkPick, note?: string): HomeworkItem {
    const h = makeHomework(p, { id: `h${state.n + 1}`, studentId, tutorId: ME_TUTOR, set: TODAY, note });
    set((s) => ({ ...s, homework: [h, ...s.homework] }));
    return h;
  },
  doneHomework(id: string) { set((s) => ({ ...s, homework: s.homework.map((h) => (h.id === id ? { ...h, done: true } : h)) })); },
  sendReport(r: Omit<ParentReport, "id" | "at">) { set((s) => ({ ...s, reports: [{ ...r, id: `r${s.n + 1}`, at: NOW }, ...s.reports] })); },
  /** The tutor ends a session that's running (the Demo menu's after-session report uses the 2 Nov one). */
  finish(id: string) { set((s) => ({ ...s, sessions: s.sessions.map((x) => (x.id === id ? { ...x, state: "done" as const } : x)) })); },
};

export function useTutoring(): TutoringState {
  return useSyncExternalStore(tutoringStore.subscribe, tutoringStore.get, tutoringStore.get);
}

/* ---------------- words ---------------- */

const DAYS: Record<Lang, string[]> = { en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], id: ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"] };
const MONS: Record<Lang, string[]> = {
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  id: ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"],
};
/** "Sat 7 Nov" (or "Sab 7 Nov"). */
export function dayLabel(iso: string, l: Lang = "en"): string {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  return `${DAYS[l][d.getUTCDay()]} ${d.getUTCDate()} ${MONS[l][d.getUTCMonth()]}`;
}
/** "Sat 7 Nov, 10:00 WIB". */
export function whenLabel(iso: string, l: Lang = "en"): string {
  const t = iso.slice(11, 16);
  return `${dayLabel(iso, l)}, ${l === "id" ? t.replace(":", ".") : t} WIB`;
}
/** "20 Dec 2026". */
export function dateLabel(iso: string, l: Lang = "en"): string {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  return `${d.getUTCDate()} ${MONS[l][d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
