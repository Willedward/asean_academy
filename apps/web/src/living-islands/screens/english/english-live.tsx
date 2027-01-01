"use client";
/* ------------------------------------------------------------------------------------------------
 * The English screens on real data (port slice 7a, 3 Dec 2026): a harbour stop, a lesson and a practice paper.
 * They use the same look as the preview's screens (english-ui.tsx) but take everything as props. The preview's own
 * screens read the bundled course with its answers, so nothing here may import them (english-live.test.ts).
 * - Lesson questions are done in practice: the API sends each section's text and a count (Q7-1).
 * - After a wrong answer the learner names the mistake before moving on (Q7-2).
 * ---------------------------------------------------------------------------------------------- */
import { useEffect, useRef, useState, type ReactNode } from "react";

import { GAME_BACK } from "../../components/game-ui";
import { useCompact, kb } from "../learn-ui";
import { E, TITLE_FONT, useE } from "./english-ui";
import { EssaySection } from "./essay-task";
import { boxLessonText, type LessonBox } from "./lesson-text";
import type { LiveEnglishModule } from "../../api/english";

const STAGE_NAME: Record<string, string> = { orientation: "Orientation", toolkit: "Toolkit", paper_application: "Exam paper skills", composition: "Composition" };
const CARD = "flex flex-col gap-2 rounded-[20px] border-[3px] border-b-[6px] border-ns-dark bg-[#fffaf0] px-4 py-4";

/** The scrolling page all three screens sit on. */
function Page({ label, calm, children }: { label: string; calm?: boolean; children: ReactNode }) {
  const e = useE(), compact = useCompact();
  return (
    <div className={e.harbour} role="region" aria-label={label} data-li-learn={compact || undefined} data-ui={calm ? "study" : undefined} data-calm={calm || undefined}>
      <div className={compact ? "mx-auto box-border flex w-full max-w-[760px] flex-col gap-4 px-3 pb-8 pt-3" : "absolute inset-0 box-border flex flex-col gap-4 overflow-y-auto px-8 pb-8 pt-5"}>{children}</div>
    </div>
  );
}

/* ---------- a harbour stop ---------- */

