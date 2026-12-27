"use client";

/* ------------------------------------------------------------------------------------------------
 * // NEW (4 Dec 2026): the student's side of essay review (design: plans/english-essays/ai-essay-review-design-2026-12-04.md).
 * 16 Dec 2026 (Alvaro, with William): the feedback is written by AI and checked by plain code. No person reads or
 * checks an essay, so no screen may say that one does. The AI isn't switched on yet; the samples show the layout.
 *   review    the essay on lined paper with inline comments (tap one: criterion, note, error code, "Practise this",
 *             "This looks wrong" hides it),
 *             a level range instead of a grade, two strengths, two priorities, one rewrite task
 *   rewrite   rewrite one paragraph, "Check my paragraph" (met, partly, not yet), 3 tries, then a model paragraph
 *   errors    the error log over all the student's essays and the next three drills
 *   photo     a photo of a handwritten essay read back as text; the student checks the unsure words before handing in
 *   waiting   where the essay is now (quick checks, AI feedback, checking the feedback)
 *   failed    the feedback failed its checks twice: nothing is shown, the try is given back, what to do instead
 *   hold      the kind message when the safety check stops an essay: it isn't sent to AI, talk to an adult you trust
 *   mine, limit, paused, slow   the states added 16 Dec 2026, drawn in essay-states-student.tsx
 * Targets: "english-essay:E6:review" (and :rewrite, :errors, :photo, :waiting, :failed, :hold), parsed in english-layer.tsx.
 * ---------------------------------------------------------------------------------------------- */
import { useMemo, useState, type ReactNode } from "react";

import type { Stage } from "../../art/hornbill-art";
import { HornbillPortrait } from "../../components/hornbills";
import { GAME_BACK } from "../../components/game-ui";
import { CheckIcon, PencilIcon } from "../../components/icons";
import { useFocusLook } from "../../lib/look";
import { wordCount } from "../../lib/writing-check";
import { cx, kb, useCompact } from "../learn-ui";
import { CRITERIA, PROMPTS, SAMPLE_STUDENT } from "./essay-content";
import { CRITERION_ORDER, segmentParagraph } from "./essay-rules";
import { PAST_CODES, PHOTO_SAMPLE, REWRITE_TASK, SAMPLE_REVIEW } from "./essay-review-content";
import {
  checkRewrite, ERROR_CODES, errorLog, LEVEL_MAX, LEVEL_NAME, nextDrills, overallRange, rangeLabel, REWRITE_TRIES,
  type LevelRange, type ReviewComment, type RewriteCheck,
} from "./essay-review-rules";
import { LimitView, MyEssaysView, PausedView, SlowView } from "./essay-states-student";
import { E, EC, TITLE_FONT } from "./english-ui";
import { dk, dkText } from "../../lib/dark";

export type ReviewScreen = "review" | "rewrite" | "errors" | "photo" | "waiting" | "failed" | "hold" | "mine" | "limit" | "paused" | "slow";
export const REVIEW_SCREENS: ReviewScreen[] = ["review", "rewrite", "errors", "photo", "waiting", "failed", "hold", "mine", "limit", "paused", "slow"];

const CARD = "flex flex-col gap-2 rounded-[20px] border-[3px] border-b-[6px] border-ns-dark bg-[#fffaf0] px-4 py-3.5";
const SOFT = "rounded-[16px] border-2 border-[#efe4cc] bg-white px-4 py-3";
const FIELD = "w-full resize-none rounded-[12px] border-2 border-[#e8dcc3] bg-white px-3 py-2 text-[16px] font-bold leading-[1.5] text-[#0f3d40] placeholder:font-semibold placeholder:text-[#a59d8a] focus-visible:border-[#e07a5f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ns-ink";
const BY_AI = "Written by AI and checked by our app, not by a person. It can make mistakes. If a comment looks wrong, tap it and tell us.";
const NOT_OFFICIAL = "A practice estimate from NextScholar, not an official ASEAN Scholarship score.";

