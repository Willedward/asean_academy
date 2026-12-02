"use client";

import { useId, useRef, useState } from "react";

import { passageOf, QUESTION_TYPE_NAME, type EnglishPart, type EnglishQuestion } from "../../lib/english-course";
import { cx, kb } from "../learn-ui";
import { ChestText } from "./chest-text";
import { prefersReducedMotion, useDevice } from "../../lib/viewport";
import { FLAG, useE } from "./english-ui";
import {
  allAnswered, answeredCount, applyCheck, applyRetryCheck, giveUp, hasAnswer, isCloze, markPart, optionText, paragraphRef, setBanked, splitGaps, usedWords, wordBank,
  type EnglishAnswer, type EnglishQState,
} from "./english-marking";
import { CheckIcon, CrossIcon } from "../../components/icons";
import { playSfx } from "../../lib/sfx";

/* ------------------------------------------------------------------------------------------------
 * One English question (all its parts), the way William's English player behaves, in our exam-paper look.
 *   learn   hints, Check per part (feedback_timing after_item) or one Check for the whole question (after_group);
 *           after marking, the right option is green, a wrong pick red with its rationale, and tapping any
 *           option shows why it fits or not. Each part is checked once (William: one attempt per item).
 *           retry (practice only, 3 Nov 2026): a wrong first check doesn't show the answer yet; the student gets
 *           one more go (or "Show the answer"). The score still counts the first check.
 *   exam    protected forms: no hints, no marking, the parent keeps the answers.
 *   review  after a paper: everything marked from the answers, with rationales; nothing can change.
 * Passage questions: passage on the left, parts on the right, each pane scrolls.
 *   banked cloze  word bank above the passage (each word once, used words greyed), a select in every gap;
 *                 tap a gap then a word to drop it in
 *   open cloze    a typed box in every gap, marked with checkShortText
 *   reading       numbered paragraphs; the paragraph a part names ("in paragraph 2") lights up
 * The parent keeps the state (value / onChange) so Back and Next show the same marks; give each question its
 * own React key so the local bits (active gap, tapped option) reset.
 * ---------------------------------------------------------------------------------------------- */

export type EnglishQuestionMode = "learn" | "exam" | "review";

export interface EnglishQuestionViewProps {
  question: EnglishQuestion;
  mode: EnglishQuestionMode;
  value: EnglishQState;
  onChange: (s: EnglishQState) => void;
  /** "fill" takes the parent's height (paper screens); "inline" gives passage questions a fixed 560px height (lesson). */
  fit?: "fill" | "inline";
  /** Question number on a paper. */
  number?: number;
  /** Practice: one more go after a wrong first check before the answer shows (one-part feedback only). */
  retry?: boolean;
  /** Narrow column (a lesson with the AI tutor open): an inline passage question stacks the passage above the parts. */
  narrow?: boolean;
  onReport?: (questionKey: string) => void;
}

/** The sound for a check: "right" when every part it just marked is right, one soft "wrong" if any is not
 * (a first miss with a second go counts as not right yet). Nothing when the check marked nothing new. */
function checkSound(q: EnglishQuestion, before: EnglishQState, after: EnglishQState, retry: boolean) {
  const look = (s: EnglishQState, pos: number) => { const s2 = retry ? s.second?.[pos] : undefined; return s2 !== undefined ? s2 : s.marked[pos]; };
  let right = false, wrong = false;
  for (const p of q.parts) {
    const was = look(before, p.position), now = look(after, p.position);
    if (now === was || now === undefined) continue;
    if (now === true) right = true; else wrong = true;
  }
  if (wrong) playSfx("wrong"); else if (right) playSfx("right");
}

