"use client";

import { useRef, useState, type ReactNode } from "react";

import { planGate, usePlanKind } from "../billing/plan-store";
import { LockIcon } from "../components/plan-lock";

import type { Stage } from "../art/hornbill-art";
import { Blocks } from "../components/blocks";
import { isMistakesSection } from "@/lib/reading-layout";
import { HornbillPortrait } from "../components/hornbills";
import type { ContentBlock, Lesson, LessonSection } from "../content/types";
import { checkAnswer, readsAs } from "../lib/answer-check";
import { playSfx } from "../lib/sfx";
import { prefersReducedMotion } from "../lib/viewport";
import { MathsKeys, acceptsExact, insertAtCaret } from "../components/maths-keys";
import { SCROLL_HINT } from "../components/compact";
import { CompactLayer } from "./compact-layer";
import { cx, kb, P, useCompact } from "./learn-ui";
import { FONT_DISPLAY, FONT_TITLE_SB, GAME_BACK, backPlace } from "../components/game-ui";
import { CheckIcon } from "../components/icons";
import { useFocusLook } from "../lib/look";
import { ThinBar } from "../components/calm-app/calm-ui";

/* ------------------------------------------------------------------------------------------------
 * The lesson screen (prototype v25.28, lessonInner): a "lesson path" down the left (video, each part, practice)
 * and the notes on the right: objectives, a video placeholder, then each part of the lesson.
 *   explanation and summary: read, then "Got it"
 *   worked example:          reveal one step at a time, then "How we know it's right" and "Got it"
 *   check yourself:          type an answer with the maths keys; "Reads as" shows it the way you'd write it
 * then "Ready to practise?" which opens the practice paper. Scrolling past a part doesn't count; Got it does.
 * Level 2 lessons aren't written yet: they show a "still being written" card instead.
 * Lesson chat (Dec 2026, LESSON_CHATBOT_PLAN_2026_12.md): "Ask about this lesson" opens the real AI tutor for the
 * whole lesson (it replaced the scripted tutor on "Check yourself" parts). It slides in on the right (480px) and the
 * lesson path hides while it is open, so the notes stay readable. It is told which part is being read (the one at the
 * top of the notes, or the last one the learner used) and which "Check yourself" answers the learner has seen.
 * Phase 19 (phone and tablet): one column. The lesson path becomes a strip on top (back, progress, the parts as
 * chips that scroll sideways, the hornbill's tip), the notes scroll below it (up to 760 px wide), Check sticks to
 * the bottom while its part is in view, and the tutor is a bottom sheet.
 * Phase 35 (grown-up look): the screen is on the study layer (data-ui="study", look.css: Figtree, thin outlines).
 * Explorer keeps one small hornbill tip box in the lesson path; Focus shows no hornbill in the lesson at all, only
 * the tip line.
 * ---------------------------------------------------------------------------------------------- */

const IC: Record<string, React.ReactNode> = {
  explanation: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinejoin="round"><path d="M4 5c3-1 6-1 8 1 2-2 5-2 8-1v14c-3-1-6-1-8 1-2-2-5-2-8-1z" /><path d="M12 6v14" /></svg>,
  worked_example: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="M13 7l4 4" /></svg>,
  active_recall: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round"><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.5v.7" /><circle cx="12" cy="17" r=".6" fill="currentColor" /></svg>,
  summary: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><path d="M5 21V4h11l-2 4 2 4H5" /></svg>,
  video: <svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>,
  practice: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.5" /></svg>,
};
const WORD: Record<string, string> = { explanation: "Read", worked_example: "Worked example", active_recall: "Check yourself", summary: "Summary" };
const label = (s: LessonSection) => (/mistake/i.test(s.title) ? "Watch out" : WORD[s.type] ?? "Read");
/** F-080 (2 Dec 2026): a short lesson name for the H1 (the part before ", including ...", " (" or ";"); the full
 *  syllabus line shows as the grey line under it. Exported for the test. */