export function EssayReviewFlow({ code, start, stage, onClose, onAction }: {
  code: string; start: ReviewScreen; stage: Stage; onClose: () => void;
  /** Open another English target (a drill, the essay start). */
  onAction: (target: string) => void;
}) {
  const compact = useCompact();
  const focus = useFocusLook();
  const [view, setView] = useState<ReviewScreen>(start);
  const [rewriteMet, setRewriteMet] = useState(false);
  const [noEssays, setNoEssays] = useState(false);
  const mine = () => setView("mine");
  const C = (desk: string, comp: string) => (compact ? comp : desk);

  const close = <button type="button" className={GAME_BACK} onClick={onClose}>‹ Back to {code}</button>;
  const back = (to: ReviewScreen, label = "Back") => <button type="button" className={GAME_BACK} onClick={() => setView(to)}>‹ {label}</button>;
  const head = (title: string, left: ReactNode, pill: string) => (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-2">{left}<span className={E.pill(false)}>{pill}</span></div>
      <h1 className={`m-0 li-display ${C("text-[30px]", "text-[24px]")} leading-tight`}>{title}</h1>
    </div>
  );
  const entry = start === view ? close : null;

  let body: ReactNode;
  if (view === "review") {
    body = <ReviewView compact={compact} head={head("Your essay feedback", entry ?? back("errors", "Error log"), "AI feedback")} onRewrite={() => setView("rewrite")} onErrors={() => setView("errors")} onAction={onAction} />;
  } else if (view === "rewrite") {
    body = <RewriteView compact={compact} head={head("Rewrite one paragraph", entry ?? back("review", "Review"), "Rewrite")} onMet={() => setRewriteMet(true)} onDone={() => setView("errors")} />;
  } else if (view === "errors") {
    body = <ErrorsView compact={compact} met={rewriteMet} head={head("Your error log", entry ?? back("review", "Review"), "Error log")} onAction={onAction} onReview={() => setView("review")} />;
  } else if (view === "photo") {
    body = <PhotoView compact={compact} head={head("Check how we read your photo", entry ?? close, "Hand in")} onConfirm={() => setView("waiting")} />;
  } else if (view === "waiting") {
    body = <WaitingView focus={focus} stage={stage} compact={compact} onClose={onClose} onDemo={() => setView("review")} />;
  } else if (view === "failed") {
    body = <FailedView focus={focus} stage={stage} onClose={mine} onErrors={() => setView("errors")} onRetry={() => setView("waiting")} />;
  } else if (view === "mine") {
    body = <MyEssaysView head={head("My essays", close, "Essays")} empty={noEssays} onEmpty={() => setNoEssays((v) => !v)} onWrite={() => onAction(`english-essay:${code}`)}
      onOpen={(s) => { if (s === "draft") onAction(`english-essay:${code}`); else setView(s === "ready" ? "review" : "waiting"); }} />;
  } else if (view === "limit") {
    body = <LimitView focus={focus} stage={stage} onMine={mine} onErrors={() => setView("errors")} />;
  } else if (view === "paused") {
    body = <PausedView focus={focus} stage={stage} onMine={mine} />;
  } else if (view === "slow") {
    body = <SlowView focus={focus} stage={stage} onMine={mine} onRetry={() => setView("waiting")} />;
  } else {
    body = <HoldView focus={focus} stage={stage} onClose={onClose} />;
  }

  return (
    <div className={compact ? EC.harbour : E.harbour} role="dialog" aria-label={`${code} essay review`} data-li-learn={compact || undefined} data-ui="study">
      <div className={C("absolute inset-0 box-border flex flex-col gap-3 overflow-y-auto px-8 pt-5 pb-5", "mx-auto box-border flex w-full max-w-[760px] flex-col gap-3 px-3 pt-3 pb-6")}>{body}</div>
    </div>
  );
}

/* ---------- the level range: five steps, the range shaded ---------- */

export function RangeBar({ r, ink = dkText("#0f3d40"), small }: { r: LevelRange; ink?: string; small?: boolean }) {
  return (
    <span className="flex items-center gap-[3px]" role="img" aria-label={`${rangeLabel(r)}, on a scale from ${LEVEL_NAME[1]} to ${LEVEL_NAME[LEVEL_MAX]}`}>
      {Array.from({ length: LEVEL_MAX }, (_, i) => {
        const on = i + 1 >= r.low && i + 1 <= r.high;
        return <span key={i} className={cx("rounded-full border-2 border-ns-dark", small ? "h-2.5 w-4" : "h-3.5 w-7")} style={{ background: on ? ink : dk("#fff", "#0d3033") }} />;
      })}
    </span>
  );
}

/* ---------- review: lined paper with inline comments ---------- */

