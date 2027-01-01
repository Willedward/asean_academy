"use client";

import { planGate, usePlan } from "../../billing/plan-store";
import { TutorLockLabel } from "../../components/plan-lock";
import { useEffect, useRef, useState } from "react";

import { type Stage } from "../../art/hornbill-art";
import { HornbillPortrait } from "../../components/hornbills";
import { useFocusLook } from "../../lib/look";
import { englishLesson, englishQuestion, moduleOfLesson, ROUTINE_MODULES, SECTION_NAME, type EnglishQuestion, type LessonSection } from "../../lib/english-course";
import { cx, kb, P, useCompact } from "../learn-ui";
import { SCROLL_HINT } from "../../components/compact";
import { TutorPanel } from "../tutor-panel";
import { englishTutorSource } from "../tutor-source";
import { ChestWordsContext, previewChestWords } from "./chest-text";
import { EnglishQuestionView } from "./english-question";
import { E, TITLE_FONT } from "./english-ui";
import { emptyQState, isDone, learnScore, type EnglishQState, type QuestionScore } from "./english-marking";
import { boxLessonText, REVEAL_SECTIONS, type BoxTone, type LessonBox } from "./lesson-text";
import { GAME_BACK, backPlace } from "../../components/game-ui";
import { CheckIcon, GlyphIcon } from "../../components/icons";
import { differs, englishLessonTitle } from "../../lib/child-titles";
import { WritingTaskView } from "./writing-task"; // NEW (4 Dec 2026): written tasks in rebuilt lessons
import { emptyWriting, writingDone, type WritingState } from "../../lib/writing-check";

/* ------------------------------------------------------------------------------------------------
 * An English lesson (William's fixed 7-part shape: warm up, learn it, worked example, try it with help, on your
 * own, spot the mistake, check yourself). A step rail down the left, one section at a time on the right.
 * Questions sit inside their section in learn mode (hints, feedback as the question says). You can't go past
 * a section until its questions are answered. The exit ticket ends with a done card: the lesson score
 * (parts right first time, out of all parts in the lesson), "Practise more" and "Back to the harbour".
 * A lesson that isn't written yet shows a "still being written" card with its planned title.
 * In the app the marking and the retry queue come from William's English practice API.
 * 3 Nov 2026 polish (from the RevisionDojo research, front end only, William's content unchanged):
 *   labelled boxes (Key idea, Example, Watch out, Step, Mistake type), guessed by lesson-text.ts boxLessonText;
 *   "Learn it" and "Worked example" reveal one idea per tap (older ones fade), with "Show all";
 *   a routine strip on top: the stop's lessons as steps, this one lit (E3 is labelled a routine);
 *   a coloured bar at the foot of a part once its questions are checked, with the Next button.
 * Phase 17: an "AI tutor" button under each question. The tutor slides in on the right (480px); the step rail
 * hides while it is open so the lesson card stays readable. It closes when you change part.
 * ---------------------------------------------------------------------------------------------- */

/** scores: each question's marks (first check), so missed chest words can go back down the ladder (QA T2-22). */
export interface EnglishLessonResult { lessonKey: string; right: number; total: number; scores: QuestionScore[] }

export interface EnglishLessonScreenProps {
  lessonKey: string;
  /** Shown while the lesson isn't written yet. */
  plannedTitle?: string;
  /** e.g. "E1 Vocabulary", on the back button. */
  moduleLabel: string;
  stage: Stage;
  onClose: () => void;
  /** Called from the done card (both buttons), and from the placeholder's "Back to the harbour" is onClose. */
  onDone: (result: EnglishLessonResult) => void;
  /** "Practise more" on the done card (called after onDone). Hidden when not given. */
  onPractise?: () => void;
  onReport?: (questionKey: string) => void;
}