type OptLook = "" | "sel" | "right" | "wrong" | "missed" | "peek";
const gapPrompt = (p: EnglishPart) => p.prompt.replace(/^[^:]{0,40}\bgap\s+\d+\s*:\s*/i, "");
const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function EnglishQuestionView({ question: q, mode, value, onChange, fit = "fill", number, onReport, retry = false, narrow = false }: EnglishQuestionViewProps) {
  const uid = useId().replace(/:/g, "");
  /* phase 19: bigger tap targets on phone and tablet (EC); on a phone a passage and its questions stack behind a
   * Passage / Questions switch (the paragraph navigator stays); a tablet keeps them side by side */
  const E = useE(), phone = useDevice() === "phone";
  const [tab, setTab] = useState<"passage" | "questions">("passage");
  const passage = passageOf(q);
  const cloze = !!passage && isCloze(q);
  const reading = !!passage && !cloze;
  const banked = cloze && q.question_type === "banked_cloze";
  const [peek, setPeek] = useState<Record<number, string>>({});
  const [active, setActive] = useState<number>(q.parts[0]?.position ?? 1);
  const [para, setPara] = useState<number>(() => paragraphRef(q.parts[0]?.prompt ?? "") ?? 1);
  const passRef = useRef<HTMLDivElement>(null);

  const learn = mode === "learn", exam = mode === "exam", review = mode === "review";
  /* chest links only while learning, and never in a word-meaning question (it would give the answer away) */
  const noChest = !learn || q.question_type === "vocabulary_in_context";
  /** true / false once a part is marked; undefined while open (and always in exam mode) */
  const second = (p: EnglishPart) => (learn && retry ? value.second?.[p.position] : undefined);
  const trying = (p: EnglishPart) => second(p) === "trying";
  const markOf = (p: EnglishPart): boolean | undefined => {
    if (review) return markPart(p, value.answers[p.position]);
    if (!learn) return undefined;
    const s2 = second(p);
    if (s2 === "trying") return undefined;
    if (typeof s2 === "boolean") return s2;
    return value.marked[p.position];
  };
  const locked = (p: EnglishPart) => review || markOf(p) !== undefined;
  const group = q.feedback_timing === "after_group";
  const allMarked = q.parts.every((p) => markOf(p) !== undefined);

  const setAnswer = (pos: number, a: EnglishAnswer) => onChange({ ...value, answers: { ...value.answers, [pos]: a } });
  const check = (pos: number | null) => {
    const next = retry && pos !== null && !group ? applyRetryCheck(q, value, pos) : applyCheck(q, value, pos);
    if (learn) checkSound(q, value, next, retry);
    onChange(next);
  };
  const toggleHint = (pos: number) => { if (!value.hints[pos]) playSfx("hint"); onChange({ ...value, hints: { ...value.hints, [pos]: !value.hints[pos] } }); };

  const showPara = (n: number) => {
    setPara(n);
    const el = document.getElementById(`${uid}-p${n}`), pane = passRef.current;
    if (phone) { if (el && tab === "passage") el.scrollIntoView({ block: "start", behavior: "smooth" }); return; }
    if (el && pane) pane.scrollTo({ top: Math.max(0, el.offsetTop - 12), behavior: prefersReducedMotion() ? "auto" : "smooth" });
  };
  const focusPart = (p: EnglishPart) => {
    setActive(p.position);
    const ref = reading ? paragraphRef(p.prompt) : null;
    if (ref && ref !== para) showPara(ref);
  };

  /* ---------- the bits every part shares ---------- */
  const canHint = (p: EnglishPart) => learn && !locked(p) && !!p.hint;
  const hintBtn = (p: EnglishPart) => canHint(p)
    ? <button className={E.hintBtn} type="button" aria-expanded={!!value.hints[p.position]} onClick={() => toggleHint(p.position)}>{value.hints[p.position] ? "Hide hint" : "Hint"}</button>
    : null;
  const hintCard = (p: EnglishPart) => canHint(p) && value.hints[p.position] ? <div className={E.hint}><b>Hint</b><span>{p.hint}</span></div> : null;
  const hintBits = (p: EnglishPart) => canHint(p) ? <><div className={E.arow}>{hintBtn(p)}</div>{hintCard(p)}</> : null;

  const feedback = (p: EnglishPart) => {
    if (trying(p)) {
      return (
        <div id={`${uid}-fb${p.position}`} className={E.fb(false)} role="status">
          <span className={`${E.fbHead} text-[#9a3a24]`}>Not quite. Have another go.</span>
          <p>{p.hint ? "Use the hint if you need it, then check again." : "Read it once more, then check again."}</p>
          <div className={E.arow}><button type="button" className={E.hintBtn} onClick={() => { playSfx("showMe"); onChange(giveUp(value, p.position)); }}>Show the answer</button></div>
        </div>
      );
    }
    const ok = markOf(p);
    if (ok === undefined || exam) return null;
    const secondGo = typeof second(p) === "boolean";
    const r = p.response, a = value.answers[p.position];
    const answerLine = r.type === "single_choice" ? `The answer is ${r.correct_key}, “${optionText(p, r.correct_key)}”.`
      : r.type === "multiple_response" ? `The answers are ${r.correct_keys.join(" and ")}.`
      : `The answer is “${r.canonical_answer}”.`;
    const picked = r.type === "single_choice" && typeof a === "string" && a !== r.correct_key ? a : null;
    const pk = peek[p.position];
    return (
      <>
        <div className={E.fb(ok)} role="status">
          <span className={`${E.fbHead} ${ok ? "text-[#17796f]" : "text-[#9a3a24]"}`}>{ok ? (secondGo ? "Nice, right on the second go!" : "Nice!") : hasAnswer(a) ? `Not quite. ${answerLine}` : `No answer. ${answerLine}`}</span>
          {picked && r.type === "single_choice" && r.choice_rationales[picked] && <p><b>Why not {picked}:</b> {r.choice_rationales[picked]}</p>}
          {r.type === "short_text" && r.rationale && <p>{r.rationale}</p>}
          <p>{p.correct_explanation}</p>
        </div>
        {r.type !== "short_text" && !cloze && (
          pk && r.choice_rationales[pk]
            ? <div className={E.why}><b>{pk}. {optionText(p, pk)}</b><br />{r.choice_rationales[pk]}</div>
            : <p className={E.tapNote}>Tap any option to see why it fits or not.</p>
        )}
      </>
    );
  };

  const itemCheck = (p: EnglishPart) => learn && !group && !locked(p) ? (
    <div className={E.arow}><button className={kb("", true)} type="button" disabled={!hasAnswer(value.answers[p.position])} onClick={() => check(p.position)}>{trying(p) ? "Check again" : "Check"}</button></div>
  ) : null;

  /* ---------- a choice or typed part (everything except cloze gaps) ---------- */
  const part = (p: EnglishPart, i: number) => {
    const r = p.response, a = value.answers[p.position], ok = markOf(p), lk = locked(p);
    const head = (
      <div className="flex items-start gap-2.5">
        <span className={E.plab}>{i + 1}</span>
        <div className={E.prompt} id={`${uid}-q${p.position}`}><ChestText text={p.prompt} off={noChest} /></div>
      </div>
    );
    let body: React.ReactNode;
    if (r.type === "short_text") {
      body = lk
        ? <div className={cx(E.input(ok ? "ok" : "no"), "min-h-[48px]")} aria-label="Your answer">{typeof a === "string" && a ? a : "No answer"}</div>
        : <input className={E.input("")} aria-labelledby={`${uid}-q${p.position}`} aria-invalid={trying(p) || undefined} aria-describedby={trying(p) ? `${uid}-fb${p.position}` : undefined} placeholder="Type your answer" autoComplete="off" spellCheck={false} maxLength={200}
            value={typeof a === "string" ? a : ""} onChange={(e) => setAnswer(p.position, e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && learn && !group && hasAnswer(a)) check(p.position); }} />;
    } else {
      const multi = r.type === "multiple_response";
      const chosen = (k: string) => (Array.isArray(a) ? a.includes(k) : a === k);
      const isRight = (k: string) => (r.type === "single_choice" ? r.correct_key === k : r.correct_keys.includes(k));
      body = (
        <div className={E.opts} role={multi ? "group" : "radiogroup"} aria-labelledby={`${uid}-q${p.position}`}>
          {multi && !lk && <span className={E.small}>Choose {r.correct_keys.length}.</span>}
          {r.options.map((o) => {
            const look: OptLook = ok === undefined
              ? (chosen(o.key) ? "sel" : "")
              : isRight(o.key) ? (multi && !chosen(o.key) ? "missed" : "right") : chosen(o.key) ? "wrong" : peek[p.position] === o.key ? "peek" : "";
            const tap = () => {
              if (lk) { if (!exam) setPeek((x) => ({ ...x, [p.position]: x[p.position] === o.key ? "" : o.key })); return; }
              if (multi) { const cur = Array.isArray(a) ? a : []; setAnswer(p.position, cur.includes(o.key) ? cur.filter((k) => k !== o.key) : [...cur, o.key]); }
              else setAnswer(p.position, o.key);
            };
            return (
              <button key={o.key} type="button" className={E.opt(look, lk)} role={multi ? "checkbox" : "radio"} aria-checked={chosen(o.key)} onClick={tap}>
                <span className={E.optKey(look === "missed" ? "" : look, multi)}>{o.key}</span>
                <span className="min-w-0 flex-1 pt-0.5">{o.text}</span>
                {ok !== undefined && (isRight(o.key) ? <span className={E.mark(true)} role="img" aria-label="right answer"><CheckIcon /></span> : chosen(o.key) ? <span className={E.mark(false)} role="img" aria-label="your answer, not right"><CrossIcon /></span> : null)}
              </button>
            );
          })}
        </div>
      );
    }
    return (
      <div key={p.position} className={cx(E.part, reading && active === p.position && E.partActive)} onFocusCapture={() => focusPart(p)} onPointerDown={() => focusPart(p)}>
        {head}
        {body}
        {hintBits(p)}
        {itemCheck(p)}
        {feedback(p)}
      </div>
    );
  };

  /* ---------- cloze gaps ---------- */
  const bank = banked ? wordBank(q) : [];
  const used = usedWords(value.answers);
  const gapId = (n: number) => `${uid}-g${n}`;
  const partAt = (n: number) => q.parts.find((p) => p.position === n);
  const nextEmpty = (after: number, answers = value.answers) => {
    const open = q.parts.filter((p) => !locked(p) && !hasAnswer(answers[p.position]));
    return (open.find((p) => p.position > after) ?? open[0])?.position;
  };
  const putWord = (key: string) => {
    const p = partAt(active);
    if (!p || locked(p)) return;
    const answers = setBanked(value.answers, active, key);
    onChange({ ...value, answers });
    const nx = nextEmpty(active, answers);
    if (nx !== undefined) setActive(nx);
  };
  const gap = (n: number) => {
    const p = partAt(n);
    if (!p) return <span key={`g${n}`}>[{n}]</span>;
    const a = value.answers[n], ok = markOf(p), lk = locked(p);
    const st = ok === undefined ? "" : ok ? "ok" : "no";
    const fix = ok === false && !exam ? (p.response.type === "short_text" ? p.response.canonical_answer : p.response.type === "single_choice" ? optionText(p, p.response.correct_key) : "") : "";
    return (
      <span key={`g${n}`} className={E.gap(st, active === n && !lk)}>
        <span className={E.gapNum} aria-hidden>{n}</span>
        {banked ? (
          <select id={gapId(n)} className={E.gapSel} aria-label={`Gap ${n}`} aria-invalid={ok === false || undefined} disabled={lk}
            value={typeof a === "string" ? a : ""} onFocus={() => setActive(n)} onChange={(e) => onChange({ ...value, answers: setBanked(value.answers, n, e.target.value) })}>
            <option value="">choose</option>
            {bank.map((o) => { const at = used.get(o.key); return <option key={o.key} value={o.key}>{o.text}{at !== undefined && at !== n ? ` (in gap ${at})` : ""}</option>; })}
          </select>
        ) : (
          <input id={gapId(n)} className={E.gapIn} aria-label={`Gap ${n}`} aria-invalid={ok === false || undefined} disabled={lk} autoComplete="off" spellCheck={false} maxLength={32} placeholder="one word"
            value={typeof a === "string" ? a : ""} onFocus={() => setActive(n)} onChange={(e) => setAnswer(n, e.target.value)} />
        )}
        {fix && <span className={E.gapFix} title="The right word">→ {fix}</span>}
      </span>
    );
  };
  const gapRow = (p: EnglishPart) => (
    <div key={p.position} className={cx(E.gapRow(active === p.position), "cursor-pointer")}
      onClick={(e) => { if ((e.target as HTMLElement).closest("button")) return; setActive(p.position); document.getElementById(gapId(p.position))?.focus({ preventScroll: false }); }}>
      <div className="flex items-start gap-2.5"><span className={E.plab}>{p.position}</span><span className="flex-1 pt-0.5 text-[16px] leading-[1.4]">{sentence(gapPrompt(p))}</span>{hintBtn(p)}</div>
      {hintCard(p)}
      {itemCheck(p)}
      {feedback(p)}
    </div>
  );

  /* ---------- the Check for after_group questions ---------- */
  const groupBar = learn && group && !allMarked ? (
    <div className={E.groupBar}>
      <span className="min-w-0 flex-1 text-[14px]">{answeredCount(q, value.answers)} of {q.parts.length} {isCloze(q) ? "gaps filled" : "answered"}{allAnswered(q, value.answers) ? "" : `. ${isCloze(q) ? "Fill them all" : "Answer them all"}, then check.`}</span>
      <button className={kb("", true)} type="button" disabled={!allAnswered(q, value.answers)} onClick={() => check(null)}>{q.parts.length > 1 ? "Check answers" : "Check"}</button>
    </div>
  ) : null;

  const header = (
    <div className={E.qhead}>
      {number !== undefined && <span className={E.pill(false)}>Question {number}</span>}
      <span className={E.pill()}>{QUESTION_TYPE_NAME[q.question_type]}</span>
      {/* labelled, so the dots don't read as a second progress count (QA T4-30) */}
      <span className={E.diff} role="img" aria-label={`Difficulty ${q.difficulty} of 5`} title={`Difficulty ${q.difficulty} of 5`}><span aria-hidden className="mr-0.5 text-[11px] font-black uppercase tracking-[.05em] text-[#4e6667]">Difficulty</span>{[1, 2, 3, 4, 5].map((d) => <i key={d} className={E.diffDot(d <= q.difficulty)} />)}</span>
      {exam && <span className={E.small}>Results at the end</span>}
      {onReport && <button className={E.report} type="button" onClick={() => onReport(q.stable_key)}>{FLAG}Report a problem</button>}
    </div>
  );

  const instructions = (() => {
    const [lead, task] = q.instructions.split(/\s*Prompt:\s*/);
    return (
      <>
        <p className={E.instr}>{lead}</p>
        {task && <div className={E.taskBox}><span className={E.eye}>The task</span><div>{task}</div></div>}
      </>
    );
  })();

  /* ---------- no passage: one column ---------- */
  if (!passage) {
    return (
      <div className="flex flex-col gap-3.5">
        {header}
        <h3 className={E.qtitle}>{q.title}</h3>
        {instructions}
        <div className="flex flex-col gap-3">{q.parts.map(part)}</div>
        {groupBar}
      </div>
    );
  }

  /* ---------- passage: two panes ---------- */
  const passagePane = (cls: string) => (
        <div className={cx(cls, "relative")} ref={passRef} aria-label="Passage">
          {banked && (
            <div className={E.bank} style={phone ? { top: 60 } : undefined} aria-label="Word bank">
              <span className={E.eye}>Word bank · {bank.length} words for {q.parts.length} gaps · each word once</span>
              <div className="flex flex-wrap gap-1.5">
                {bank.map((o) => {
                  const at = used.get(o.key), p = partAt(active);
                  return (
                    <button key={o.key} type="button" className={E.bankChip(at !== undefined, !!p && !locked(p))} disabled={review || allMarked} aria-pressed={at !== undefined}
                      title={at !== undefined ? `In gap ${at}` : `Put in gap ${active}`} onClick={() => putWord(o.key)}>
                      {o.text}{at !== undefined && <span className="ml-1 text-[11px] no-underline">{at}</span>}
                    </button>
                  );
                })}
              </div>
              {!allMarked && !review && <span className={E.small}>Tap a gap, then a word. Or pick from the gap&apos;s list.</span>}
            </div>
          )}
          <h3 className={E.ptitle}>{passage.title}</h3>
          {reading && (
            <div className={cx(E.pnav, "mb-2")} aria-label="Paragraphs">
              <span className={E.small}>Paragraph</span>
              {passage.paragraphs.map((_, i) => <button key={i} type="button" className={E.pnavBtn(para === i + 1)} aria-current={para === i + 1 || undefined} aria-label={`Paragraph ${i + 1}`} onClick={() => showPara(i + 1)}>{i + 1}</button>)}
            </div>
          )}
          <div className={cx("flex flex-col", cloze ? "gap-3" : "gap-1")}>
            {passage.paragraphs.map((text, i) => cloze
              ? <p key={i} className={E.clozePara}>{splitGaps(text).map((b, j) => ("gap" in b ? gap(b.gap) : <span key={j}>{b.text}</span>))}</p>
              : (
                <section key={i} id={`${uid}-p${i + 1}`} className={E.rpara(para === i + 1)} aria-label={`Paragraph ${i + 1}`}>
                  <span className={E.rnum(para === i + 1)} aria-hidden>{i + 1}</span>
                  <p className={E.para}><ChestText text={text} off={noChest} /></p>
                </section>
              ))}
          </div>
          {passage.attribution && <p className={E.attrib}>{passage.attribution}</p>}
        </div>
  );
  const questionsPane = (cls: string) => (
        <div className={cx(cls, "flex flex-col gap-3")}>
          <h3 className={E.qtitle}>{q.title}</h3>
          {phone && reading && (
            <button type="button" className="min-h-[44px] cursor-pointer self-start rounded-[12px] border-2 border-[#f4cfc2] bg-[#fff7f3] px-3 text-[14px] font-extrabold text-[#8f3b23]"
              onClick={() => { setTab("passage"); window.setTimeout(() => document.getElementById(`${uid}-p${para}`)?.scrollIntoView({ block: "start" }), 0); }}>Read paragraph {para} ›</button>
          )}
          {instructions}
          <div className="flex flex-col gap-2">{cloze ? q.parts.map(gapRow) : q.parts.map(part)}</div>
          {groupBar && <div className="sticky bottom-0 z-[2] -mx-1 mt-auto bg-white pt-1 shadow-[0_-8px_10px_-8px_rgba(0,0,0,.18)]">{groupBar}</div>}
        </div>
  );
  if (phone) {
    const tabCls = (on: boolean) => cx("min-h-[44px] flex-1 cursor-pointer rounded-[12px] text-[14px] font-black focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40]", on ? "bg-white text-[#0f3d40] shadow-[0_2px_0_#e2d5b8]" : "text-[#4e6667]");
    return (
      <div className="flex flex-col gap-3">
        {header}
        <div role="tablist" aria-label="Passage or questions" className="sticky top-0 z-[3] flex gap-1 rounded-[16px] bg-[#f3ead6] p-1 shadow-[0_6px_10px_-8px_rgba(0,0,0,.25)]">
          <button type="button" role="tab" aria-selected={tab === "passage"} className={tabCls(tab === "passage")} onClick={() => setTab("passage")}>Passage</button>
          <button type="button" role="tab" aria-selected={tab === "questions"} className={tabCls(tab === "questions")} onClick={() => setTab("questions")}>{cloze ? `Gaps (${q.parts.length})` : `Questions (${q.parts.length})`}</button>
        </div>
        <div className={tab === "passage" ? "contents" : "hidden"}>{passagePane("rounded-[16px] border-2 border-[#efe4cc] border-t-[6px] border-t-[#e07a5f] bg-[#fffdf8] px-3.5 py-3")}</div>
        <div className={tab === "questions" ? "contents" : "hidden"}>{questionsPane("rounded-[16px] border-2 border-[#efe4cc] bg-white px-3.5 py-3")}</div>
      </div>
    );
  }
  return (
    <div className={cx("flex min-h-0 flex-col gap-3", fit === "fill" ? "h-full" : narrow ? "h-[720px]" : "h-[560px]")}>
      {header}
      <div className={cx(narrow ? "grid min-h-0 grid-rows-[minmax(0,5fr)_minmax(0,6fr)] gap-3" : E.split, "flex-1")}>
        {passagePane(E.passagePane)}
        {questionsPane(E.pane)}
      </div>
    </div>
  );
}