function ReviewView({ compact, head, onRewrite, onErrors, onAction }: { compact: boolean; head: ReactNode; onRewrite: () => void; onErrors: () => void; onAction: (t: string) => void }) {
  const essay = SAMPLE_STUDENT, rv = SAMPLE_REVIEW;
  const [active, setActive] = useState<string | null>(null);
  /* comments the student said are wrong: hidden at once, and counted in the admin monitor */
  const [wrong, setWrong] = useState<string[]>([]);
  const comments = useMemo(() => rv.comments.filter((c) => !wrong.includes(c.id)), [rv, wrong]);
  const byId = useMemo(() => new Map(comments.map((c) => [c.id, c])), [comments]);
  const overall = overallRange(rv.levels);
  const prompt = PROMPTS[essay.promptKey];
  const cur = active ? byId.get(active) : undefined;

  const paper = (
    <div className="relative rounded-[16px] border-2 border-[#e8dcc3] bg-[#fffdf8] shadow-[0_8px_18px_-14px_rgba(0,0,0,.35)]">
      <div className={cx("relative bg-[linear-gradient(transparent_33px,#d6e4ee_33px)] bg-[length:100%_34px] bg-local py-[34px] before:absolute before:inset-y-0 before:w-[2px] before:bg-[#f0b7a8] before:content-['']", compact ? "pr-3 pl-10 before:left-[28px]" : "pr-8 pl-[76px] before:left-[56px]")}>
        <h2 className={`m-0 ${TITLE_FONT} text-[22px] leading-[34px]`}>{essay.title}</h2>
        {essay.paragraphs.map((p, i) => (
          <div key={i} className="mb-[34px] last:mb-0">
            <p className="m-0 text-[17px] font-semibold leading-[34px] text-[#1d3a39]">
              {segmentParagraph(p, comments).map((s, j) => {
                const c = s.commentId ? byId.get(s.commentId) : undefined;
                if (!c) return <span key={j}>{s.text}</span>;
                const col = CRITERIA[c.criterion].colour, on = active === c.id;
                return (
                  <mark key={j} role="button" tabIndex={0} aria-expanded={on} aria-label={`${CRITERIA[c.criterion].label} comment`}
                    onClick={() => setActive(on ? null : c.id)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setActive(on ? null : c.id); } }}
                    className={cx("cursor-pointer rounded-[4px] px-[1px] text-inherit [box-decoration-break:clone] focus-visible:outline-2 focus-visible:outline-[#0f3d40]", c.kind === "fix" && "underline decoration-wavy decoration-[1.5px] underline-offset-[5px]")}
                    style={{ backgroundColor: on ? col.strong : col.bg, textDecorationColor: c.kind === "fix" ? col.ink : undefined, boxShadow: on ? `0 0 0 2px ${col.ink}` : undefined }}>
                    {s.text}
                  </mark>
                );
              })}
            </p>
            {/* the comment opens right under its paragraph, so it reads in place on a phone too */}
            {cur && essay.paragraphs[i]!.includes(cur.quote) ? <CommentCard c={cur} onClose={() => setActive(null)} onAction={onAction} onWrong={() => { setWrong((w) => [...w, cur.id]); setActive(null); }} /> : null}
          </div>
        ))}
      </div>
    </div>
  );

  const side = (
    <div className="flex flex-col gap-3">
      {wrong.length ? <p role="status" className="m-0 rounded-[12px] bg-[#d8f2e4] px-3 py-2 text-[14px] font-extrabold text-[#0e6b47]">Thanks. We hid {wrong.length === 1 ? "that comment" : `${wrong.length} comments`} and counted your report.</p> : null}
      <div className={CARD}>
        <span className={E.eye}>Where this essay is now</span>
        <b className={`${TITLE_FONT} text-[26px] leading-tight`}>{rangeLabel(overall)}</b>
        <RangeBar r={overall} />
        <span className={E.small}>A range, never one exact grade. {NOT_OFFICIAL}</span>
      </div>
      <div className={SOFT}>
        <b className={`${TITLE_FONT} text-[17px]`}>Two things you did well</b>
        <ul className="m-0 mt-1 flex list-disc flex-col gap-1 pl-5 text-[14px] leading-snug text-[#2c4a48]">{rv.strengths.map((s) => <li key={s}>{s}</li>)}</ul>
      </div>
      <section aria-label="Each criterion" className={cx(SOFT, "flex flex-col gap-2")}>
        <b className={`${TITLE_FONT} text-[17px]`}>Each part of your essay</b>
        {CRITERION_ORDER.map((k) => {
          const cr = CRITERIA[k], r = rv.levels[k], n = comments.filter((c) => c.criterion === k).length;
          return (
            <div key={k} className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span aria-hidden className="h-3 w-3 flex-none rounded-full border-2 border-ns-dark" style={{ background: cr.colour.strong }} />
              <span className="min-w-[150px] flex-1 text-[14px]">{cr.label}</span>
              <RangeBar r={r} ink={cr.colour.ink} small />
              <span className="w-full pl-5 text-[12px] text-[#4e6667]">{rangeLabel(r)} · {n} comment{n === 1 ? "" : "s"} on the essay</span>
            </div>
          );
        })}
      </section>
      <div className={CARD}>
        <b className={`${TITLE_FONT} text-[18px]`}>Two things to work on</b>
        <p className="m-0 text-[14px] leading-snug"><b>1.</b> {rv.priorities[0]}</p>
        <p className="m-0 text-[14px] leading-snug"><b>2.</b> {rv.priorities[1]}</p>
        <p className="m-0 rounded-[10px] bg-[#fdebc8] px-2.5 py-1.5 text-[14px] leading-snug"><b>Rewrite:</b> {rv.revision}</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={kb("", true)} onClick={onRewrite}>Rewrite paragraph {rv.rewritePara + 1}</button>
          <button type="button" className={kb("g", true)} onClick={onErrors}>My error log</button>
        </div>
      </div>
      {prompt ? (
        <details className="rounded-[16px] border-2 border-[#efe4cc] bg-white px-3 py-2">
          <summary className={cx("cursor-pointer text-[14px] font-black", compact && "min-h-[40px] py-2")}>The prompt: {prompt.name}</summary>
          <p className="m-0 mt-1.5 text-[14px] leading-[1.45] text-[#2c4a48]">{prompt.text}</p>
        </details>
      ) : null}
      <p className="m-0 rounded-[12px] border-2 border-dashed border-[#cfc8b6] px-3 py-2 text-[13px] text-[#5f5a4d]">{BY_AI}</p>
    </div>
  );

  return compact ? (
    <div className="flex flex-col gap-3">{head}<span className={E.small}>Tap a highlight to read the comment.</span>{paper}{side}</div>
  ) : (
    <div className="grid min-h-0 flex-1 grid-cols-[1fr_400px] gap-5">
      <div className="flex min-h-0 flex-col gap-2.5">{head}<span className={E.small}>Tap a highlight to read the comment. Wavy lines are things to fix.</span><div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{paper}</div></div>
      <div className="flex min-h-0 flex-col overflow-y-auto overscroll-contain pr-1 pt-1">{side}</div>
    </div>
  );
}

