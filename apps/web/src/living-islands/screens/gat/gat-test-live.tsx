"use client";
/* ------------------------------------------------------------------------------------------------
 * GAT on the server's questions (port slice 10, 3 Dec 2026): the list of tests, the timed test and its result.
 * Test learners only until GAT has an approved blueprint and reviewed questions (checklist step 3).
 * Text questions with text choices, no feedback until the end, no hints. The preview's GAT (gat-screen.tsx) makes
 * picture puzzles and their answers in the browser, so nothing here may import it (gat-live.test.ts).
 * ---------------------------------------------------------------------------------------------- */
import { useState, type ReactNode } from "react";

import { cx, kb, useCompact, usePaper } from "../learn-ui";
import type { GatHomeView, GatResultView, GatSessionState } from "./gat-live-view";

const CARD = "flex flex-col gap-2 rounded-[1.25rem] border border-[#e4e1d8] bg-white px-5 py-4";
const SMALL = "m-0 text-[15px] font-semibold text-[#4e6667]";
const H1 = "m-0 li-display text-[30px] leading-tight";
const H2 = "m-0 text-[19px] font-extrabold";

/** "9:05", for the clock. */
export const clockText = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

function Screen({ title, onBack, backLabel, right, children }: { title: string; onBack: () => void; backLabel: string; right?: ReactNode; children: ReactNode }) {
  const p = usePaper(), compact = useCompact();
  return (
    <div className={p.root} data-li-learn={compact || undefined}>
      <div className={p.q3}>
        <div className={p.top}>
          <button type="button" className={p.xbtn} aria-label={backLabel} onClick={onBack}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
          <h1 className={cx(p.topEye, "flex-1")}>{title}</h1>
          {right}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto box-border flex w-full max-w-[820px] flex-col gap-4 px-4 pb-10 pt-5">{children}</div>
        </div>
      </div>
    </div>
  );
}

/** Said on every GAT screen: these are made-up questions, not a GAT score. */
const Synthetic = () => <p className="m-0 rounded-[12px] bg-[#fdf0d5] px-4 py-2 text-[14px] font-bold text-[#6b4a10]">Made-up test questions. This checks the software. It is not a real GAT score.</p>;

/* ---------- the list of tests ---------- */