const L = {
  card: "absolute box-border flex flex-col gap-2.5 rounded-[20px] border-[3px] border-b-[6px] border-ns-dark bg-[#fffaf0] px-5 py-4",
  back: "cursor-pointer self-start rounded-[10px] border-2 border-[#e2d5b8] bg-white px-2.5 py-1 text-[13px] font-black text-[#0f3d40] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40]",
  stone: (now: boolean) => cx(
    "flex w-full items-center gap-2.5 rounded-[16px] border-2 px-2.5 py-1.5 text-left text-[#0f3d40] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40] enabled:cursor-pointer disabled:cursor-not-allowed disabled:border-dashed disabled:text-ns-muted",
    now ? "border-[#e07a5f] bg-[#fdeee9]" : "border-[#efe4cc] bg-white enabled:hover:border-[#e07a5f]",
  ),
  stoneIcon: (tone: "done" | "now" | "") => cx("flex h-[30px] w-[30px] flex-none items-center justify-center rounded-full text-[13px] font-black",
    tone === "done" ? "bg-[#1b7f88] text-white" : tone === "now" ? "bg-[#b5462d] text-white" : "bg-[#f2e6c9] text-[#4e6667]"),
  stoneText: "flex min-w-0 flex-col [&_b]:overflow-hidden [&_b]:text-ellipsis [&_b]:whitespace-nowrap [&_b]:text-[13px] [&_b]:leading-[1.2] [&_em]:overflow-hidden [&_em]:text-ellipsis [&_em]:whitespace-nowrap [&_em]:text-[11px] [&_em]:font-extrabold [&_em]:not-italic [&_em]:text-[#4e6667]",
  lcard: (ok: boolean) => cx("flex max-w-[880px] flex-col gap-3 rounded-[20px] border-[3px] border-b-[6px] bg-[#fffaf0] px-[22px] py-4 text-[#0f3d40]", ok ? "border-[#1b7f88]" : "border-ns-dark"),
  h2: `m-0 ${TITLE_FONT} text-[26px] leading-[1.15]`,
  text: "m-0 max-w-[70ch] text-[17px] leading-[1.6]",
  term: "flex max-w-[72ch] gap-3 rounded-[12px] border-2 border-[#efe4cc] bg-white px-3.5 py-2.5 text-[16px] leading-[1.5]",
  termName: "min-w-[120px] max-w-[160px] flex-none font-black text-[#8f3b23]",
  example: "max-w-[72ch] rounded-[10px] border-l-[5px] border-[#e07a5f] bg-white px-3.5 py-2.5 text-[16px] leading-[1.55]",
  qsheet: "rounded-[20px] border-2 border-[#efe4cc] bg-white px-5 py-4",
};

/* phase 19: phone and tablet. One column: a strip on top (back, title, progress, the steps as chips that scroll
 * sideways, the hornbill's tip), the part below (up to 760 px wide), Back / Next stuck to the bottom of the part,
 * and the tutor as a bottom sheet. */
const LC = {
  root: "@container absolute inset-0 z-[20] flex flex-col overflow-hidden bg-[linear-gradient(#d7ecf2,#fffaf0_42%)] font-ns font-bold text-[#0f3d40] animate-[li-pin_.28s_ease-out] motion-reduce:animate-none",
  strip: "flex flex-none flex-col gap-1.5 border-b-2 border-[#efe4cc] bg-[#fffaf0] px-3 pb-2 pt-2",
  back: "flex min-h-[44px] max-w-full cursor-pointer items-center self-start truncate rounded-[10px] border-2 border-[#e2d5b8] bg-white px-2.5 py-1 text-[13px] font-black text-[#0f3d40]",
  stones: `-mx-3 m-0 flex list-none gap-1.5 overflow-x-auto px-3 pb-1 [scrollbar-width:thin] ${SCROLL_HINT}`,
  stone: (now: boolean) => cx("flex min-h-[44px] flex-none items-center gap-2 whitespace-nowrap rounded-[16px] border-2 px-2 py-1 text-[13px] font-black text-[#0f3d40] enabled:cursor-pointer disabled:cursor-not-allowed disabled:border-dashed disabled:text-ns-muted",
    now ? "border-[#e07a5f] bg-[#fdeee9]" : "border-[#efe4cc] bg-white"),
  main: "flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-3 pb-10 pt-3 [&>*]:mx-auto [&>*]:w-full [&>*]:max-w-[760px]",
};