function CommentCard({ c, onClose, onAction, onWrong }: { c: ReviewComment; onClose: () => void; onAction: (t: string) => void; onWrong: () => void }) {
  const cr = CRITERIA[c.criterion], code = c.code ? ERROR_CODES[c.code] : undefined;
  return (
    <div role="region" aria-label="Comment" className="relative z-[1] my-2 flex flex-col gap-1.5 rounded-[14px] border-2 bg-white px-3 py-2.5 shadow-[0_10px_22px_-14px_rgba(0,0,0,.45)] animate-[li-pin_.2s_ease-out] motion-reduce:animate-none" style={{ borderColor: cr.colour.ink }}>
      <div className="flex items-center gap-2">
        <span aria-hidden className={cx("flex h-5 w-5 flex-none items-center justify-center rounded-full text-white", c.kind === "good" ? "bg-[#1f9d6b]" : "bg-[#b5462d]")}>{c.kind === "good" ? <CheckIcon /> : <PencilIcon />}</span>
        <b className="text-[14px]" style={{ color: cr.colour.ink }}>{cr.label} · {c.kind === "good" ? "well done" : "to fix"}</b>
        <button type="button" className="ml-auto flex h-9 min-w-9 cursor-pointer items-center justify-center rounded-[10px] text-[18px] text-[#4e6667] hover:bg-[#f3ead6]" aria-label="Close comment" onClick={onClose}>×</button>
      </div>
      <p className="m-0 text-[15px] leading-snug text-[#0f3d40]">{c.note}</p>
      {code ? (
        <div className="flex flex-wrap items-center gap-2 border-t border-dashed border-[#efe4cc] pt-1.5">
          <span className="rounded-full bg-[#f3ead6] px-2 py-[2px] text-[12px] font-black text-[#5f5a4d]">{code.label}</span>
          <button type="button" className={kb("s", true, "ml-auto")} onClick={() => onAction(code.drill.target)}>Practise: {code.drill.label}</button>
        </div>
      ) : null}
      <button type="button" className="min-h-9 cursor-pointer self-start rounded-[8px] text-[13px] font-extrabold text-[#4e6667] underline underline-offset-2 hover:text-[#0f3d40] focus-visible:outline-2 focus-visible:outline-[#0f3d40]" onClick={onWrong}>This comment looks wrong</button>
    </div>
  );
}