export function EnglishModuleLive({ module: m, onBack, onLesson, checkpointHref }: {
  module: LiveEnglishModule;
  onBack: () => void;
  onLesson: (lessonKey: string) => void;
  checkpointHref: string;
}) {
  const compact = useCompact();
  const next = m.lessons.find((l) => l.ready && !l.done);
  const done = m.lessons.filter((l) => l.done).length;
  return (
    <Page label={`${m.code} ${m.title}`} calm>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className={GAME_BACK} onClick={onBack}>‹ Back to harbour</button>
        <span className={E.pill()}>{m.code}</span>
        <span className={E.pill(false)}>{STAGE_NAME[m.stage] ?? m.stage}</span>
      </div>
      <h1 className={`m-0 li-display ${compact ? "text-[26px]" : "text-[34px]"} leading-tight`}>{m.title}</h1>
      <p className="m-0 max-w-[70ch] text-[16px] leading-[1.5] text-[#2c4a48]">{m.purpose}</p>
      <div className={compact ? "flex flex-col gap-4" : "grid grid-cols-[1fr_340px] items-start gap-6"}>
        <ol className="m-0 flex list-none flex-col gap-2 p-0">
          {m.lessons.map((l) => (
            <li key={l.key} className={`grid grid-cols-[44px_1fr_auto] items-center gap-3 rounded-[16px] border-2 border-b-4 bg-white px-3 py-2 ${l === next ? "border-[#e07a5f]" : "border-[#efe4cc]"}`}>
              <span aria-hidden className={`flex h-10 w-10 items-center justify-center rounded-full border-2 border-ns-dark text-[15px] font-black ${l.done ? "bg-[#17796f] text-white" : l === next ? "bg-[#b5462d] text-white" : "bg-[#fffaf0]"}`}>{l.done ? "✓" : l.position}</span>
              <span className="flex min-w-0 flex-col">
                <b className="text-[16px]">{l.code} {l.title}</b>
                <span className="text-[13px] leading-snug text-[#4e6667]">{l.outcome}</span>
                <span className="text-[13px] font-extrabold text-[#4e6667]">
                  {!l.ready ? "Still being written" : l.done ? "Learned" : l.started ? "Started" : "Not started"}{l.retries ? ` · ${l.retries} to try again` : ""}
                </span>
              </span>
              {l.ready && (
                <button type="button" className={kb(l === next ? "" : "g", true)} aria-label={`${l.done ? "Review" : l.started ? "Continue" : "Open"} ${l.code} ${l.title}`} onClick={() => onLesson(l.key)}>
                  {l.done ? "Review" : l.started ? "Continue" : "Open"}
                </button>
              )}
            </li>
          ))}
        </ol>
        <div className="flex flex-col gap-3">
          <div className={CARD}>
            <b className={`${TITLE_FONT} text-[20px]`}>{done} of {m.lessons.length} lessons learned</b>
            <span className={E.small}>{m.done ? "This stop is done." : m.checkpoint ? "Pass the checkpoint to finish this stop." : "Learn every lesson to finish this stop."}</span>
          </div>
          {m.checkpoint && (
            <div className={CARD}>
              <b className={`${TITLE_FONT} text-[20px]`}>Checkpoint</b>
              <span className={E.small}>{m.checkpoint.questions} {m.checkpoint.questions === 1 ? "question" : "questions"}, no hints. Pass mark {m.checkpoint.passMark}%.</span>
              {m.checkpoint.state === "passed" ? <b className="text-[#17796f]">Passed</b>
                : m.checkpoint.state === "locked" ? <span className={E.small}>Opens when the lessons are learned.</span>
                : <a className={kb("", true)} href={checkpointHref}>{m.checkpoint.state === "in_progress" ? "Continue the checkpoint" : "Take the checkpoint"}</a>}
            </div>
          )}
        </div>
      </div>
    </Page>
  );
}

/* ---------- a lesson ---------- */

const BOX: Record<LessonBox["tone"], string> = {
  plain: "", key: "border-l-[#7a5ea8] bg-[#f3eef9]", example: "border-l-[#2f7fa8] bg-[#e8f3f8]", warn: "border-l-[#b5462d] bg-[#ffece6]",
  tip: "border-l-[#f2a93b] bg-[#fdf3dc]", step: "border-l-[#17796f] bg-[#e6f3f0]", mistake: "border-l-[#b5462d] bg-[#ffece6]",
};

/** The part of an English lesson this screen draws (the API's lesson fits it as is). */
export interface EnglishLessonView {
  /** Keys the Essay Writing work saved on this device (falls back to lesson_code). */
  stable_key?: string;
  lesson_code: string;
  title: string;
  summary: string;
  estimated_minutes: number;
  sections: { position: number; section_type: Parameters<typeof boxLessonText>[1]; title: string; content: string[]; question_count: number }[];
}

/** A section's text as labelled boxes (lesson-text.ts). */
function LiveBoxes({ content, section }: { content: string[]; section: Parameters<typeof boxLessonText>[1] }) {
  return <>{boxLessonText(content, section).map((b, i) => b.tone === "plain"
    ? <p key={i} className={E.para}>{b.text}</p>
    : (
      <div key={i} className={`rounded-[12px] border-l-[5px] px-3.5 py-2.5 text-[16px] leading-[1.55] ${BOX[b.tone]}`}>
        <span className={E.eye}>{b.label}</span>
        <p className="m-0">{b.term ? <b>{b.term}: </b> : null}{b.text}</p>
      </div>
    ))}</>;
}