/** colour of each labelled box: [border/fill classes, label colour, icon] */
const TONE: Record<Exclude<BoxTone, "plain">, [string, string, string]> = {
  key: ["border-[#c9b8f0] bg-[#f4efff]", "text-[#5b3fb0]", "★"],
  example: ["border-[#b9d8f2] bg-[#eef6fd]", "text-[#1f5f99]", "i"],
  warn: ["border-[#f2b8ab] bg-[#fff0ec]", "text-[#b33a22]", "!"],
  tip: ["border-[#f1d38c] bg-[#fff7df]", "text-[#8a5d00]", "✓"],
  step: ["border-[#a9dcd6] bg-[#eefaf8]", "text-[#11666e]", "→"],
  mistake: ["border-[#f2b8ab] bg-white", "text-[#b33a22]", "✗"],
};
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function Box({ b, faded, wide }: { b: LessonBox; faded?: boolean; wide?: boolean }) {
  /* phase 19: one column on a phone (the two-column mistakes grid needs 560 px) */
  const span = useCompact() ? "@min-[560px]:col-span-2" : "col-span-2";
  const fade = faded ? "opacity-55" : "animate-[li-q3rise_.35s_ease-out_both] motion-reduce:animate-none";
  if (b.tone === "plain") return <p className={cx(L.text, fade, wide && span)}>{b.text}</p>;
  const [box, ink, icon] = TONE[b.tone];
  return (
    <div className={cx("flex max-w-[72ch] flex-col gap-1 rounded-[16px] border-2 px-3.5 py-2.5 text-[16px] leading-[1.55] transition-opacity duration-300", box, fade, wide && span)}>
      <span className={cx("flex items-center gap-1.5 text-[12px] font-black uppercase tracking-[.07em]", ink)}>
        <i className="flex h-[18px] w-[18px] items-center justify-center rounded-full bg-white text-[11px] not-italic shadow-[inset_0_0_0_1.5px_currentColor]" aria-hidden><GlyphIcon g={icon} /></i>{b.label}
      </span>
      {b.term ? <div><b className={ink}>{b.term}.</b> {cap(b.text)}</div> : <div>{b.text}</div>}
    </div>
  );
}

/** One part's text: every box at once, or one idea per tap (shown = how many are visible). */
function SectionText({ s, shown }: { s: LessonSection; shown?: number }) {
  const compact = useCompact();
  const bits = boxLessonText(s.content, s.section_type);
  const visible = shown === undefined ? bits : bits.slice(0, shown);
  const grid = s.section_type === "error_classification" && bits.filter((b) => b.tone === "mistake").length >= 3;
  return (
    <div className={cx(grid ? (compact ? "grid grid-cols-1 gap-2.5 @min-[560px]:grid-cols-2" : "grid max-w-[860px] grid-cols-2 gap-2.5") : "flex flex-col gap-2.5")}>
      {visible.map((b, i) => <Box key={i} b={b} faded={shown !== undefined && shown < bits.length && i < visible.length - 1} wide={grid && b.tone !== "mistake"} />)}
    </div>
  );
}

/** The stop's lessons as steps along the top, this one lit. */
function RoutineStrip({ lessonKey }: { lessonKey: string }) {
  const at = moduleOfLesson(lessonKey);
  if (!at) return null;
  const { module: m, position } = at;
  const routine = ROUTINE_MODULES.has(m.module_code);
  return (
    <nav className="flex max-w-[880px] flex-wrap items-center gap-1.5 rounded-[16px] border-2 border-[#efe4cc] bg-white/80 px-3 py-2" aria-label={routine ? `The ${m.module_code} routine` : `${m.module_code} steps`}>
      <span className={cx(E.eye, "mr-1")}>{routine ? `The ${m.module_code} routine` : `${m.module_code} steps`}</span>
      {m.lessons.map((l, i) => {
        const now = l.position === position;
        return (
          <span key={l.stable_key} className="flex items-center gap-1.5">
            {i > 0 && <span className="text-[#c9bb9c]" aria-hidden>›</span>}
            <span aria-current={now ? "step" : undefined} className={cx("rounded-full px-2.5 py-[3px] text-[13px] font-extrabold",
              now ? "bg-[#b5462d] text-white" : l.position < position ? "bg-[#e1f2ef] text-[#11666e]" : "bg-[#f3ead6] text-[#5f5a4d]")}>
              {l.position}. {englishLessonTitle(l.stable_key, l.title)}
            </span>
          </span>
        );
      })}
    </nav>
  );
}