/* ---------- rewrite one paragraph ---------- */

function RewriteView({ compact, head, onMet, onDone }: { compact: boolean; head: ReactNode; onMet: () => void; onDone: () => void }) {
  const original = SAMPLE_STUDENT.paragraphs[SAMPLE_REVIEW.rewritePara]!;
  const [text, setText] = useState("");
  const [tries, setTries] = useState(0);
  const [res, setRes] = useState<RewriteCheck | null>(null);
  const words = wordCount(text);
  const out = tries >= REWRITE_TRIES && res?.result !== "met";
  const check = () => {
    const r = checkRewrite(REWRITE_TASK, original, text);
    setRes(r); setTries((t) => t + 1);
    if (r.result === "met") onMet();
  };
  const tone = res?.result === "met" ? { bg: dk("#d8f2e4", "#1b4f3d"), ink: dk("#0e6b47", "#8fe0bd"), title: "Target met" } : res?.result === "partly" ? { bg: dk("#fdecc4", "#4a3b1c"), ink: dk("#7a5208", "#f6cf74"), title: "Nearly there" } : { bg: dk("#fde4dc", "#4f302a"), ink: dk("#8f3b23", "#ffb8a3"), title: "Not yet" };

  return (
    <div className={compact ? "flex flex-col gap-3" : "grid min-h-0 flex-1 grid-cols-[1fr_360px] gap-5"}>
      <div className="flex flex-col gap-3">
        {head}
        <div className={`${E.taskBox} text-[15px]`}><b className="mr-1.5 text-[#8f3b23]">Your task.</b>{REWRITE_TASK.prompt}</div>
        <div className={SOFT}>
          <span className={E.eye}>Your first version (paragraph {SAMPLE_REVIEW.rewritePara + 1})</span>
          <p className="m-0 mt-1 text-[15px] leading-[1.55] text-[#4e6667]">{original}</p>
        </div>
        <label className="flex flex-col gap-1.5">
          <span className="flex items-baseline gap-2"><b className={`${TITLE_FONT} text-[17px]`}>Your new paragraph</b><span className={cx(E.small, "ml-auto")} aria-live="polite">{words} words</span></span>
          <textarea className={FIELD} rows={compact ? 7 : 8} value={text} disabled={res?.result === "met"} onChange={(e) => setText(e.target.value)} placeholder="That morning showed me..." />
        </label>
        <div className="flex flex-wrap items-center gap-2">
          {res?.result === "met" ? <button type="button" className={kb("", true)} onClick={onDone}>See my error log</button>
            : <button type="button" className={kb("", true)} disabled={out || words === 0} onClick={check}>Check my paragraph</button>}
          <span className={E.small}>{res?.result === "met" ? "Done. This doesn't use one of your essays for the month." : out ? "That was your last try. Read the example, then try it in your next essay." : `Try ${Math.min(tries + 1, REWRITE_TRIES)} of ${REWRITE_TRIES}. Rewrites are free.`}</span>
        </div>
      </div>
      <div className="flex flex-col gap-3">
        {res ? (
          <div role="status" className="flex flex-col gap-1.5 rounded-[16px] border-2 px-4 py-3" style={{ background: tone.bg, borderColor: tone.ink }}>
            <b className={`${TITLE_FONT} text-[19px]`} style={{ color: tone.ink }}>{tone.title}</b>
            {res.result === "met" ? <p className="m-0 text-[14px] leading-snug">Your paragraph starts from the stall, explains why the list helped and says what you learned.</p>
              : <ul className="m-0 flex list-disc flex-col gap-1 pl-5 text-[14px] leading-snug">{res.notes.map((n) => <li key={n}>{n}</li>)}</ul>}
          </div>
        ) : (
          <div className={SOFT}>
            <b className={`${TITLE_FONT} text-[17px]`}>What the check looks for</b>
            <ul className="m-0 mt-1 flex list-disc flex-col gap-1 pl-5 text-[14px] leading-snug text-[#2c4a48]">
              <li>It starts from the stall, so it links back</li><li>It explains why, with because, so or without</li><li>It says what you learned</li><li>Three or four sentences</li>
            </ul>
          </div>
        )}
        {out || res?.result === "met" ? (
          <div className={SOFT}>
            <b className={`${TITLE_FONT} text-[17px]`}>One way to write it</b>
            <p className="m-0 mt-1 text-[14px] leading-[1.55] text-[#2c4a48]">{REWRITE_TASK.models[0]}</p>
            <span className={E.small}>An example, not the only right answer.</span>
          </div>
        ) : null}
        <p className="m-0 rounded-[12px] border-2 border-dashed border-[#cfc8b6] px-3 py-2 text-[13px] text-[#5f5a4d]">Checked by simple rules, so it looks for key words and length, not how good your ideas are.</p>
      </div>
    </div>
  );
}