export const lessonShort = (t: string) => {
  const cut = t.split(/,\s*(?:including|e\.g\.)\b|,?\s+such as\b|\s\(|;/)[0]!.trim();
  return cut.length >= 8 ? cut : t;
};
const shortTitle = (t: string) => { t = t.replace(/^Worked example: /, ""); return t.charAt(0).toUpperCase() + t.slice(1); };

/* Tailwind for the lesson screen (was learn.css .li-lesson, .lnav, .lcard ...) */
const TITLE_F = FONT_TITLE_SB;
/* Calm islands (Dec 2026): a cream page, white cards with a hairline (16px), the lesson path as a white panel (20px),
 * a thin mint progress line, the practice card as a sea panel, and the page title in Fraunces. */
const DISPLAY_TITLE: React.CSSProperties = { fontFamily: "var(--font-display, Fraunces, Georgia, serif)", fontWeight: 560, letterSpacing: "-0.02em" };
const L = {
  root: "absolute inset-0 z-[20] overflow-hidden bg-[#fffaf0] animate-[li-pin_.28s_ease-out] motion-reduce:animate-none",
  card: "absolute box-border flex flex-col gap-2.5 rounded-[1.25rem] border border-[#e4e1d8] bg-white px-5 py-4",
  back: "cursor-pointer self-start rounded-[10px] border-2 border-[#e2d5b8] bg-white px-2.5 py-1 text-[13px] font-black text-[#0f3d40] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40]",
  eye: "text-[12px] font-black uppercase tracking-[.08em] text-[#4e6667]",
  small: "m-0 text-[13px] text-[#4e6667]",
  stone: "flex w-full cursor-pointer items-center gap-2.5 rounded-[0.75rem] border border-transparent bg-transparent px-2 py-1.5 text-left text-[#0f3d40] hover:border-[#e4e1d8] hover:bg-[#fbfaf7] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40]",
  stoneIcon: (bg: string) => cx("flex h-[30px] w-[30px] flex-none items-center justify-center rounded-full font-black [&_svg]:h-[17px] [&_svg]:w-[17px]", bg),
  stoneText: "flex min-w-0 flex-col [&_b]:overflow-hidden [&_b]:text-ellipsis [&_b]:whitespace-nowrap [&_b]:text-[13px] [&_b]:leading-[1.2] [&_em]:text-[11px] [&_em]:font-extrabold [&_em]:not-italic [&_em]:text-[#4e6667]",
  /** a lesson card; tone: "ok" once done (teal border), "practice" for the last card */
  lcard: (tone: "" | "ok" | "practice" = "", pad = true) => cx("flex max-w-[820px] scroll-mt-3 flex-col gap-2.5 text-[#0f3d40]",
    tone === "practice" ? "rounded-[1.5rem] border-0 bg-[#e6f0ef]" : "rounded-[1rem] border bg-white",
    tone === "ok" ? "border-[#17796f]" : tone === "practice" ? "" : "border-[#e4e1d8]", pad && "px-[22px] py-4"),
  h2: `m-0 ${TITLE_F} text-[22px]`,
  chip: (bg: string) => cx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-[3px] text-[12px] font-extrabold text-[#0f3d40] [&_svg]:h-[14px] [&_svg]:w-[14px]", bg),
  /** lesson text (28 Dec 2026 reading layout): about 70 characters a line, 1.7 line height */
  text: "text-[16px] leading-[1.7] max-w-[70ch]",
  prompt: "rounded-[0.75rem] border-l-[3px] border-[#1b7f88] bg-[#fbfaf7] px-3.5 py-2.5",
};
/* phase 19: phone and tablet */
const LC = {
  root: "@container absolute inset-0 flex flex-col overflow-hidden bg-[#fffaf0] animate-[li-pin_.28s_ease-out] motion-reduce:animate-none",
  strip: "flex flex-none flex-col gap-1.5 border-b border-[#e4e1d8] bg-[#fffaf0] px-3 pb-2 pt-2",
  stones: `-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-1 [scrollbar-width:thin] ${SCROLL_HINT}`,
  stone: "flex min-h-[44px] flex-none cursor-pointer items-center gap-2 whitespace-nowrap rounded-full border border-[#e4e1d8] bg-white py-1 pl-1 pr-3 text-left text-[13px] font-extrabold text-[#0f3d40] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40]",
  main: "flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-2.5 pb-10 pt-3 scroll-smooth motion-reduce:scroll-auto [&>*]:mx-auto [&>*]:w-full [&>*]:max-w-[760px]",
};
const QFB = "min-h-[22px] rounded-[12px] p-0 text-[14px] font-extrabold";
const CHIP_BG: Record<string, string> = { worked_example: "bg-[#e6f0ef]", active_recall: "bg-[#fdf0d5]", summary: "bg-[#e5f2ee]" };

/** The lesson on real data (port slice 2): progress and marking come from the learning API (api/use-live-lesson.ts).
 *  Without it the screen runs on the preview's snapshot, as before. */
export interface LessonLive {
  /** Sections the server has recorded as done. */
  done: ReadonlySet<string>;
  /** Mark a section done or not done on the server. */
  setCompleted: (sectionKey: string, completed: boolean) => void;
  /** "Check yourself", marked on the server. `error` is a format problem; `feedback` comes with a right answer. */
  checkRecall: (sectionKey: string, answer: string) => Promise<{ correct: boolean; error: string | null; feedback: ContentBlock[] }>;
  /** A save that failed, to show instead of the tip. */
  saveError: string | null;
  startPractice: () => void;
  practiceBusy: boolean;
  practiceError: string | null;
  /** Null when practice can start; otherwise why it can't. */
  practiceUnavailable: string | null;
  /** Show the "draft notes" pill (development previews only). */
  showDraftPill: boolean;
}

/** Where the learner is on the page, sent with each lesson-chat message. */
export interface LessonTutorWhere {
  current_section_key: string | null;
  revealed_recall_section_keys: string[];
}

export interface LessonScreenProps {
  lesson: Lesson | null;
  /** Lesson number on the island and how many there are. */
  position: number;
  count: number;
  /** Shown while the lesson isn't written yet. */
  plannedTitle: string;
  islandLabel: string;
  stage: Stage;
  onBack: () => void;
  onPractice: () => void;
  /** Level 2 placeholder: "Pretend I finished it". Not offered on real data. */
  onSkip?: () => void;
  live?: LessonLive;
  /** "Ask about this lesson" (real data only): renders the live tutor panel. */
  lessonTutor?: (o: { open: boolean; onClose: () => void; where: () => LessonTutorWhere }) => ReactNode;
}

export function LessonScreen(props: LessonScreenProps) {
  return <CompactLayer><LessonInner {...props} /></CompactLayer>;
}

function LessonInner({ lesson, position, count, plannedTitle, islandLabel, stage, onBack, onPractice, onSkip, live, lessonTutor }: LessonScreenProps) {
  const compact = useCompact();
  const focus = useFocusLook(); /* phase 35 */
  const [localDone, setDone] = useState<Record<string, boolean>>({});
  /* port slice 2: on real data the server's record is the only one */
  const done: Record<string, boolean> = live ? Object.fromEntries([...live.done].map((k) => [k, true])) : localDone;
  const [steps, setSteps] = useState<Record<string, number>>({});
  const [recall, setRecall] = useState<Record<string, { val: string; ok: boolean; tries: number; msg?: string; busy?: boolean; feedback?: ContentBlock[] }>>({});
  const mainRef = useRef<HTMLDivElement>(null);
  /** "Ask about this lesson" is open */
  const [tutorOpen, setTutorOpen] = useState(false);
  const free = usePlanKind() === "free"; /* the AI tutor, and so the lesson chat, is locked on the free plan */
  /** the part the learner is reading: the one at the top of the notes, or the last one they used */
  const sectionRef = useRef<string | null>(null);
  const reading = (k: string) => { sectionRef.current = k; };
  /* "Check yourself" answers count as seen once answered right (now, or on an earlier visit) */
  const where = (): LessonTutorWhere => ({
    current_section_key: sectionRef.current,
    revealed_recall_section_keys: (lesson?.sections ?? [])
      .filter((s) => s.type === "active_recall" && (recall[s.stable_key]?.ok || done[s.stable_key]))
      .map((s) => s.stable_key),
  });
  const onNotesScroll = () => {
    const pane = mainRef.current;
    if (!pane || !lesson) return;
    const top = pane.getBoundingClientRect().top + 96;
    let current: string | null = null;
    for (const s of lesson.sections) {
      const el = document.getElementById(`ls-${s.stable_key}`);
      if (el && el.getBoundingClientRect().top <= top) current = s.stable_key;
    }
    if (current) sectionRef.current = current;
  };
  const back = <button className={GAME_BACK} type="button" onClick={onBack}>‹ Back to {backPlace(islandLabel)}</button>;

  if (!lesson) {
    return (
      <div className={compact ? LC.root : L.root} data-li-learn={compact || undefined} data-ui="study">
        <div className={cx(L.card, compact ? "left-3 right-3 top-3 mx-auto max-w-[600px] [&>div:last-child]:flex [&>div:last-child]:flex-wrap [&>div:last-child]:gap-2" : "left-[340px] top-[150px] w-[600px]")}>
          {back}
          <span>Lesson {position} of {count}</span>
          <h1 className={`m-0 ${FONT_DISPLAY} ${compact ? "text-[24px]" : "text-[30px]"}`}>{lessonShort(plannedTitle)}</h1>
          <div className="flex items-center gap-3.5">
            {!focus && <span className="flex-none [&_svg]:block"><HornbillPortrait stage={stage} size={compact ? 56 : 72} /></span>}
            <div className="flex flex-col items-start gap-1.5">
              <span className="justify-self-start whitespace-nowrap rounded-full border-2 border-[#9bdccf] bg-[#e3f2f3] px-[9px] py-[3px] text-[11px] font-black text-[#0f3d40]">Still being written</span>
              <p className="m-0 text-[15px] text-[#4e6667]">{live ? "The notes for this lesson aren't ready yet." : "The team is writing Level 2 now. Each lesson is checked by a former scholar before it appears here, in the same layout as Level 1."}</p>
            </div>
          </div>
          <div>{!live && onSkip && <button className={kb()} type="button" onClick={onSkip}>Pretend I finished it</button>}<button className={kb("g")} type="button" onClick={onBack}>Back to the island</button></div>
        </div>
      </div>
    );
  }

  const total = lesson.sections.length, dn = lesson.sections.filter((s) => done[s.stable_key]).length, left = total - dn;
  const jump = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
  const got = (k: string) => { reading(k); return live ? live.setCompleted(k, true) : setDone((d) => ({ ...d, [k]: true })); };
  const notDone = (k: string) => (live ? live.setCompleted(k, false) : setDone((d) => { const n = { ...d }; delete n[k]; return n; }));
  const tip = live?.saveError ? live.saveError : dn >= total ? "All parts done! Practice is next." : dn ? `${dn} of ${total} done. Nice and steady.` : "Tap Got it when a part makes sense. Just scrolling past doesn't count.";
  const nPractice = lesson.required_practice ?? 9;

  const check = (s: Extract<LessonSection, { type: "active_recall" }>) => {
    const r = recall[s.stable_key] ?? { val: "", ok: false, tries: 0 };
    reading(s.stable_key);
    if (!r.val.trim()) return setRecall((x) => ({ ...x, [s.stable_key]: { ...r, msg: "Type your answer first." } }));
    if (live) {
      /* port slice 2: marked on the server; the typed answer stays while it is checked.
         Results merge into the latest state so typing done meanwhile is never overwritten. */
      if (r.busy) return;
      setRecall((x) => ({ ...x, [s.stable_key]: { ...r, busy: true, msg: undefined } }));
      void live.checkRecall(s.stable_key, r.val).then(
        ({ correct: right, error, feedback }) => {
          if (right) { playSfx("right"); setRecall((x) => ({ ...x, [s.stable_key]: { ...(x[s.stable_key] ?? r), ok: true, busy: false, msg: undefined, feedback } })); return; }
          if (error) { setRecall((x) => ({ ...x, [s.stable_key]: { ...(x[s.stable_key] ?? r), busy: false, msg: error } })); return; }
          playSfx("wrong");
          const tries = r.tries + 1;
          setRecall((x) => ({ ...x, [s.stable_key]: { ...(x[s.stable_key] ?? r), tries, busy: false, msg: tries > 1 ? "Not yet. Look back at the worked example above, then try again." : "Not quite. Check your working and try again." } }));
        },
        () => setRecall((x) => ({ ...x, [s.stable_key]: { ...(x[s.stable_key] ?? r), busy: false, msg: "Could not check that. Try again." } })),
      );
      return;
    }
    if (s.response && checkAnswer(s.response, r.val)) { playSfx("right"); setRecall((x) => ({ ...x, [s.stable_key]: { ...r, ok: true, msg: undefined } })); got(s.stable_key); return; }
    playSfx("wrong");
    const tries = r.tries + 1;
    setRecall((x) => ({ ...x, [s.stable_key]: { ...r, tries, msg: tries > 1 ? "Not yet. Look back at the worked example above, then try again." : "Not quite. Check your working and try again." } }));
  };

  const tutorS = Boolean(lessonTutor && tutorOpen);
  const toggleTutor = () => {
    const k = sectionRef.current;
    setTutorOpen((o) => !o);
    /* keep the part being read in view once the notes column narrows (scroll the notes only, not the page) */
    if (k) window.setTimeout(() => { const el = document.getElementById(`ls-${k}`), pane = mainRef.current; if (el && pane) pane.scrollTo({ top: el.offsetTop - pane.offsetTop - 8 }); }, 0);
  };

  return (
    <div className={compact ? LC.root : L.root} data-li-learn={compact || undefined} data-ui="study">
      {lessonTutor && (
        <div className={!tutorS || compact ? "contents" : "absolute bottom-6 right-6 top-6 z-[3] w-[480px] [&>aside]:h-full [&>aside]:shadow-[0_8px_24px_rgba(10,42,44,.18)]"}>
          {lessonTutor({ open: tutorOpen, onClose: () => setTutorOpen(false), where })}
        </div>
      )}
      {compact && (
        <nav className={LC.strip} aria-label="Lesson parts">
          <div className="flex items-center gap-2">
            {back}
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <ThinBar value={dn / total} label={`${dn} of ${total} parts done`} />
              <span className={L.small}>{dn} of {total} parts done</span>
            </div>
          </div>
          <ol className={cx(LC.stones, "m-0 list-none")}>
            {!live && <li><button type="button" className={LC.stone} onClick={() => jump("lvideo")}><span className={L.stoneIcon("bg-[#d6efe9]")}>{IC.video}</span>Video</button></li>}
            {lesson.sections.map((s, i) => {
              const ok = !!done[s.stable_key];
              return <li key={s.stable_key}><button type="button" className={LC.stone} aria-label={`${shortTitle(s.title)} (${label(s)})${ok ? ", done" : ""}`} onClick={() => { reading(s.stable_key); jump(`ls-${s.stable_key}`); }}><span className={L.stoneIcon(ok ? "bg-[#1b7f88] text-white" : "bg-[#f2e6c9]")}>{ok ? <CheckIcon /> : IC[s.type] ?? IC.explanation}</span>{i + 1}. {label(s)}</button></li>;
            })}
            <li><button type="button" className={LC.stone} onClick={() => jump("lpractice")}><span className={L.stoneIcon("bg-[#f2a93b]")}>{IC.practice}</span>Practice</button></li>
          </ol>
          <div className="flex items-center gap-2">{!focus && <span className="h-10 w-10 flex-none overflow-hidden rounded-full bg-[#e9f6f3] [&_svg]:mx-auto [&_svg]:block"><HornbillPortrait stage={stage} size={38} mood={dn ? "happy" : "calm"} /></span>}<span className="text-[13px]" role="status">{tip}</span></div>
        </nav>
      )}
      {!tutorS && !compact && <nav className={cx(L.card, "left-6 top-6 h-[752px] w-[292px]")} aria-label="Lesson parts">
        <span className="text-[15px] font-extrabold">Lesson path</span>
        <div className="flex flex-col gap-1">
          <ThinBar value={dn / total} label={`${dn} of ${total} parts done`} />
          <span className={L.small}>{dn} of {total} parts done</span>
        </div>
        <ol className="m-0 flex min-h-0 flex-1 list-none flex-col gap-1 overflow-y-auto p-0">
          {!live && <li><button type="button" className={L.stone} onClick={() => jump("lvideo")}><span className={L.stoneIcon("bg-[#d6efe9]")}>{IC.video}</span><span className={L.stoneText}><b>Video</b><em>Coming soon</em></span></button></li>}
          {lesson.sections.map((s) => {
            const ok = !!done[s.stable_key];
            return (
              <li key={s.stable_key}>
                <button type="button" className={L.stone} onClick={() => { reading(s.stable_key); jump(`ls-${s.stable_key}`); }}>
                  <span className={L.stoneIcon(ok ? "bg-[#1b7f88] text-white" : "bg-[#f2e6c9]")}>{ok ? <CheckIcon /> : IC[s.type] ?? IC.explanation}</span>
                  <span className={L.stoneText}><b>{shortTitle(s.title)}</b><em>{label(s)}</em></span>
                </button>
              </li>
            );
          })}
          <li><button type="button" className={L.stone} onClick={() => jump("lpractice")}><span className={L.stoneIcon("bg-[#f2a93b]")}>{IC.practice}</span><span className={L.stoneText}><b>Practice</b><em>{nPractice} questions</em></span></button></li>
        </ol>
        {/* phase 35: Explorer keeps one small tip box with the hornbill; Focus keeps the tip line only */}
        <div className="flex items-center gap-2.5 rounded-[0.75rem] bg-[#e6f0ef] px-3 py-2.5">{!focus && <span className="h-11 w-11 flex-none overflow-hidden rounded-full bg-white [&_svg]:mx-auto [&_svg]:block"><HornbillPortrait stage={stage} size={42} mood={dn ? "happy" : "calm"} /></span>}<span className="text-[13px]" role="status">{tip}</span></div>
      </nav>}

      <div className={compact ? LC.main : cx("absolute bottom-0 top-6 flex flex-col gap-6 overflow-y-auto pb-10 pl-0 pr-3 pt-0 scroll-smooth motion-reduce:scroll-auto", tutorS ? "left-6 right-[520px]" : "left-[336px] right-6")} ref={mainRef} onScroll={lessonTutor ? onNotesScroll : undefined}>
        <header className="flex flex-col gap-1.5 px-1 pb-0 pt-1">
          {!compact && back}
          <span className={L.eye}>Lesson {position} of {count} · about {lesson.minutes} min{lesson.status !== "reviewed" && lesson.status !== "published" && (!live || live.showDraftPill) ? <> · <span className="rounded-[6px] bg-[#f3ead6] px-1.5 py-px normal-case tracking-[0] text-[#4e6667]">draft notes</span></> : null}</span>
          <h1 className={`m-0 ${compact ? "text-[26px]" : "text-[34px]"} max-w-[30ch] leading-[1.12] text-[#0f3d40] [text-wrap:balance]`} style={DISPLAY_TITLE}>{lessonShort(lesson.title)}</h1>
          {lessonShort(lesson.title) !== lesson.title && <p className="m-0 max-w-[68ch] text-[14px] font-semibold text-[#4e6667]">{lesson.title}</p>}
          <p className="m-0 max-w-[68ch] text-[16px] text-[#4e6667]">{lesson.summary}</p>
          {lessonTutor && <button className={cx(P.ask, "self-start")} type="button" aria-pressed={tutorOpen} onClick={() => { if (!tutorOpen && planGate("tutor")) return; toggleTutor(); }}>{free && <LockIcon size={13} />}Ask about this lesson</button>}
          <div className="max-w-[760px] rounded-[1rem] border border-[#e4e1d8] bg-white px-4 py-3 text-[14px] text-[#0f3d40]"><b>By the end you can</b><ul className="mb-0 mt-1 flex flex-col gap-0.5 pl-5">{lesson.objectives.map((o) => <li key={o}>{o}</li>)}</ul></div>
        </header>

        {/* T4-35: no video host yet, so a one-line note instead of a play button that does nothing (T4-05: no
            internal notes on student screens) */}
        {!live && <section className={cx(L.lcard("", false), "flex-none flex-row! items-center gap-3", compact ? "px-4 py-3" : "px-[22px] py-3")} id="lvideo">
          <span className={L.stoneIcon("bg-[#d6efe9]")} aria-hidden>{IC.video}</span>
          <p className="m-0 text-[15px] text-[#0f3d40]"><b>Video coming soon.</b> <span className="text-[#4e6667]">A 5 to 8 minute video with captions and a transcript.</span></p>
        </section>}

        {lesson.sections.map((s) => {
          const ok = !!done[s.stable_key];
          return (
            <section key={s.stable_key} className={cx(L.lcard(ok ? "ok" : "", !compact), compact && "px-3.5 py-3.5")} id={`ls-${s.stable_key}`}>
              <div className="flex items-center justify-between"><span className={L.chip(CHIP_BG[s.type] ?? "bg-[#f2e6c9]")}>{IC[s.type]}{label(s)}</span>{ok && <span className="text-[13px] font-black text-[#1b7f88]">Done <CheckIcon /></span>}</div>
              <h2 className={L.h2}>{s.title}</h2>
              {s.type === "worked_example" ? (() => {
                const shown = steps[s.stable_key] ?? 1;
                return (
                  <>
                    <div className={L.prompt}><Blocks blocks={s.prompt} className={L.text} lesson /></div>
                    <ol className="m-0 flex list-none flex-col gap-2 p-0">
                      {s.steps.slice(0, shown).map((st, k) => <li key={k} className="flex animate-[li-pin_.3s_ease-out] items-start gap-2.5 rounded-[0.75rem] border border-[#e4e1d8] bg-white px-3 py-2 motion-reduce:animate-none"><span className="flex h-[26px] w-[26px] flex-none items-center justify-center rounded-full bg-[#1b7f88] text-[13px] font-black text-white">{k + 1}</span><div className="min-w-0 flex-1"><Blocks blocks={st.content} className={L.text} lesson /></div></li>)}
                    </ol>
                    {shown < s.steps.length
                      ? <button className={kb("s", false, "self-start")} type="button" onClick={() => { reading(s.stable_key); setSteps((x) => ({ ...x, [s.stable_key]: shown + 1 })); }}>Show step {shown + 1} of {s.steps.length}</button>
                      : <>
                          {s.verification_note && <div className="rounded-[0.75rem] bg-[#e5f2ee] px-3.5 py-2.5 text-[14px]"><b>How we know it&apos;s right</b> {s.verification_note}</div>}
                          {!ok && <button className={kb("", false, "self-start")} type="button" onClick={() => got(s.stable_key)}>Got it</button>}
                        </>}
                  </>
                );
              })() : s.type === "active_recall" ? (() => {
                const r = recall[s.stable_key] ?? { val: "", ok: false, tries: 0 };
                const id = `rIn-${s.stable_key}`;
                const setVal = (val: string) => setRecall((x) => ({ ...x, [s.stable_key]: { ...r, val, msg: undefined } }));
                return (
                  <>
                    <div className={L.prompt}><Blocks blocks={s.prompt} className={L.text} lesson /></div>
                    {r.ok ? <div className="flex flex-wrap items-center gap-3"><div className={cx(QFB, "min-w-0 flex-1 border-l-[3px] border-[#17796f] pl-3 text-[#17796f]")}><Blocks blocks={s.feedback ?? r.feedback ?? []} /></div></div> : (
                      <div className="flex flex-col gap-2">
                        <input className={cx("rounded-[0.75rem] border-[1.5px] bg-white px-3.5 py-2.5 text-[22px] font-extrabold tracking-[.02em] text-[#0f3d40] focus:border-[#1b7f88] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#f2a93b]", r.tries > 0 && !r.ok && !r.msg?.startsWith("Type") ? "border-[#b5462d]" : "border-[#d6d2c6]")} type="text" id={id} aria-invalid={(r.tries > 0 && !r.ok) || undefined} aria-describedby={`${id}-msg`} autoComplete="off" spellCheck={false} placeholder="Type your answer" aria-label="Your answer"
                          value={r.val} onChange={(e) => setVal(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") check(s); }} />
                        <MathsKeys size="lg" exact={acceptsExact(s.response) || Boolean(s.exact)} onKey={(k) => { const el = document.getElementById(id) as HTMLInputElement | null; if (el) setVal(insertAtCaret(el, k)); }} />
                        <div className="min-h-[64px] rounded-[0.75rem] bg-[#e6f0ef] px-3.5 py-2"><span>Reads as</span><div className="li-title font-ns text-[22px] text-[#0f3d40] [&_sup]:text-[.6em]" dangerouslySetInnerHTML={{ __html: r.val ? readsAs(r.val) : '<span class="small">Start typing. You will see it here the way you would write it.</span>' }} /></div>
                        <div id={`${id}-msg`} className={cx(QFB, "text-[#9a3a24]")} role="status">{r.msg}</div>
                        <div className={cx("flex flex-wrap items-center gap-3", compact && "sticky bottom-0 z-[2] -mx-4 border-t border-[#e4e1d8] bg-white px-4 py-2")}>
                          <button className={kb("", false)} type="button" disabled={r.busy} onClick={() => check(s)}>{r.busy ? "Checking" : "Check"}</button>
                        </div>
                      </div>
                    )}
                  </>
                );
              })() : (
                <>
                  <Blocks blocks={s.blocks} className={L.text} lesson mistakes={isMistakesSection(s.title)} />
                  {ok
                    ? <button className={cx("cursor-pointer self-start px-0 py-0.5 text-[13px] font-extrabold text-[#4e6667] underline", compact && "min-h-[44px]")} type="button" onClick={() => notDone(s.stable_key)}>Mark as not done</button>
                    : <button className={kb("", false, "self-start")} type="button" onClick={() => got(s.stable_key)}>Got it</button>}
                </>
              )}
            </section>
          );
        })}

        <section className={cx(L.lcard("practice"), "[&_p]:m-0 [&_p]:text-[15px]")} id="lpractice">
          <div className="flex items-center justify-between"><span className={L.chip("bg-white")}>{IC.practice}Practice</span></div>
          <h2 className={L.h2}>Ready to practise?</h2>
          <p>{nPractice} exam-style questions, with 2 hints each. Finishing the paper opens the next lesson. Score 60% for <b>Familiar</b> on the skill meter, 80% for <b>Solid</b>.</p>
          {left > 0 && <p>You have {left} part{left === 1 ? "" : "s"} left to read. You can still start now.</p>}
          {live?.practiceUnavailable
            ? <p role="status">{live.practiceUnavailable}</p>
            : <div><button className={kb()} type="button" disabled={live?.practiceBusy} onClick={live ? live.startPractice : onPractice}>{live?.practiceBusy ? "Starting practice" : "Start practice"}</button></div>}
          {live?.practiceError && <p role="alert" className="text-[#9a3a24]">{live.practiceError}</p>}
        </section>
      </div>
    </div>
  );
}