export function EnglishLessonScreen({ lessonKey, plannedTitle, moduleLabel, stage, onClose, onDone, onPractise, onReport }: EnglishLessonScreenProps) {
  const compact = useCompact();
  const lesson = englishLesson(lessonKey);
  const [step, setStep] = useState(0);
  const [reached, setReached] = useState(0);
  const [qs, setQs] = useState<Record<string, EnglishQState>>({});
  /** NEW: the student's writing in each written task (by task key) */
  const [ws, setWs] = useState<Record<string, WritingState>>({});
  const [finished, setFinished] = useState(false);
  /** one idea per tap: how many boxes are showing in each part (by position) */
  const [shown, setShown] = useState<Record<number, number>>({});
  const mainRef = useRef<HTMLDivElement>(null);
  /** the question the AI tutor is open on (a lesson place, so the tutor is allowed here) */
  const [tutor, setTutor] = useState<string | null>(null);
  const free = usePlan().kind === "free"; /* phase 21: the AI tutor is locked on the free plan */
  const focus = useFocusLook(); /* phase 35: no hornbill inside a Focus lesson */

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
  useEffect(() => { mainRef.current?.scrollTo({ top: 0 }); setTutor(null); }, [step, finished]);

  const back = <button className={GAME_BACK} type="button" onClick={onClose}>‹ Back to {backPlace(moduleLabel, true)}</button>;

  if (!lesson) {
    return (
      <div className={compact ? LC.root : E.harbour} data-li-learn={compact || undefined} data-ui="study">
        <div className={cx(L.card, compact ? "left-3 right-3 top-3 mx-auto max-w-[600px]" : "left-[340px] top-[160px] w-[600px]")}>
          {back}
          <h1 className={`m-0 li-display text-[30px]`}>{plannedTitle ?? "This lesson"}</h1>
          <div className="flex items-center gap-3.5">
            {!focus && <span className="flex-none [&_svg]:block"><HornbillPortrait stage={stage} size={compact ? 56 : 72} /></span>}
            <div className="flex flex-col items-start gap-1.5">
              <span className="whitespace-nowrap rounded-full border-2 border-[#f4cfc2] bg-[#fdeee9] px-[9px] py-[3px] text-[11px] font-black text-[#8f3b23]">Still being written</span>
              <p className="m-0 text-[15px] text-[#4e6667]">This lesson is coming soon. New lessons appear here as soon as they are ready.</p>
            </div>
          </div>
          <div><button className={kb()} type="button" onClick={onClose}>Back to the harbour</button></div>
        </div>
      </div>
    );
  }

  const sections = lesson.sections;
  const questionsOf = (s: LessonSection) => s.question_keys.map(englishQuestion).filter((q): q is EnglishQuestion => !!q);
  const allQs = sections.flatMap(questionsOf);
  const tasksOf = (s: LessonSection) => s.writing ?? []; // NEW
  const sectionDone = (s: LessonSection) => questionsOf(s).every((q) => isDone(q, qs[q.stable_key])) && tasksOf(s).every((t) => writingDone(t, ws[t.key]));
  const written = sections.reduce((n, x) => n + tasksOf(x).length, 0);
  const score = allQs.reduce((acc, q) => { const r = learnScore(q, qs[q.stable_key] ?? emptyQState()); return { right: acc.right + r.right, total: acc.total + r.total }; }, { right: 0, total: 0 });
  const result: EnglishLessonResult = { lessonKey, right: score.right, total: score.total, scores: allQs.map((q) => learnScore(q, qs[q.stable_key] ?? emptyQState())) };
  const s = sections[step]!;
  /* 8 Nov 2026: the short title for students (lib/child-titles.ts), the catalogue's title as a small second line */
  const title = englishLessonTitle(lessonKey, lesson.title);
  const syllabus = differs(title, lesson.title) ? <p className={cx(E.small, "m-0")}>Full title: {lesson.title}</p> : null;
  const last = step === sections.length - 1;
  const boxCount = boxLessonText(s.content, s.section_type).length;
  const reveal = REVEAL_SECTIONS.has(s.section_type) && boxCount > 1;
  const nShown = reveal ? Math.min(boxCount, shown[s.position] ?? 1) : boxCount;
  const allShown = nShown >= boxCount;
  const showMore = (all = false) => setShown((x) => ({ ...x, [s.position]: all ? boxCount : nShown + 1 }));
  const sQs = questionsOf(s);
  const sTasks = tasksOf(s);
  const nItems = sQs.length + sTasks.length;
  const canGo = allShown && sectionDone(s);
  const sRight = sQs.reduce((acc, q) => acc + learnScore(q, qs[q.stable_key] ?? emptyQState()).right, 0);
  const sTotal = sQs.reduce((acc, q) => acc + q.parts.length, 0);
  const doneCount = finished ? sections.length : reached;
  const tutorQ = !finished && allShown && tutor ? sQs.find((q) => q.stable_key === tutor) : undefined;

  const go = (i: number) => { setStep(i); setReached((r) => Math.max(r, i)); setFinished(false); };
  const tip = finished ? "Lesson done! Nice work." : !allShown ? "Tap Next idea to read on." : !canGo ? (sTasks.length > 0 ? "Answer, write and tick the checks to go on." : "Answer the questions in this part to go on.") : step === 0 ? "One part at a time. Take it slowly." : `${doneCount} of ${sections.length} parts done.`;

  return (
    <div className={compact ? LC.root : E.harbour} data-li-learn={compact || undefined} data-ui="study">
      {compact && (
        <nav className={LC.strip} aria-label="Lesson steps">
          <div className="flex items-center gap-2">
            {back}
            <span className="min-w-0 flex-1 truncate text-right text-[13px] text-[#4e6667] @max-[559px]:hidden">{lesson.lesson_code} · about {lesson.estimated_minutes} min</span>
          </div>
          {/* U-24: on a phone the code moves into the title ("E5.2 Track reference chains") and only the current step shows */}
          <h1 className={`m-0 ${TITLE_FONT} li-display text-[22px] leading-[1.15]`}><span className="hidden @max-[559px]:inline">{lesson.lesson_code} </span>{title}</h1>
          {syllabus}
          <div className="flex items-center gap-2">
            <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#f1e4c6]"><i className="block h-full rounded-full bg-[#e07a5f] transition-[width] duration-400" style={{ width: `${Math.round((doneCount / sections.length) * 100)}%` }} /></div>
            <span className="flex-none text-[13px] text-[#4e6667]">{doneCount} of {sections.length} done</span>
          </div>
          <p className="m-0 hidden text-[14px] font-black text-[#0f3d40] @max-[559px]:block" aria-live="polite">{finished ? `All ${sections.length} steps done` : `Step ${step + 1} of ${sections.length}: ${SECTION_NAME[s.section_type]}`}</p>
          <ol className={cx(LC.stones, "@max-[559px]:hidden")}>
            {sections.map((x, i) => {
              const now = i === step && !finished, done = finished || i < reached;
              return (
                <li key={x.position}>
                  <button type="button" className={LC.stone(now)} disabled={i > reached} aria-current={now ? "step" : undefined} aria-label={`${SECTION_NAME[x.section_type]}: ${x.title}`} onClick={() => go(i)}>
                    <span className={L.stoneIcon(done ? "done" : now ? "now" : "")}>{done ? <CheckIcon /> : i + 1}</span>{SECTION_NAME[x.section_type]}
                  </button>
                </li>
              );
            })}
          </ol>
          <div className="flex items-center gap-2">{!focus && <span className="h-10 w-10 flex-none overflow-hidden rounded-full bg-[#e9f6f3] [&_svg]:mx-auto [&_svg]:block"><HornbillPortrait stage={stage} size={38} mood={finished || canGo ? "happy" : "calm"} /></span>}<span className="text-[13px]" role="status">{tip}</span></div>
        </nav>
      )}
      {!tutorQ && !compact && <nav className={cx(L.card, "left-6 top-6 h-[752px] w-[292px]")} aria-label="Lesson steps">
        {back}
        <h1 className={`m-0 ${TITLE_FONT} li-display text-[24px] leading-[1.15]`}>{title}</h1>
        <span className={E.small}>Lesson {lesson.lesson_code} · about {lesson.estimated_minutes} min</span>
        {syllabus}
        <div className="flex flex-col gap-1">
          <div className="h-2.5 overflow-hidden rounded-full bg-[#f1e4c6]"><i className="block h-full rounded-full bg-[#e07a5f] transition-[width] duration-400" style={{ width: `${Math.round((doneCount / sections.length) * 100)}%` }} /></div>
          <span className={E.small}>{doneCount} of {sections.length} parts done</span>
        </div>
        <ol className="m-0 flex min-h-0 flex-1 list-none flex-col gap-1 overflow-y-auto p-0">
          {sections.map((x, i) => {
            const now = i === step && !finished, done = finished || i < reached;
            return (
              <li key={x.position}>
                <button type="button" className={L.stone(now)} disabled={i > reached} aria-current={now ? "step" : undefined} onClick={() => go(i)}>
                  <span className={L.stoneIcon(done ? "done" : now ? "now" : "")}>{done ? <CheckIcon /> : i + 1}</span>
                  <span className={L.stoneText}><b>{SECTION_NAME[x.section_type]}</b><em>{x.title}</em></span>
                </button>
              </li>
            );
          })}
        </ol>
        {/* phase 35: Explorer keeps one small tip box with the hornbill; Focus keeps the tip line only */}
        <div className="flex items-center gap-2.5 rounded-[12px] bg-[#e9f6f3] px-2.5 py-2">{!focus && <span className="h-11 w-11 flex-none overflow-hidden rounded-full bg-white [&_svg]:mx-auto [&_svg]:block"><HornbillPortrait stage={stage} size={42} mood={finished || canGo ? "happy" : "calm"} /></span>}<span className="text-[13px]" role="status">{tip}</span></div>
      </nav>}

      {tutorQ && (
        <div className={compact ? "contents" : "absolute bottom-6 right-6 top-6 z-[3] w-[480px] [&>aside]:h-full [&>aside]:shadow-[0_8px_24px_rgba(10,42,44,.18)]"}>
          <TutorPanel key={tutorQ.stable_key} place="english-lesson" stage={stage} src={englishTutorSource(tutorQ, qs[tutorQ.stable_key] ?? emptyQState())} onClose={() => setTutor(null)} />
        </div>
      )}

      <div className={compact ? LC.main : cx("absolute bottom-0 top-6 flex flex-col gap-4 overflow-y-auto pb-10 pr-3", tutorQ ? "left-6 right-[520px]" : "left-[336px] right-6")} ref={mainRef}>
        {!compact && <RoutineStrip lessonKey={lessonKey} />}
        {finished ? (
          <section className={cx(compact ? L.lcard(true).replace("px-[22px]", "px-4") : L.lcard(true), "items-start")} aria-label="Lesson done">
            <div className={compact ? "flex flex-wrap items-center gap-3" : "flex items-center gap-5"}>
              {!focus && <HornbillPortrait stage={stage} size={compact ? 64 : 96} mood="happy" />}
              <div className="flex flex-col gap-1.5">
                <h2 className={`m-0 ${TITLE_FONT} ${compact ? "text-[30px]" : "text-[40px]"} text-[#0e6b47]`}>{score.right} / {score.total} right</h2>
                {written > 0 && <p className="m-0 text-[16px] font-extrabold text-[#11666e]">Plus {written} piece{written === 1 ? "" : "s"} of your own writing, checked and compared.</p>}
                <p className="m-0 max-w-[52ch] text-[16px]">{score.total === 0 ? "You read every part of the lesson." : score.right === score.total ? "Every answer right the first time. That routine is yours now." : "Look again at the feedback on the ones you missed. They come back in your review."}</p>
                <p className={E.small}>{title}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2.5">
              {onPractise && <button className={kb()} type="button" onClick={() => { onDone(result); onPractise(); }}>Practise more</button>}
              <button className={kb(onPractise ? "g" : "")} type="button" onClick={() => onDone(result)}>Back to the harbour</button>
              <button className={kb("g")} type="button" onClick={() => setFinished(false)}>Look back at the lesson</button>
            </div>
          </section>
        ) : (
          <section key={s.position} className={compact ? L.lcard(canGo && nItems > 0).replace("px-[22px]", "px-4") : L.lcard(canGo && nItems > 0)} aria-labelledby={`es-${s.position}`}>
            {/* 8 Nov 2026: one step counter per lesson (the step rail, or the strip on a phone); no label above the heading */}
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <h2 className={compact ? L.h2.replace("text-[26px]", "text-[22px]") : L.h2} id={`es-${s.position}`}>{s.title}</h2>
              {nItems > 0 && <span className={E.small}>{sQs.length > 0 && `${sQs.length} question${sQs.length === 1 ? "" : "s"}`}{sQs.length > 0 && sTasks.length > 0 && " · "}{sTasks.length > 0 && `${sTasks.length} to write`}</span>}
            </div>
            <SectionText s={s} shown={reveal ? nShown : undefined} />
            {reveal && !allShown && (
              <div className="flex flex-wrap items-center gap-3">
                <button className={kb("", true)} type="button" autoFocus onClick={() => showMore()}>Next idea</button>
                <button className={kb("g", true)} type="button" onClick={() => showMore(true)}>Show all</button>
                <span className={E.small}>{nShown} of {boxCount}</span>
              </div>
            )}
            {allShown && questionsOf(s).map((q, i) => (
              <div key={q.stable_key} className={compact ? L.qsheet.replace("px-5 py-4", "px-3 py-3") : L.qsheet}>
                <ChestWordsContext.Provider value={previewChestWords()}>
                  <EnglishQuestionView question={q} mode="learn" fit="inline" narrow={!!tutorQ} number={nItems > 1 ? i + 1 : undefined} retry={s.section_type === "guided_practice" && !!s.writing /* NEW: rebuilt lessons give one more go while practising with help */}
                    value={qs[q.stable_key] ?? emptyQState()} onChange={(v) => setQs((x) => ({ ...x, [q.stable_key]: v }))} onReport={onReport} />
                </ChestWordsContext.Provider>
                <div className={cx("mt-3 flex items-center justify-end gap-2.5 border-t-2 border-dashed border-[#f3ead6] pt-2.5", compact && "flex-wrap [&>button]:min-h-[44px]")}>
                  <span className={E.small}>Stuck? The tutor gives hints, not the answer.</span>
                  <button className={P.ask} type="button" aria-pressed={tutor === q.stable_key} onClick={() => { if (planGate("tutor")) return; setTutor((t) => (t === q.stable_key ? null : q.stable_key)); }}>{free ? <TutorLockLabel /> : "AI tutor"}</button>
                </div>
              </div>
            ))}
            {allShown && sTasks.map((t, i) => (
              <div key={t.key} className={compact ? L.qsheet.replace("px-5 py-4", "px-3 py-3") : L.qsheet}>
                <WritingTaskView task={t} number={nItems > 1 ? sQs.length + i + 1 : undefined} value={ws[t.key] ?? emptyWriting(t)} onChange={(v) => setWs((x) => ({ ...x, [t.key]: v }))} />
              </div>
            ))}
            <div className={cx(compact ? "sticky bottom-0 z-[2] -mx-4 -mb-4 flex flex-wrap items-center gap-2 rounded-b-[16px] border-t-2 border-[#f3ead6] px-4 py-2.5 transition-colors duration-300" : "-mx-[22px] -mb-4 flex flex-wrap items-center gap-3 rounded-b-[16px] px-[22px] py-3 transition-colors duration-300",
              canGo && sTotal > 0 ? (sRight === sTotal ? "bg-[#e1f5ec] animate-[li-q3rise_.35s_ease-out_both] motion-reduce:animate-none" : "bg-[#fff1ea] animate-[li-q3rise_.35s_ease-out_both] motion-reduce:animate-none") : "bg-[#fffaf0]")}>
              {canGo && sTotal > 0 && (
                <span className={cx(TITLE_FONT, "text-[18px]", sRight === sTotal ? "text-[#0b4f35]" : "text-[#7a2e16]")} role="status">
                  {sRight === sTotal ? (sTotal === 1 ? "Nice! Right first time." : `Nice! All ${sTotal} right.`) : `${sRight} of ${sTotal} right first time. Read the feedback above.`}
                </span>
              )}
              <span className="ml-auto flex items-center gap-3">
                {step > 0 && <button className={kb("g")} type="button" onClick={() => go(step - 1)}>Back</button>}
                <button className={kb()} type="button" disabled={!canGo} onClick={() => (last ? (setFinished(true), setReached(sections.length - 1)) : go(step + 1))}>
                  {last ? "Finish lesson" : `Next: ${SECTION_NAME[sections[step + 1]!.section_type]}`}
                </button>
              </span>
              {!canGo && allShown && <span className={cx(E.small, "w-full text-right")}>{sTasks.length > 0 ? "Finish the questions and your writing above to go on." : `Answer the question${sQs.length > 1 ? "s" : ""} above to go on.`}</span>}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