/* ---------- error log and next drills ---------- */

function ErrorsView({ compact, met, head, onAction, onReview }: { compact: boolean; met: boolean; head: ReactNode; onAction: (t: string) => void; onReview: () => void }) {
  const codes = [...PAST_CODES, ...SAMPLE_REVIEW.comments.map((c) => c.code).filter((c): c is string => !!c)];
  const log = errorLog(codes), drills = nextDrills(log), top = log[0]?.count ?? 1;
  return (
    <div className={compact ? "flex flex-col gap-3" : "grid min-h-0 flex-1 grid-cols-[1fr_380px] gap-5"}>
      <div className="flex flex-col gap-3">
        {head}
        <p className={E.instr}>Every mistake found in your essays goes here. The ones at the top are the ones to fix first.</p>
        {met ? <p className="m-0 rounded-[12px] bg-[#d8f2e4] px-3 py-2 text-[14px] font-extrabold text-[#0e6b47]">Rewrite done. Nice work.</p> : null}
        <ul className="m-0 flex list-none flex-col gap-2 p-0" aria-label="Mistakes, most frequent first">
          {log.map((r) => {
            const cr = CRITERIA[r.criterion];
            return (
              <li key={r.code} className={cx(SOFT, "flex flex-col gap-1.5 py-2.5")}>
                <div className="flex items-center gap-2">
                  <span aria-hidden className="h-3 w-3 flex-none rounded-full border-2 border-ns-dark" style={{ background: cr.colour.strong }} />
                  <b className="text-[15px]">{r.label}</b>
                  <span className="ml-auto text-[14px] font-black" style={{ color: cr.colour.ink }}>{r.count}×</span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-[#f3ead6]"><div className="h-full rounded-full" style={{ width: `${(r.count / top) * 100}%`, background: cr.colour.ink }} /></div>
                <span className="text-[12px] text-[#4e6667]">{cr.label}</span>
              </li>
            );
          })}
        </ul>
        <span className={E.small}>Sample log: this essay and two earlier ones.</span>
      </div>
      <div className="flex flex-col gap-3">
        <div className={CARD}>
          <b className={`${TITLE_FONT} text-[20px]`}>Your next drills</b>
          <span className={E.small}>Short practice that targets your top mistakes. About 10 minutes each.</span>
          {drills.map((d, i) => (
            <button key={d.code} type="button" onClick={() => onAction(d.drill.target)}
              className="flex cursor-pointer items-center gap-3 rounded-[16px] border-2 border-ns-dark bg-white px-3 py-2.5 text-left hover:bg-[#fff4ef] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40]">
              <span aria-hidden className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-[#0f3d40] text-[15px] font-black text-[#fffaf0]">{i + 1}</span>
              <span className="flex min-w-0 flex-col"><b className="text-[15px]">{d.drill.label}</b><span className="text-[13px] text-[#4e6667]">For: {d.label.toLowerCase()}</span></span>
            </button>
          ))}
        </div>
        <button type="button" className={kb("g", true, "self-start")} onClick={onReview}>Back to my review</button>
      </div>
    </div>
  );
}

/* ---------- photo: check how we read it ---------- */

function PhotoView({ compact, head, onConfirm }: { compact: boolean; head: ReactNode; onConfirm: () => void }) {
  const words = Object.keys(PHOTO_SAMPLE.unsure);
  const [picked, setPicked] = useState<Record<string, string>>({});
  const all = words.every((w) => picked[w]);
  const line = (l: string, i: number) => (
    <p key={i} className="m-0 text-[16px] leading-[1.7] text-[#1d3a39]">
      {l.split(/(\[[^\]]+\])/).map((part, j) => {
        const m = part.match(/^\[(.+)\]$/);
        if (!m) return <span key={j}>{part}</span>;
        const w = m[1]!, ok = !!picked[w];
        return <mark key={j} className={cx("rounded-[4px] px-1 font-extrabold text-inherit", ok ? "bg-[#d8f2e4]" : "bg-[#fdecc4] underline decoration-dotted underline-offset-4")}>{picked[w] ?? w}</mark>;
      })}
    </p>
  );
  return (
    <div className={compact ? "flex flex-col gap-3" : "grid min-h-0 flex-1 grid-cols-[1fr_360px] gap-5"}>
      <div className="flex flex-col gap-3">
        {head}
        <p className={E.instr}>We turned your photo into text so the AI can comment on it. Handwriting is hard to read, so please check the {words.length} words we weren&apos;t sure about. We don&apos;t want to count our mistake as yours.</p>
        <div className={cx(SOFT, "flex flex-col gap-2")}>
          <span className={E.eye}>What we read (first lines)</span>
          {PHOTO_SAMPLE.lines.map(line)}
        </div>
      </div>
      <div className="flex flex-col gap-3">
        <div className={cx(SOFT, "flex items-center gap-3")}>
          <svg viewBox="0 0 60 76" className="h-[76px] w-[60px] flex-none rounded-[6px] border border-[#e8dcc3] bg-[#fffdf8]" aria-hidden>
            {Array.from({ length: 9 }, (_, i) => <line key={i} x1="6" x2="54" y1={12 + i * 7} y2={12 + i * 7} stroke="#c9d8e3" strokeWidth="1" />)}
            {Array.from({ length: 8 }, (_, i) => <path key={i} d={`M8 ${10 + i * 7} q 10 -3 20 0 t 20 0`} stroke="#3c5a8a" strokeWidth="1.2" fill="none" />)}
          </svg>
          <span className="flex flex-col"><b className="text-[14px]">{PHOTO_SAMPLE.name}</b><span className={E.small}>Sample photo for the demo</span></span>
        </div>
        <fieldset className={cx(SOFT, "m-0 flex flex-col gap-2.5")}>
          <legend className={`${TITLE_FONT} px-1 text-[17px]`}>Which word did you write?</legend>
          {words.map((w) => (
            <div key={w} className="flex flex-col gap-1" role="radiogroup" aria-label={`We read "${w}"`}>
              <span className="text-[13px] text-[#4e6667]">We read “{w}”</span>
              <div className="flex flex-wrap gap-1.5">
                {PHOTO_SAMPLE.unsure[w]!.map((opt) => (
                  <button key={opt} type="button" role="radio" aria-checked={picked[w] === opt} onClick={() => setPicked((p) => ({ ...p, [w]: opt }))}
                    className={cx("min-h-10 cursor-pointer rounded-[10px] border-2 px-3 text-[15px] font-extrabold", picked[w] === opt ? "border-[#0f3d40] bg-[#0f3d40] text-[#fffaf0]" : "border-[#e8dcc3] bg-white text-[#0f3d40] hover:border-[#0f3d40]")}>{opt}</button>
                ))}
              </div>
            </div>
          ))}
        </fieldset>
        <button type="button" className={kb("", true, "self-start")} disabled={!all} onClick={onConfirm}>{all ? "Looks right. Hand it in" : `Check ${words.filter((w) => !picked[w]).length} more`}</button>
        <span className={E.small}>Your photo stays with your essay, so you can compare it later.</span>
      </div>
    </div>
  );
}

/* ---------- waiting: where the essay is now ---------- */

function WaitingView({ focus, stage, compact, onClose, onDemo }: { focus: boolean; stage: Stage; compact: boolean; onClose: () => void; onDemo: () => void }) {
  const steps: { label: string; sub: string; state: "done" | "now" | "next" }[] = [
    { label: "Handed in", sub: "Saved exactly as you sent it", state: "done" },
    { label: "Quick checks", sub: "Length, on the prompt, readable", state: "done" },
    { label: "AI is writing your feedback", sub: "Usually about a minute. You can leave this page.", state: "now" },
    { label: "Checking the feedback", sub: "Every quote must match your essay. If a check fails, you don't see it.", state: "next" },
  ];
  return (
    <div className={cx("mx-auto flex w-full max-w-[560px] flex-col items-center gap-3 text-center", compact ? "pt-4" : "pt-8")}>
      {!focus && <HornbillPortrait stage={stage} size={100} mood="happy" />}
      <h1 className="m-0 li-display text-[30px] leading-tight">Where your essay is</h1>
      <ol className="m-0 flex w-full list-none flex-col gap-2 p-0 text-left">
        {steps.map((s) => (
          <li key={s.label} className={cx(SOFT, "flex items-center gap-3 py-2.5", s.state === "next" && "opacity-80")}>
            <span aria-hidden className={cx("flex h-8 w-8 flex-none items-center justify-center rounded-full border-2 border-ns-dark text-[14px] font-black", s.state === "done" ? "bg-[#1f9d6b] text-white" : s.state === "now" ? "bg-[#fdecc4] text-[#7a5208]" : "bg-[#eee7d7] text-[#5f5a4d]")}>
              {s.state === "done" ? <CheckIcon /> : s.state === "now" ? "…" : "4"}
            </span>
            <span className="flex flex-col"><b className="text-[15px]">{s.label}</b><span className="text-[13px] text-[#4e6667]">{s.sub}</span></span>
            <span className="sr-only">{s.state === "done" ? "done" : s.state === "now" ? "in progress" : "next"}</span>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap justify-center gap-2 pt-1">
        <button type="button" className={kb("s", true)} onClick={onDemo}>Show a sample review (demo)</button>
        <button type="button" className={kb("g", true)} onClick={onClose}>Back</button>
      </div>
    </div>
  );
}

/* ---------- failed: the feedback didn't pass its checks, so nothing is shown ---------- */

function FailedView({ focus, stage, onClose, onErrors, onRetry }: { focus: boolean; stage: Stage; onClose: () => void; onErrors: () => void; onRetry: () => void }) {
  return (
    <div className="mx-auto flex w-full max-w-[560px] flex-col items-center gap-3 pt-8 text-center">
      {!focus && <HornbillPortrait stage={stage} size={100} />}
      <h1 className="m-0 li-display text-[30px] leading-tight">We couldn&apos;t give good feedback this time</h1>
      <p className="m-0 max-w-[46ch] text-[16px] leading-[1.5] text-[#2c4a48]">The AI tried twice, and its comments didn&apos;t pass our checks, so we&apos;re not showing them. It isn&apos;t about how well you wrote. Your essay is saved, and this doesn&apos;t use one of your essays for the month.</p>
      <div className={cx(SOFT, "w-full text-left")}>
        <b className={`${TITLE_FONT} text-[17px]`}>Check it yourself for now</b>
        <ul className="m-0 mt-1 flex list-disc flex-col gap-1 pl-5 text-[14px] leading-snug text-[#2c4a48]">
          <li>Does every paragraph answer the prompt?</li><li>Does each paragraph have one main idea?</li><li>Read it aloud. Where do you stumble?</li>
        </ul>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" className={kb("", true)} onClick={onRetry}>Try again</button>
        <button type="button" className={kb("g", true)} onClick={onClose}>Back to my essays</button>
        <button type="button" className={kb("g", true)} onClick={onErrors}>My error log</button>
      </div>
    </div>
  );
}

/* ---------- hold: the safety check stopped the essay ---------- */

function HoldView({ focus, stage, onClose }: { focus: boolean; stage: Stage; onClose: () => void }) {
  return (
    <div className="mx-auto flex w-full max-w-[560px] flex-col items-center gap-3 pt-8 text-center">
      {!focus && <HornbillPortrait stage={stage} size={100} mood="happy" />}
      <h1 className="m-0 li-display text-[30px] leading-tight">Your essay is saved</h1>
      <p className="m-0 max-w-[46ch] text-[16px] leading-[1.5] text-[#2c4a48]">Thank you for writing it. We didn&apos;t send this one for AI feedback, because parts of it sound like something hard might be going on. You haven&apos;t done anything wrong, and it doesn&apos;t use one of your essays for the month.</p>
      <div className={cx(SOFT, "text-left")}>
        <b className={`${TITLE_FONT} text-[17px]`}>If something is worrying you</b>
        <p className="m-0 mt-1 text-[14px] leading-snug text-[#2c4a48]">Please talk to a parent, a teacher or another adult you trust, today if you can. If you&apos;re in danger right now, call 112 in Indonesia or 999 in Singapore.</p>
      </div>
      <button type="button" className={kb("g", true)} onClick={onClose}>Back</button>
    </div>
  );
}