export function EnglishLessonLive({ lesson, stopLabel, questions, retries, busy, error, onBack, onPractise }: {
  lesson: EnglishLessonView;
  stopLabel: string;
  /** Questions in this lesson's practice; 0 when practice is not open yet. */
  questions: number;
  retries: number;
  busy: boolean;
  error: string | null;
  onBack: () => void;
  onPractise: (mode: "guided_practice" | "retry_review") => void;
}) {
  return (
    <Page label={`${lesson.lesson_code} ${lesson.title}`}>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className={GAME_BACK} onClick={onBack}>‹ {stopLabel}</button>
        <span className={E.pill()}>{lesson.lesson_code}</span>
        <span className={E.pill(false)}>About {lesson.estimated_minutes} min</span>
      </div>
      <h1 className="m-0 li-display text-[30px] leading-tight">{lesson.title}</h1>
      <p className="m-0 max-w-[70ch] text-[17px] leading-[1.55] text-[#2c4a48]">{lesson.summary}</p>
      {[...lesson.sections].sort((a, b) => a.position - b.position).map((s) => (
        <section key={s.position} className="flex max-w-[860px] flex-col gap-2.5 rounded-[20px] border-2 border-[#efe4cc] bg-white px-5 py-4" aria-label={s.title}>
          <h2 className={`m-0 ${TITLE_FONT} text-[22px]`}>{s.title}</h2>
          <EssaySection lessonKey={lesson.stable_key ?? lesson.lesson_code} content={s.content} section={s.section_type} renderText={(content) => <LiveBoxes content={content} section={s.section_type} />} />
          {s.question_count > 0 && <span className={E.small}>You answer this part&rsquo;s {s.question_count === 1 ? "question" : `${s.question_count} questions`} in practice.</span>}
        </section>
      ))}
      <div className={`${CARD} max-w-[860px]`}>
        <b className={`${TITLE_FONT} text-[20px]`}>Practice</b>
        <span className={E.small}>{questions ? `${questions} questions, marked as you go.` : "Practice for this lesson is not open yet."}</span>
        {error && <p role="alert" className="m-0 text-[15px] text-[#b5462d]">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="button" className={kb("", true)} disabled={busy || !questions} onClick={() => onPractise("guided_practice")}>{busy ? "Opening…" : "Start practice"}</button>
          {retries > 0 && <button type="button" className={kb("g", true)} disabled={busy} onClick={() => onPractise("retry_review")}>Try again ({retries})</button>}
        </div>
      </div>
    </Page>
  );
}

/* ---------- a practice paper ---------- */

export interface PaperQuestion {
  stable_key: string;
  title: string;
  question_type: string;
  instructions: string;
  passage?: { title: string; paragraphs: string[]; attribution: string; further_reading?: FurtherReading | null } | null;
  word_bank?: { key: string; text: string }[] | null;
  parts: { position: number; prompt: string; response_type: "single_choice" | "multiple_response" | "short_text"; options: { key: string; text: string }[] }[];
}
/** A free text to read next, from the passage's content ("idea 1"): encouragement only, never assessed. */
export interface FurtherReading { title: string; source: string; url?: string | null; note: string }

const READ_MORE = { en: ["Liked this? Read more:", "opens in a new tab"], id: ["Suka teks ini? Baca lebih lanjut:", "terbuka di tab baru"] } as const;

/** The quiet "Liked this? Read more" line. Only https links open, in a new tab that can't reach this page. */
export function ReadMore({ reading, lang = "en" }: { reading: FurtherReading; lang?: "en" | "id" }) {
  const [lead, newTab] = READ_MORE[lang];
  const label = `${reading.title} (${reading.source})`;
  const href = reading.url && /^https:\/\/[^\s]+$/.test(reading.url) ? reading.url : null;
  return (
    <p className="m-0 flex flex-col gap-0.5 border-t border-[#efe4cc] pt-3 text-[15px] leading-snug text-[#4e6667]" data-read-more="">
      <span>
        {lead}{" "}
        {href ? (
          <a className="font-bold text-[#17796f] underline underline-offset-2" href={href} target="_blank" rel="noopener noreferrer">
            {label}<span className="sr-only"> ({newTab})</span>
          </a>
        ) : <b>{label}</b>}
      </span>
      <span className="text-[13px]">{reading.note}</span>
    </p>
  );
}

export interface PaperVerdict { right: boolean; got: number; total: number; classify: boolean; comesBack: boolean; parts: { position: number; right: boolean; text: string }[] }

/** A checkpoint, check or mock: answers are final and nothing is marked until the end. */
export interface TestMode { name: string; leave: string; clock?: string }

export interface EnglishPaperLiveProps<C extends string> {
  test?: TestMode;
  /** The language of the "Read more" line; the rest of the paper is in English. */
  lang?: "en" | "id";
  question: PaperQuestion;
  /** "3 of 12". */
  place: string;
  answers: Record<string, string | string[]>;
  verdict: PaperVerdict | null;
  hints: string[] | null;
  mistakes: { key: C; label: string; detail: string }[];
  classified: boolean;
  ready: boolean;
  canContinue: boolean;
  busy: boolean;
  error: string | null;
  onAnswer: (position: number, value: string | string[]) => void;
  onCheck: () => void;
  onHint: () => void;
  onClassify: (category: C) => void;
  onNext: () => void;
  onBack: () => void;
}

/** A passage paragraph; a cloze gap shows its number and what the learner has put in it. */
function Paragraph({ text, n, fill }: { text: string; n: number; fill: (gap: number) => string }) {
  return (
    <p className={E.para}>
      <span className="sr-only">Paragraph {n}. </span>
      {text.split(/(\{\{[1-9][0-9]*\}\})/g).map((bit, i) => {
        const gap = /^\{\{(\d+)\}\}$/.exec(bit);
        if (!gap) return bit;
        return <span key={i} className="mx-0.5 rounded-[8px] border-2 border-[#cfc3a6] bg-white px-2 font-extrabold"><span className={E.gapNum}>{gap[1]}</span> {fill(Number(gap[1])) || "____"}</span>;
      })}
    </p>
  );
}

function Part<C extends string>({ p, props, bank }: { p: PaperQuestion["parts"][number]; props: EnglishPaperLiveProps<C>; bank: { key: string; text: string }[] | null }) {
  const { answers, verdict, hints, question, onAnswer, busy } = props;
  const value = answers[String(p.position)], locked = !!verdict || busy;
  const result = verdict?.parts.find((x) => x.position === p.position);
  const hint = hints?.[question.parts.indexOf(p)];
  const id = `part-${question.stable_key}-${p.position}`;
  const options = bank ?? p.options, multi = p.response_type === "multiple_response";
  const look = (on: boolean) => (!on ? "" : !result ? "sel" : result.right ? "right" : "wrong");
  return (
    <div className={E.part}>
      <div className="flex items-start gap-2.5">
        {question.parts.length > 1 && <span className={E.plab}>{p.position}</span>}
        <span id={id} className={E.prompt}>{p.prompt}</span>
      </div>
      {p.response_type === "short_text" ? (
        <input className={E.input(!result ? "" : result.right ? "ok" : "no")} aria-labelledby={id} autoComplete="off" autoCapitalize="off" spellCheck={false}
          value={typeof value === "string" ? value : ""} readOnly={locked} onChange={(e) => onAnswer(p.position, e.target.value)} />
      ) : bank ? (
        <select className={`${E.input(!result ? "" : result.right ? "ok" : "no")} min-h-[44px]`} aria-labelledby={id} value={typeof value === "string" ? value : ""} disabled={locked} onChange={(e) => onAnswer(p.position, e.target.value)}>
          <option value="">Choose a word</option>
          {options.map((o) => <option key={o.key} value={o.key}>{o.text}</option>)}
        </select>
      ) : (
        <div className={E.opts} role={multi ? "group" : "radiogroup"} aria-labelledby={id}>
          {options.map((o) => {
            const list = Array.isArray(value) ? value : [];
            const on = multi ? list.includes(o.key) : value === o.key;
            return (
              <label key={o.key} className={E.opt(look(on), locked)}>
                <input type={multi ? "checkbox" : "radio"} className="h-5 w-5 flex-none accent-[#17796f]" name={id} checked={on} disabled={locked}
                  onChange={() => onAnswer(p.position, multi ? (on ? list.filter((k) => k !== o.key) : [...list, o.key]) : o.key)} />
                <span>{o.text}</span>
              </label>
            );
          })}
        </div>
      )}
      {hint && !verdict && <p className={`${E.hint} m-0`}><b>Hint</b> {hint}</p>}
      {result && <div className={E.fb(result.right)}><b className={E.fbHead}>{result.right ? "Right" : "Not quite"}</b><span>{result.text}</span></div>}
    </div>
  );
}

export function EnglishPaperLive<C extends string>(props: EnglishPaperLiveProps<C>) {
  const { question: q, verdict, test } = props;
  const compact = useCompact();
  const [picked, setPicked] = useState<C | null>(null);
  const heading = useRef<HTMLHeadingElement>(null), feedback = useRef<HTMLDivElement>(null);
  /* keep the keyboard and screen reader on what changed: the new question, then its result */
  useEffect(() => { setPicked(null); heading.current?.focus(); }, [q.stable_key]);
  useEffect(() => { if (verdict) feedback.current?.focus(); }, [verdict]);
  const bank = q.question_type === "banked_cloze" ? q.word_bank ?? q.parts[0]?.options ?? null : null;
  const fill = (gap: number) => {
    const v = props.answers[String(gap)];
    return typeof v !== "string" ? "" : bank ? bank.find((o) => o.key === v)?.text ?? "" : v;
  };
  return (
    <Page label={test?.name ?? "English practice"}>
      <div className={`flex flex-wrap items-center gap-3 ${test?.clock ? "sticky top-0 z-10 bg-white py-2" : ""}`}>
        <button type="button" className={GAME_BACK} onClick={props.onBack}>‹ {test?.leave ?? "Leave practice"}</button>
        {test && <span className={E.pill()}>{test.name}</span>}
        <span className={E.pill(false)}>Question {props.place}</span>
        {test?.clock && <span role="timer" className={E.pill(false)}>{test.clock}</span>}
      </div>
      <h1 ref={heading} tabIndex={-1} className={`${E.qtitle} outline-none`}>{q.title}</h1>
      <p className={`${E.instr} whitespace-pre-line`}>{q.instructions}</p>
      <div className={q.passage && !compact ? "grid grid-cols-2 items-start gap-5" : "flex flex-col gap-4"}>
        {q.passage && (
          <section aria-label="Passage" className="flex flex-col gap-3 rounded-[16px] border-2 border-[#efe4cc] border-t-[6px] border-t-[#e07a5f] bg-[#fffdf8] px-5 py-4">
            <h2 className={E.ptitle}>{q.passage.title}</h2>
            {q.passage.paragraphs.map((t, i) => <Paragraph key={i} text={t} n={i + 1} fill={fill} />)}
            {q.passage.attribution && <p className={E.attrib}>{q.passage.attribution}</p>}
          </section>
        )}
        <div className="flex flex-col gap-4 rounded-[16px] border-2 border-[#efe4cc] bg-white px-5 py-4">
          {q.parts.map((p) => <Part key={p.position} p={p} props={props} bank={bank} />)}
          {verdict && (
            <div ref={feedback} tabIndex={-1} role="status" className="flex flex-col gap-1 outline-none">
              <b className={`${TITLE_FONT} text-[20px]`}>{verdict.right ? "All right" : `${verdict.got} of ${verdict.total} right`}</b>
              {verdict.comesBack && <span className={E.small}>This question comes back for another try.</span>}
            </div>
          )}
          {verdict?.classify && (
            <fieldset className="m-0 flex flex-col gap-2 rounded-[16px] border-2 border-[#efe4cc] px-4 py-3" disabled={props.classified || props.busy}>
              <legend className="px-1 font-black">What went wrong?</legend>
              {props.mistakes.map((m) => (
                <label key={m.key} className="flex cursor-pointer items-start gap-2.5 py-1">
                  <input type="radio" name="mistake" className="mt-1 h-5 w-5 flex-none accent-[#17796f]" checked={picked === m.key} onChange={() => setPicked(m.key)} />
                  <span className="flex flex-col"><b>{m.label}</b><span className={E.small}>{m.detail}</span></span>
                </label>
              ))}
              {props.classified ? <span role="status" className={E.small}>Saved.</span>
                : <button type="button" className={`${kb("s", true)} self-start`} disabled={!picked} onClick={() => picked && props.onClassify(picked)}>Save</button>}
            </fieldset>
          )}
          {props.error && (
            <div role="alert" className="flex flex-wrap items-center gap-2 text-[15px] text-[#b5462d]">
              {props.error}
              {!verdict && <button type="button" className={kb("g", true)} disabled={props.busy} onClick={props.onNext}>Load the question again</button>}
            </div>
          )}
          <div className="flex flex-wrap gap-2.5">
            {!verdict ? (
              <>
                <button type="button" className={kb("", true)} disabled={!props.ready || props.busy} onClick={props.onCheck}>{!test ? "Check" : props.busy ? "Saving…" : "Submit answer"}</button>
                {test ? <span className={`${E.small} self-center`}>You can&rsquo;t change an answer after you submit it.</span> : !props.hints && <button type="button" className={E.hintBtn} disabled={props.busy} onClick={props.onHint}>Hint</button>}
              </>
            ) : <button type="button" className={kb("", true)} disabled={!props.canContinue || props.busy} onClick={props.onNext}>Next</button>}
          </div>
          {/* only once the passage's questions are checked, so it never pulls attention from the reading; never in a test */}
          {verdict && !test && q.passage?.further_reading && <ReadMore reading={q.passage.further_reading} lang={props.lang} />}
        </div>
      </div>
    </Page>
  );
}

export function EnglishPaperDone({ right, total, onLesson, onHarbour }: { right: number; total: number; onLesson: () => void; onHarbour: () => void }) {
  return (
    <Page label="Practice finished">
      <div className={`${CARD} m-auto max-w-[520px] items-center px-8 py-8 text-center`}>
        <h1 className="m-0 li-display text-[28px] leading-tight">Practice finished</h1>
        <p className="m-0 text-[20px]">{right} of {total} right</p>
        <p className={E.small}>{right < total ? "Read the feedback again in the lesson, then have another go." : "Every question right."}</p>
        <div className="flex flex-wrap justify-center gap-2">
          <button type="button" className={kb("", true)} onClick={onHarbour}>Back to harbour</button>
          <button type="button" className={kb("g", true)} onClick={onLesson}>Open the lesson</button>
        </div>
      </div>
    </Page>
  );
}

/* ---------- checkpoints, the readiness check and mocks (port slice 7b) ---------- */

const none = () => undefined;

/** One test question: the practice paper without hints, marking or the mistake step. */
export function EnglishTestLive(props: Pick<EnglishPaperLiveProps<string>, "question" | "place" | "answers" | "ready" | "busy" | "error" | "onAnswer" | "onBack"> & { test: TestMode; onSubmit: () => void; onReload: () => void }) {
  const { onSubmit, onReload, ...rest } = props;
  return <EnglishPaperLive {...rest} verdict={null} hints={null} mistakes={[]} classified={false} canContinue={false} onCheck={onSubmit} onNext={onReload} onHint={none} onClassify={none} />;
}

export function EnglishCheckpointDone({ passed, right, total, moduleCode, onHarbour, onStop, onRetry }: {
  /** The server's verdict. */
  passed: boolean;
  right: number;
  total: number;
  moduleCode: string;
  onHarbour: () => void;
  onStop: () => void;
  onRetry: () => void;
}) {
  return (
    <Page label="Checkpoint result">
      <div className={`${CARD} m-auto max-w-[520px] items-center px-8 py-8 text-center`}>
        <h1 className="m-0 li-display text-[28px] leading-tight">{passed ? "Checkpoint passed" : "Not passed yet"}</h1>
        <p className="m-0 text-[20px]">{right} of {total} parts right</p>
        <p className={E.small}>{passed ? `${moduleCode} is done.` : "Your lessons stay learned. The next try has different questions."}</p>
        <div className="flex flex-wrap justify-center gap-2">
          <button type="button" className={kb("", true)} onClick={onHarbour}>Back to harbour</button>
          {!passed && <button type="button" className={kb("s", true)} onClick={onRetry}>Try again</button>}
          <button type="button" className={kb("g", true)} onClick={onStop}>{passed ? `See ${moduleCode}` : "Review the lessons"}</button>
        </div>
      </div>
    </Page>
  );
}

/** Before the readiness check: what it is, in the server's words, and what the learner can do now. */
export function EnglishCheckIntro({ title, message, facts, canStart, busy, error, resultLabel, onStart, onResult, onBack }: {
  title: string;
  message: string;
  facts: string[];
  canStart: boolean;
  busy: boolean;
  error: string | null;
  resultLabel: string | null;
  onStart: () => void;
  onResult: () => void;
  onBack: () => void;
}) {
  return (
    <Page label={title}>
      <div><button type="button" className={GAME_BACK} onClick={onBack}>‹ Back to harbour</button></div>
      <div className={`${CARD} m-auto max-w-[620px] px-8 py-7`}>
        <h1 className="m-0 li-display text-[28px] leading-tight">{title}</h1>
        <p className="m-0 text-[17px] leading-[1.5]">{message}</p>
        {canStart && (
          <ul className="m-0 flex flex-col gap-1 pl-5 text-[16px]">
            {facts.map((f) => <li key={f}>{f}</li>)}
            <li>No hints. Each answer is final.</li>
            <li>You can leave and come back: your answers are saved.</li>
          </ul>
        )}
        {error && <p role="alert" className="m-0 text-[15px] text-[#b5462d]">{error}</p>}
        <div className="flex flex-wrap gap-2">
          {canStart && <button type="button" className={kb("", true)} disabled={busy} onClick={onStart}>{busy ? "Starting…" : "Start the check"}</button>}
          {resultLabel && <button type="button" className={kb(canStart ? "g" : "", true)} onClick={onResult}>{resultLabel}</button>}
          <button type="button" className={kb("g", true)} onClick={onBack}>{canStart ? "Do it later" : "Back to harbour"}</button>
        </div>
      </div>
    </Page>
  );
}

export interface EnglishSkillScore { name: string; right: number; total: number; pct: number; lessonKey: string; lessonTitle: string }

export function EnglishTestResult({ composition, name, right, total, pct, band, skills, homeLabel = "Back to harbour", onLesson, onHarbour }: {
  name: string;
  right: number;
  total: number;
  pct: number | null;
  band: string | null;
  composition?: ReactNode;
  skills: EnglishSkillScore[];
  homeLabel?: string;
  onLesson: (lessonKey: string) => void;
  onHarbour: () => void;
}) {
  const compact = useCompact();
  return (
    <Page label={`${name} result`}>
      {composition}
      <div className={`${CARD} items-center px-6 py-6 text-center`}>
        <span className={E.eye}>{name} finished</span>
        <h1 className="m-0 li-display text-[28px] leading-tight">{right} of {total} parts right</h1>
        {pct !== null && <p className="m-0 text-[18px]">{Math.round(pct)}%{band ? ` · ${band[0]!.toUpperCase()}${band.slice(1)}` : ""}</p>}
        <p className={E.small}>This is a NextScholar skill profile, not an official ASEAN Scholarship score.</p>
      </div>
      <ul className={`m-0 list-none gap-3 p-0 ${compact ? "flex flex-col" : "grid grid-cols-2"}`}>
        {skills.map((s) => (
          <li key={s.name} className={CARD}>
            <b className={`${TITLE_FONT} text-[20px]`}>{s.name}</b>
            <span>{s.right} of {s.total} right ({Math.round(s.pct)}%)</span>
            <button type="button" className={`${kb("g", true)} self-start`} onClick={() => onLesson(s.lessonKey)}>Review {s.lessonTitle}</button>
          </li>
        ))}
      </ul>
      <div><button type="button" className={kb("", true)} onClick={onHarbour}>{homeLabel}</button></div>
    </Page>
  );
}
