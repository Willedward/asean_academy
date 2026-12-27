"use client";

/* Try a free lesson (no account): pick the entry level, read two parts of a real lesson, answer three of its
 * own practice questions with instant marking from the server, see the result straight away, then save it.
 * Every answer is checked on the server; the browser never has an answer before the visitor gives one. */

import { ArrowLeft, Check, Copy, Lightbulb, MessageCircle, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";

import { MathContent, type ContentBlock } from "@/components/math-content";
import { NsLogo } from "@/living-islands/components/ns-logo";
import { ApiRequestError } from "@/lib/api/errors";
import {
  answerTryLesson,
  finishTryLesson,
  getTryLesson,
  startTryLesson,
  TRY_CLAIM_KEY,
  TRY_STORAGE_KEY,
  type TryLang,
  type TryLessonAnswer,
  type TryLessonQuestion,
  type TryLessonResult,
  type TryLessonView,
  type TryLevel,
} from "@/lib/api/try-lesson";

import { tryCopy, withLang, type TryCopy } from "./copy";

type Step =
  | { kind: "level" }
  | { kind: "section"; index: number }
  | { kind: "intro" }
  | { kind: "question"; index: number }
  | { kind: "result" }
  | { kind: "save" };

type Stored = { token: string; level: TryLevel; startedAt: number; sectionsRead: string[] };
type Section = {
  stable_key: string;
  type: string;
  title: string;
  blocks?: ContentBlock[];
  prompt?: ContentBlock[];
  steps?: { position: number; content: ContentBlock[] }[];
};
type Part = { position: number; prompt: ContentBlock[]; input_placeholder: string; response_type: string; label?: string | null };
type Solution = { parts: { position: number; canonical_latex: string; steps: { position: number; content: ContentBlock[] }[] }[] };

/** Outside the component, so marking the start time is not mistaken for work done while drawing. */
const clock = () => Date.now();

function readStored(): Stored | null {
  try {
    const raw = window.localStorage.getItem(TRY_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Stored) : null;
  } catch {
    return null;
  }
}
function writeStored(value: Stored | null) {
  try {
    if (value) window.localStorage.setItem(TRY_STORAGE_KEY, JSON.stringify(value));
    else window.localStorage.removeItem(TRY_STORAGE_KEY);
  } catch {
    /* Private mode: the lesson still works, it just can't resume after a reload. */
  }
}

function errorText(copy: TryCopy, error: unknown): string {
  if (error instanceof ApiRequestError) {
    if (error.status === 410 || error.status === 401) return copy.expired;
    if (error.status === 429) return copy.tooMany;
  }
  return copy.error;
}

export function TryLessonFlow({ lang, initialLevel, openLevels = ["sec1", "sec3"], origin }: { lang: TryLang; initialLevel?: TryLevel; openLevels?: TryLevel[]; origin: string }) {
  const copy = tryCopy(lang);
  const [step, setStep] = useState<Step>({ kind: "level" });
  const [level, setLevel] = useState<TryLevel | null>(initialLevel ?? null);
  const [lesson, setLesson] = useState<TryLessonView | null>(null);
  const [stored, setStored] = useState<Stored | null>(null);
  const [result, setResult] = useState<TryLessonResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const main = useRef<HTMLElement>(null);

  /* Resume after a reload or a phone call, for up to a day. */
  useEffect(() => {
    const saved = readStored();
    if (!saved) return;
    let live = true;
    getTryLesson(saved.token)
      .then((view) => {
        if (!live) return;
        setStored(saved);
        setLevel(saved.level);
        setLesson(view);
        const pending = view.questions.findIndex((question) => question.status === "pending");
        if (view.status !== "in_progress") setStep({ kind: "question", index: view.questions.length - 1 });
        else if (pending > 0) setStep({ kind: "question", index: pending });
        else if (saved.sectionsRead.length >= view.sections.length) setStep({ kind: "intro" });
        else setStep({ kind: "section", index: saved.sectionsRead.length });
      })
      .catch(() => writeStored(null));
    return () => {
      live = false;
    };
  }, []);

  /* Each new step: move focus to the content and back to the top, so screen readers and keyboards follow. */
  useEffect(() => {
    main.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [step]);

  const remember = useCallback((next: Stored) => {
    setStored(next);
    writeStored(next);
  }, []);

  const begin = async () => {
    if (!level) return;
    setBusy(true);
    setError(null);
    try {
      const started = await startTryLesson(level, lang);
      const { token, ...view } = started;
      remember({ token, level, startedAt: clock(), sectionsRead: [] });
      setLesson(view);
      setStep({ kind: "section", index: 0 });
    } catch (caught) {
      setError(errorText(copy, caught));
    } finally {
      setBusy(false);
    }
  };

  const restart = () => {
    writeStored(null);
    setStored(null);
    setLesson(null);
    setResult(null);
    setError(null);
    setStep({ kind: "level" });
  };

  const finish = async () => {
    if (!stored) return;
    setBusy(true);
    setError(null);
    try {
      const done = await finishTryLesson(stored.token, stored.sectionsRead);
      setResult(done);
      try {
        window.localStorage.setItem(TRY_CLAIM_KEY, done.claim_code);
      } catch {
        /* The code is on screen and in the WhatsApp message as well. */
      }
      setStep({ kind: "result" });
    } catch (caught) {
      setError(errorText(copy, caught));
    } finally {
      setBusy(false);
    }
  };

  const sections = (lesson?.sections ?? []) as Section[];
  const questions = lesson?.questions ?? [];
  const total = sections.length + 1 + questions.length + 1;
  const position =
    step.kind === "level" ? 0
    : step.kind === "section" ? step.index + 1
    : step.kind === "intro" ? sections.length + 1
    : step.kind === "question" ? sections.length + 2 + step.index
    : total;

  return (
    <div className="nst nst-auto nst-page" lang={lang === "id" ? "id" : "en"}>
      <a className="nst-skip" href="#try-main">{copy.skip}</a>
      <header className="nst-top">
        <div className="nst-top-in">
          {step.kind === "level" || step.kind === "result" || step.kind === "save" ? (
            <a href={withLang("/", lang)} className="nst-icon-btn nst-logo-link">
              <NsLogo />
            </a>
          ) : (
            <a href={withLang("/", lang)} className="nst-icon-btn" aria-label={copy.close}>
              <X size={22} aria-hidden />
            </a>
          )}
          {step.kind !== "level" && step.kind !== "save" ? (
            <>
              <div
                className="nst-track"
                role="progressbar"
                aria-label={copy.progress(position, total)}
                aria-valuemin={0}
                aria-valuemax={total}
                aria-valuenow={position}
              >
                <span style={{ width: `${Math.round((position / total) * 100)}%` }} />
              </div>
              <span className="nst-count" aria-hidden>{position}/{total}</span>
            </>
          ) : null}
        </div>
      </header>

      <main id="try-main" ref={main} tabIndex={-1} className={`nst-main${step.kind === "level" || step.kind === "save" || step.kind === "result" ? " nst-narrow" : ""}`}>
        {error ? (
          <div className="nst-banner" role="alert" style={{ marginBottom: 20 }}>
            {error}{" "}
            <button type="button" className="nst-btn nst-btn-text" style={{ minHeight: 44 }} onClick={restart}>{copy.restart}</button>
          </div>
        ) : null}

        {step.kind === "level" ? (
          <LevelStep copy={copy} level={level} open={openLevels} onPick={setLevel} />
        ) : null}

        {step.kind === "section" && lesson ? (
          <SectionStep copy={copy} lesson={lesson} section={sections[step.index]!} />
        ) : null}

        {step.kind === "intro" ? (
          <div className="nst-enter">
            <p className="nst-eyebrow">{lesson?.lesson_title}</p>
            <h1 className="nst-title">{copy.introTitle}</h1>
            <p className="nst-lead">{copy.introLead}</p>
          </div>
        ) : null}

        {step.kind === "question" && lesson && stored ? (
          <QuestionStep
            key={questions[step.index]!.stable_key}
            copy={copy}
            lang={lang}
            token={stored.token}
            number={step.index + 1}
            total={questions.length}
            question={questions[step.index]!}
            onUpdate={(updated) =>
              setLesson((current) =>
                current
                  ? { ...current, questions: current.questions.map((item) => (item.stable_key === updated.stable_key ? updated : item)) }
                  : current,
              )
            }
            onError={(caught) => setError(errorText(copy, caught))}
          />
        ) : null}

        {step.kind === "result" && result ? (
          <ResultStep copy={copy} lang={lang} result={result} questions={questions} startedAt={stored?.startedAt} origin={origin} />
        ) : null}

        {step.kind === "save" && result ? (
          <SaveStep copy={copy} lang={lang} result={result} origin={origin} />
        ) : null}
      </main>

      {/* The screen's main action sits in a bar at the bottom, in reach of a thumb. */}
      <footer className="nst-bottom">
        <div className={`nst-bottom-in${step.kind === "level" || step.kind === "save" || step.kind === "result" ? " nst-narrow" : ""}`}>
          {step.kind === "level" ? (
            <button type="button" className="nst-btn nst-btn-main" disabled={!level || busy} onClick={begin}>
              {busy ? copy.starting : copy.start}
            </button>
          ) : null}
          {step.kind === "section" ? (
            <>
              {step.index > 0 ? (
                <button type="button" className="nst-btn nst-btn-line" onClick={() => setStep({ kind: "section", index: step.index - 1 })}>
                  <ArrowLeft size={18} aria-hidden /> {copy.back}
                </button>
              ) : null}
              <button
                type="button"
                className="nst-btn nst-btn-main"
                onClick={() => {
                  const key = sections[step.index]!.stable_key;
                  if (stored && !stored.sectionsRead.includes(key)) remember({ ...stored, sectionsRead: [...stored.sectionsRead, key] });
                  setStep(step.index + 1 < sections.length ? { kind: "section", index: step.index + 1 } : { kind: "intro" });
                }}
              >
                {copy.gotIt}
              </button>
            </>
          ) : null}
          {step.kind === "intro" ? (
            <button type="button" className="nst-btn nst-btn-main" onClick={() => setStep({ kind: "question", index: 0 })}>
              {copy.introGo}
            </button>
          ) : null}
          {step.kind === "question" ? (
            <QuestionFooter
              copy={copy}
              question={questions[step.index]}
              last={step.index + 1 >= questions.length}
              busy={busy}
              onNext={() => (step.index + 1 < questions.length ? setStep({ kind: "question", index: step.index + 1 }) : void finish())}
            />
          ) : null}
          {step.kind === "result" ? (
            <button type="button" className="nst-btn nst-btn-main" onClick={() => setStep({ kind: "save" })}>
              {copy.save}
            </button>
          ) : null}
          {step.kind === "save" ? (
            <>
              <button type="button" className="nst-btn nst-btn-line" onClick={() => setStep({ kind: "result" })}>
                <ArrowLeft size={18} aria-hidden /> {copy.back}
              </button>
              {/* The parent's page offers both ways in: the free waiting list and the plans. */}
              <a className="nst-btn nst-btn-main" href={result ? withLang(`/try/saved?code=${encodeURIComponent(result.claim_code)}`, lang) : withLang("/plans?source=try-lesson", lang)}>
                {copy.createAccount}
              </a>
            </>
          ) : null}
        </div>
      </footer>
    </div>
  );
}

function LevelStep({ copy, level, open, onPick }: { copy: TryCopy; level: TryLevel | null; open: TryLevel[]; onPick: (level: TryLevel) => void }) {
  const options: { key: TryLevel; badge: string; title: string; sub: string; ready: boolean }[] = [
    { key: "sec1", badge: "1", title: copy.sec1, sub: copy.sec1Sub, ready: open.includes("sec1") },
    { key: "sec3", badge: "3", title: copy.sec3, sub: copy.sec3Sub, ready: open.includes("sec3") },
  ];
  const ready = options.filter((option) => option.ready);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const move = (from: TryLevel, by: number) => {
    const at = ready.findIndex((option) => option.key === from);
    const next = ready[(at + by + ready.length) % ready.length]!;
    onPick(next.key);
    refs.current[options.indexOf(next)]?.focus();
  };
  const first = ready[0]?.key;
  return (
    <div className="nst-enter">
      <h1 className="nst-title" id="try-level-title">{copy.levelTitle}</h1>
      <p className="nst-lead">{copy.levelLead}</p>
      <div className="nst-options" role="radiogroup" aria-labelledby="try-level-title">
        {options.map((option, index) => {
          const checked = level === option.key;
          return (
            <button
              key={option.key}
              ref={(node) => {
                refs.current[index] = node;
              }}
              type="button"
              role="radio"
              aria-checked={checked}
              aria-disabled={option.ready ? undefined : true}
              tabIndex={option.ready && (checked || (!level && option.key === first)) ? 0 : -1}
              className="nst-option"
              onClick={() => option.ready && onPick(option.key)}
              onKeyDown={(event) => {
                if (event.key === "ArrowDown" || event.key === "ArrowRight") { event.preventDefault(); move(option.key, 1); }
                if (event.key === "ArrowUp" || event.key === "ArrowLeft") { event.preventDefault(); move(option.key, -1); }
              }}
            >
              <span className="nst-option-badge" aria-hidden>{option.badge}</span>
              <span>
                <b>{option.title}</b>
                <span className="sub">{option.ready ? option.sub : copy.comingLater}</span>
              </span>
            </button>
          );
        })}
      </div>
      <p className="nst-small" style={{ marginTop: 18 }}>{copy.englishNote}</p>
    </div>
  );
}

function SectionStep({ copy, lesson, section }: { copy: TryCopy; lesson: TryLessonView; section: Section }) {
  const example = section.type === "worked_example";
  return (
    <article className="nst-enter" key={section.stable_key} lang="en">
      <p className="nst-eyebrow">{lesson.lesson_title}</p>
      <div className="nst-card">
        <span className="nst-section-type">{example ? copy.workedExample : copy.learn}</span>
        <h1 className="nst-h2" style={{ marginTop: 6 }}>{section.title}</h1>
        {section.blocks ? (
          <div className="nst-prose nst-display-scroll"><MathContent blocks={section.blocks} /></div>
        ) : null}
        {example && section.prompt ? (
          <>
            <div className="nst-example-prompt nst-display-scroll"><MathContent blocks={section.prompt} /></div>
            <ol className="nst-steps">
              {(section.steps ?? []).map((item) => (
                <li key={item.position}>
                  <span className="nst-step-n" aria-hidden>{item.position}</span>
                  <div className="body nst-display-scroll"><MathContent blocks={item.content} /></div>
                </li>
              ))}
            </ol>
          </>
        ) : null}
      </div>
    </article>
  );
}

/* Typing powers and times signs is hard on a phone keyboard: two keys put them in for you. */
const SYMBOLS = ["^", "×"];

function QuestionStep({
  copy, lang, token, number, total, question, onUpdate, onError,
}: {
  copy: TryCopy;
  lang: TryLang;
  token: string;
  number: number;
  total: number;
  question: TryLessonQuestion;
  onUpdate: (question: TryLessonQuestion) => void;
  onError: (error: unknown) => void;
}) {
  const content = question.question as { stem: ContentBlock[]; parts: Part[] };
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [last, setLast] = useState<TryLessonAnswer | null>(null);
  const [checking, setChecking] = useState(false);
  const [showWorking, setShowWorking] = useState(false);
  const inputs = useRef<Record<string, HTMLInputElement | null>>({});
  const feedback = useRef<HTMLDivElement>(null);
  const finished = question.status !== "pending";
  const hints = (last && !last.question_finished ? last.hints : question.hints) as { parts: { position: number; content: ContentBlock[] }[] }[];
  const solution = (last?.solution ?? question.solution) as Solution | null;
  const ready = content.parts.every((part) => (answers[String(part.position)] ?? "").trim() !== "");

  /* A finished question moves focus to the answer and working; a miss keeps focus in the field for the
     second try and is read out by the live region below. */
  useEffect(() => {
    if (last?.question_finished) feedback.current?.focus();
  }, [last]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!ready || checking || finished) return;
    setChecking(true);
    try {
      const marked = await answerTryLesson(token, question.stable_key, answers);
      setLast(marked);
      if (!marked.format_error) {
        onUpdate({
          ...question,
          attempts: marked.attempts,
          status: marked.question_finished ? (marked.correct ? "correct" : "incorrect") : "pending",
          hints: marked.hints,
          solution: marked.solution,
        });
        if (!marked.question_finished) {
          const first = content.parts[0];
          if (first) inputs.current[String(first.position)]?.select();
        }
      }
    } catch (caught) {
      onError(caught);
    } finally {
      setChecking(false);
    }
  };

  const insert = (position: number, symbol: string) => {
    const input = inputs.current[String(position)];
    const value = answers[String(position)] ?? "";
    const start = input?.selectionStart ?? value.length;
    const end = input?.selectionEnd ?? value.length;
    const next = value.slice(0, start) + symbol + value.slice(end);
    setAnswers((current) => ({ ...current, [String(position)]: next }));
    requestAnimationFrame(() => {
      input?.focus();
      input?.setSelectionRange(start + symbol.length, start + symbol.length);
    });
  };

  const formatErrors = last?.format_error ? last.parts.filter((part) => part.error) : [];
  const missedOnce = !finished && question.attempts > 0;
  const right = question.status === "correct";

  return (
    <form id="try-question" className="nst-enter" onSubmit={submit} noValidate>
      <h1 className="nst-eyebrow">{copy.question(number, total)}</h1>
      <div className="nst-card" lang="en">
        {content.stem.length ? <div className="nst-q-prompt nst-display-scroll"><MathContent blocks={content.stem} /></div> : null}
        {content.parts.map((part) => {
          const key = String(part.position);
          const id = `try-answer-${question.stable_key}-${key}`;
          const unreadable = formatErrors.find((item) => item.position === part.position);
          const algebra = part.response_type === "algebraic_expression";
          return (
            <div key={key} className="nst-field" style={{ marginTop: content.stem.length ? 18 : 0 }}>
              <div className="nst-q-prompt nst-display-scroll" id={`${id}-prompt`}>
                {part.label ? <b>{part.label} </b> : null}
                <MathContent blocks={part.prompt} />
              </div>
              <label className="nst-label" htmlFor={id} style={{ marginTop: 16 }} lang={lang}>
                {copy.yourAnswer}
              </label>
              <input
                ref={(node) => {
                  inputs.current[key] = node;
                }}
                id={id}
                className="nst-input"
                inputMode={algebra ? "text" : "decimal"}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                enterKeyHint="done"
                maxLength={200}
                placeholder={part.input_placeholder}
                value={answers[key] ?? ""}
                disabled={finished}
                aria-describedby={unreadable ? `${id}-msg` : `${id}-prompt`}
                aria-invalid={unreadable ? true : undefined}
                onChange={(event) => setAnswers((current) => ({ ...current, [key]: event.target.value }))}
              />
              {algebra && !finished ? (
                <div className="nst-keys" role="group" aria-label={copy.keysLabel}>
                  {SYMBOLS.map((symbol) => (
                    <button key={symbol} type="button" className="nst-key" onClick={() => insert(part.position, symbol)} aria-label={symbol === "^" ? "power ^" : "times ×"}>
                      {symbol}
                    </button>
                  ))}
                </div>
              ) : null}
              {unreadable ? (
                <p className="nst-field-msg" id={`${id}-msg`} role="alert">
                  {copy.unreadable} <span lang="en">{unreadable.error}</span>
                </p>
              ) : null}
            </div>
          );
        })}
      </div>

      {missedOnce ? (
        <div className="nst-feedback is-miss">
          <div className="nst-feedback-head"><Lightbulb size={20} aria-hidden /> {copy.notQuite}</div>
          <p>{copy.tryAgain}</p>
          {hints.map((hint, index) => (
            <div key={index} style={{ marginTop: 10 }} lang="en">
              <b lang={lang}>{copy.hint}: </b>
              {hint.parts.map((part) => <MathContent key={part.position} blocks={part.content} />)}
            </div>
          ))}
        </div>
      ) : null}

      {finished ? (
        <div className={`nst-feedback ${right ? "is-right" : "is-miss"}`} ref={feedback} tabIndex={-1}>
          <div className="nst-feedback-head">
            {right ? <Check size={20} aria-hidden /> : <Lightbulb size={20} aria-hidden />}
            {right ? copy.right : copy.workingTitle}
          </div>
          {right ? <p>{copy.rightLead}</p> : null}
          {solution ? (
            <>
            {right ? (
              <button type="button" className="nst-btn nst-btn-text" style={{ minHeight: 44, paddingLeft: 0, marginTop: 4 }} onClick={() => setShowWorking((open) => !open)} aria-expanded={showWorking} aria-controls={`try-working-${question.stable_key}`}>
                {showWorking ? copy.hideWorking : copy.showWorking}
              </button>
            ) : null}
            {!right || showWorking ? (
              <div id={`try-working-${question.stable_key}`} className={right ? "nst-working" : undefined} lang="en">
                {solution.parts.map((part) => (
                  <div key={part.position} style={{ marginTop: 8 }}>
                    <p style={{ margin: 0 }}>
                      <b lang={lang}>{copy.answerWas}: </b>
                      <MathContent blocks={[{ type: "inline_math", latex: part.canonical_latex }]} />
                    </p>
                    <ol className="nst-steps" style={{ marginTop: 10 }}>
                      {part.steps.map((item) => (
                        <li key={item.position}>
                          <span className="nst-step-n" aria-hidden>{item.position}</span>
                          <div className="body nst-display-scroll"><MathContent blocks={item.content} /></div>
                        </li>
                      ))}
                    </ol>
                  </div>
                ))}
              </div>
            ) : null}
            </>
          ) : null}
        </div>
      ) : null}
      <p className="nst-sr" aria-live="polite">
        {last && !last.format_error ? (last.question_finished ? (last.correct ? copy.right : copy.workingTitle) : `${copy.notQuite}. ${copy.tryAgain}`) : ""}
      </p>
    </form>
  );
}

function QuestionFooter({ copy, question, last, busy, onNext }: { copy: TryCopy; question?: TryLessonQuestion; last: boolean; busy: boolean; onNext: () => void }) {
  if (!question) return null;
  if (question.status === "pending") {
    return (
      <button type="submit" form="try-question" className="nst-btn nst-btn-main">
        {copy.check}
      </button>
    );
  }
  return (
    <button type="button" className="nst-btn nst-btn-main" disabled={busy} onClick={onNext}>
      {last ? copy.seeResult : copy.continue}
    </button>
  );
}

function whatsappLink(copy: TryCopy, lang: TryLang, code: string, origin: string) {
  const base = typeof window !== "undefined" ? window.location.origin : origin;
  const link = `${base}${withLang(`/try/saved?code=${encodeURIComponent(code)}`, lang)}`;
  return `https://wa.me/?text=${encodeURIComponent(copy.whatsapp(link))}`;
}

function ResultStep({
  copy, lang, result, questions, startedAt, origin,
}: {
  copy: TryCopy;
  lang: TryLang;
  result: TryLessonResult;
  questions: TryLessonQuestion[];
  startedAt?: number;
  origin: string;
}) {
  const [now] = useState(() => Date.now());
  const minutes = useMemo(() => Math.max(1, Math.round((now - (startedAt ?? now)) / 60000)), [now, startedAt]);
  return (
    <div className="nst-enter">
      <p className="nst-eyebrow">{result.lesson_title}</p>
      <h1 className="nst-title">{copy.resultTitle}</h1>
      <div className="nst-stats">
        <div className="nst-card nst-stat">
          <b>{copy.resultRight(result.questions_correct, result.questions_total)}</b>
          <span>{copy.resultRightLabel}</span>
          <div className="nst-dots" aria-hidden>
            {questions.map((question) => (
              <span key={question.stable_key} className={`nst-dot ${question.status === "correct" ? "is-right" : "is-miss"}`}>
                {question.status === "correct" ? <Check size={16} /> : null}
              </span>
            ))}
          </div>
        </div>
        <div className="nst-card nst-stat">
          <b>{copy.resultTime(minutes)}</b>
          <span>{copy.resultTimeLabel}</span>
        </div>
      </div>
      <p className="nst-lead">{copy.resultPart(result.lesson_title, result.lesson_sections_total, result.lesson_practice_total)}</p>
      <div className="nst-actions-col">
        <a className="nst-btn nst-btn-line" href={whatsappLink(copy, lang, result.claim_code, origin)} target="_blank" rel="noopener noreferrer">
          <MessageCircle size={18} aria-hidden /> {copy.showParent}
        </a>
      </div>
      <p className="nst-small" style={{ marginTop: 10 }}>{copy.showParentHint}</p>
    </div>
  );
}

function SaveStep({ copy, lang, result, origin }: { copy: TryCopy; lang: TryLang; result: TryLessonResult; origin: string }) {
  const [copied, setCopied] = useState(false);
  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(result.claim_code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* The code stays on screen to copy by hand. */
    }
  };
  const claimPath = `/try/claim?code=${encodeURIComponent(result.claim_code)}`;
  return (
    <div className="nst-enter">
      {/* eslint-disable-next-line @next/next/no-img-element -- a fixed 64 px brand icon from /public */}
      <img className="nst-app-icon" src="/icons/icon-192.png" alt="" width={64} height={64} />
      <h1 className="nst-title" style={{ marginTop: 18 }}>{copy.saveTitle}</h1>
      <p className="nst-lead">{copy.saveLead}</p>
      <div className="nst-card" style={{ marginTop: 22 }}>
        <p className="nst-label" id="try-code-label" style={{ marginBottom: 10 }}>{copy.codeLabel}</p>
        <div className="nst-code" aria-labelledby="try-code-label">
          <span>{result.claim_code}</span>
          <button type="button" className="nst-btn nst-btn-line" style={{ minHeight: 44, padding: "0 16px", fontSize: 15 }} onClick={copyCode}>
            {copied ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />} {copied ? copy.copied : copy.copy}
          </button>
        </div>
        <span className="nst-sr" role="status">{copied ? copy.copied : ""}</span>
        <ol className="nst-numbered">
          <li>{copy.step1}</li>
          <li>{copy.step2}</li>
        </ol>
      </div>
      <div className="nst-actions-col">
        <a className="nst-btn nst-btn-line" href={whatsappLink(copy, lang, result.claim_code, origin)} target="_blank" rel="noopener noreferrer">
          <MessageCircle size={18} aria-hidden /> {copy.showParent}
        </a>
        <a className="nst-btn nst-btn-text" href={withLang(`/login?next=${encodeURIComponent(claimPath)}`, lang)}>
          {copy.haveAccount}
        </a>
      </div>
    </div>
  );
}