export function GatHomeLive({ home, busy, error, onStart, onOpen, onBack }: {
  home: GatHomeView;
  /** The form being started, if any. */
  busy: string | null;
  error: string | null;
  onStart: (formKey: string) => void;
  onOpen: (sessionId: string) => void;
  onBack: () => void;
}) {
  return (
    <Screen title="GAT tests" onBack={onBack} backLabel="Back to the map">
      <Synthetic />
      <p className={SMALL}>The clock starts when you press Start and keeps running if you leave. Every answer is saved as you go.</p>
      {error && <p role="alert" className="m-0 font-bold text-[#9a3a24]">{error}</p>}
      {home.forms.map((f) => (
        <section key={f.key} className={CARD} aria-label={f.title}>
          <h2 className={H2}>{f.title}</h2>
          <p className={SMALL}>{f.questions} questions · {f.minutes} minutes</p>
          <div><button type="button" className={kb(f.action === "Start" ? "" : "g", true)} disabled={busy !== null} onClick={() => onStart(f.key)}>{busy === f.key ? "Opening" : f.action}</button></div>
        </section>
      ))}
      {home.sessions.length > 0 && (
        <section className={CARD} aria-label="Your tests">
          <h2 className={H2}>Your tests</h2>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {home.sessions.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-3">
                <span className="flex-1">{s.label}, {s.startedOn}{s.score ? `: ${s.score}` : ""}</span>
                <button type="button" className={kb("g", true)} onClick={() => onOpen(s.id)}>{s.score ? "See result" : "Continue"}</button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Screen>
  );
}

/* ---------- the timed test ---------- */

export function GatTestLive({ s, onLeave }: { s: GatSessionState; onLeave: () => void }) {
  const [at, setAt] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const [stay, setStay] = useState(false);

  /* an answer or hand-in the server has not confirmed would be lost by leaving */
  const open = !!s.pending || s.submitting;
  const leave = () => { if (open) setStay(true); else onLeave(); };

  if (s.result) return <GatResultLive title={s.test?.title ?? "GAT test"} result={s.result} onLeave={onLeave} />;
  if (!s.test) return (
    <Screen title="GAT test" onBack={onLeave} backLabel="Back to GAT tests">
      {s.error
        ? <><p role="alert" className="m-0">{s.error}</p><div><button type="button" className={kb()} disabled={s.busy} onClick={s.reload}>Try again</button></div></>
        : <p role="status" className={SMALL}>Loading the test</p>}
    </Screen>
  );

  const { items } = s.test, q = items[Math.min(at, items.length - 1)]!;
  const saved = items.filter((i) => i.saved !== null).length, left = items.length - saved;
  const over = s.seconds <= 0, locked = s.busy || open || s.conflict || over;
  const picked = s.pending?.position === q.position ? s.pending.choice : q.saved;
  const clock = <span role="timer" aria-label="Time left" className={cx("rounded-full px-3 py-1 text-[16px] font-extrabold tabular-nums", s.seconds < 60 ? "bg-[#fbeee9] text-[#9a3a24]" : "bg-[#f3ead6]")}>{clockText(s.seconds)}</span>;

  return (
    <Screen title={s.test.title} onBack={leave} backLabel="Leave the test" right={clock}>
      <Synthetic />
      <p className={SMALL}>{s.test.instructions}</p>
      <nav aria-label="Questions" className="flex flex-wrap gap-2">
        {items.map((i, n) => (
          <button key={i.position} type="button" aria-current={n === at ? "step" : undefined} aria-label={`Question ${n + 1}, ${i.saved !== null ? "answered" : "not answered"}`} onClick={() => { setAt(n); setConfirming(false); }}
            className={cx("h-11 min-w-11 rounded-[12px] border-2 px-2 font-extrabold", i.saved !== null ? "bg-[#e5f2ee]" : "bg-white", n === at ? "border-[#0f3d40]" : "border-[#e4e1d8]")}>{n + 1}</button>
        ))}
      </nav>

      <div role="status" className="empty:hidden">
        {over ? "Time is up. Your saved answers will be marked." : s.busy && s.pending ? "Saving your answer" : ""}
      </div>
      {(s.error || stay) && (
        <div role="alert" className="flex flex-col gap-2 rounded-[12px] bg-[#fbeee9] px-4 py-3 text-[#9a3a24]">
          {s.error && <p className="m-0">{s.error}</p>}
          {stay && open && <p className="m-0">Finish saving before you leave, or this will be lost.</p>}
          {s.conflict && <p className="m-0">Your saved answers have changed. Load them to go on.</p>}
          {!s.busy && s.pending && !s.conflict && <p className="m-0">Question {items.findIndex((i) => i.position === s.pending!.position) + 1} is not saved yet. The clock is still running.</p>}
          <div className="flex flex-wrap gap-2">
            {s.pending && !s.conflict && <button type="button" className={kb("", true)} disabled={s.busy} onClick={s.retrySave}>Save again</button>}
            {(s.pending || s.conflict) && <button type="button" className={kb("g", true)} disabled={s.busy} onClick={() => { setStay(false); s.reload(); }}>Load saved answers</button>}
          </div>
        </div>
      )}

      {!over && (
        <fieldset key={q.position} disabled={locked} className="m-0 flex min-w-0 flex-col gap-3 rounded-[1.25rem] border border-[#e4e1d8] bg-white px-5 pb-5 pt-4">
          <legend className="sr-only">Question {at + 1} of {items.length}</legend>
          <p aria-hidden className={SMALL}>Question {at + 1} of {items.length} · {q.marks} {q.marks === 1 ? "mark" : "marks"}</p>
          <p className="m-0 whitespace-pre-line text-[22px] font-bold leading-[1.35]">{q.prompt}</p>
          {q.choices.map((c) => (
            <label key={c.key} className={cx("flex min-h-[52px] cursor-pointer items-center gap-3 rounded-[12px] border-2 px-4 py-2 text-[18px] has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[#f2a93b]", picked === c.key ? "border-[#0f3d40] bg-[#e6f0ef]" : "border-[#e4e1d8]", locked && "cursor-default")}>
              <input type="radio" className="h-5 w-5 flex-none accent-[#0f3d40]" name={`gat-${q.position}`} value={c.key} checked={picked === c.key} onChange={() => s.choose(q.position, c.key)} />
              <span><b>{c.key}</b> {c.text}</span>
            </label>
          ))}
        </fieldset>
      )}

      <p className={SMALL}>{saved} of {items.length} answers saved</p>
      <div className="flex flex-wrap items-center gap-3">
        {!over && <button type="button" className={kb("g", true)} disabled={at === 0} onClick={() => setAt(at - 1)}>Back</button>}
        {!over && <button type="button" className={kb("g", true)} disabled={at >= items.length - 1} onClick={() => setAt(at + 1)}>Next</button>}
        {over
          ? <button type="button" className={kb()} disabled={s.busy || !!s.pending || s.conflict} onClick={s.submit}>{s.submitting && !s.busy ? "Try again" : "See my result"}</button>
          : s.submitting
            ? <button type="button" className={kb()} disabled={s.busy} onClick={s.submit}>{s.busy ? "Handing in" : "Hand in again"}</button>
            : !confirming && <button type="button" className={kb("", true)} disabled={locked} onClick={() => setConfirming(true)}>Finish the test</button>}
      </div>
      {confirming && !over && !s.submitting && (
        <div className={CARD} role="group" aria-label="Finish the test">
          <p className="m-0">{left ? `${left} ${left === 1 ? "question has" : "questions have"} no answer and will score 0. ` : ""}You can&apos;t change anything after you hand in.</p>
          <div className="flex flex-wrap gap-3">
            <button type="button" className={kb("", true)} disabled={locked} onClick={s.submit}>Hand in</button>
            <button type="button" className={kb("g", true)} onClick={() => setConfirming(false)}>Keep working</button>
          </div>
        </div>
      )}
    </Screen>
  );
}

/* ---------- the server's result ---------- */

function GatResultLive({ title, result: r, onLeave }: { title: string; result: GatResultView; onLeave: () => void }) {
  return (
    <Screen title={title} onBack={onLeave} backLabel="Back to GAT tests">
      <Synthetic />
      <section className={CARD} aria-label="Your result">
        <h2 className={H1}>{r.score} of {r.max} marks</h2>
        <p className={SMALL}>{Math.round(r.percentage)}% · {r.answered} answered, {r.unanswered} not answered</p>
        {r.timedOut && <p className={SMALL}>Time ran out, so only the answers saved before then were marked.</p>}
      </section>
      <section className={CARD} aria-label="By question type">
        <h2 className={H2}>By question type, weakest first</h2>
        <ul className="m-0 flex list-none flex-col gap-1 p-0">
          {r.families.map((f) => <li key={f.key} className="flex justify-between gap-3"><span>{f.label}</span><span className="tabular-nums">{f.score} of {f.max}</span></li>)}
        </ul>
      </section>
      <div><button type="button" className={kb()} onClick={onLeave}>Back to GAT tests</button></div>
    </Screen>
  );
}
