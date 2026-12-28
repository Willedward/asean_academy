"use client";
/* ------------------------------------------------------------------------------------------------
 * GAT on the server's questions (port slice 10, 3 Dec 2026): the GAT page, the timed test and its result.
 * The same screens for the real sets and for the synthetic test preview, which says so on every screen.
 * No hints, and no word on which answers were right, also at the end: a set can be taken again. The preview's GAT (gat-screen.tsx) makes
 * picture puzzles and their answers in the browser, so nothing here may import it (gat-live.test.ts).
 * ---------------------------------------------------------------------------------------------- */
import { useState } from "react";

import { cx, kb } from "../learn-ui";
import { CARD, GatQuestionBody, H1, H2, Screen, SMALL, Synthetic } from "./gat-live-parts";
import type { GatHomeView, GatResultView, GatSessionState } from "./gat-live-view";

/** "9:05", for the clock. */
export const clockText = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/* ---------- the GAT page ---------- */

export function GatHomeLive({ home, busy, error, onStart, onPractise, onOpen, onBack }: {
  home: GatHomeView;
  /** The test or question type being started, if any. */
  busy: string | null;
  error: string | null;
  onStart: (formKey: string) => void;
  onPractise?: (type: string) => void;
  onOpen: (sessionId: string) => void;
  onBack: () => void;
}) {
  return (
    <Screen title={home.synthetic ? "GAT tests" : "GAT"} onBack={onBack} backLabel="Back to the map">
      {home.synthetic && <Synthetic />}
      <p className={SMALL}>The clock starts when you press Start and keeps running if you leave. Every answer is saved as you go.</p>
      {error && <p role="alert" className="m-0 font-bold text-[#9a3a24]">{error}</p>}
      {home.forms.map((f) => (
        <section key={f.key} className={CARD} aria-label={f.title}>
          <h2 className={H2}>{f.title}</h2>
          {f.questions > 0 && <p className={SMALL}>{f.questions} questions · {f.minutes} minutes</p>}
          {f.note && <p className={SMALL}>{f.note}</p>}
          <div><button type="button" className={kb(f.action === "Start" ? "" : "g", true)} disabled={busy !== null} onClick={() => onStart(f.key)}>{busy === f.key ? "Opening" : f.action}</button></div>
        </section>
      ))}
      {home.practice.length > 0 && (
        <section className={CARD} aria-label="Practise one type">
          <h2 className={H2}>Practise one type</h2>
          <p className={SMALL}>No clock. You see the right answer and why after each question.</p>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {home.practice.map((t) => (
              <li key={t.key} className="flex flex-wrap items-center gap-3">
                <span className="min-w-0 flex-1">{t.label}</span>
                <button type="button" className={kb("g", true)} disabled={busy !== null} aria-label={`Practise ${t.label}`} onClick={() => onPractise?.(t.key)}>{busy === t.key ? "Opening" : "Practise"}</button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {home.sessions.length > 0 && (
        <section className={CARD} aria-label="Your tests">
          <h2 className={H2}>Your tests</h2>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {home.sessions.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-3">
                <span className="flex-1">{s.label}, {s.startedOn}{s.score ? `: ${s.score}` : ""}</span>
                <button type="button" className={kb("g", true)} onClick={() => onOpen(s.id)}>{s.score || s.timeUp ? "See result" : "Continue"}</button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Screen>
  );
}

/* ---------- the timed test ---------- */

export function GatTestLive({ s, synthetic, onLeave }: { s: GatSessionState; synthetic: boolean; onLeave: () => void }) {
  const [at, setAt] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const [stay, setStay] = useState(false);

  /* an answer or hand-in the server has not confirmed would be lost by leaving */
  const open = !!s.pending || s.submitting;
  const leave = () => { if (open) setStay(true); else onLeave(); };

  if (s.result) return <GatResultLive title={s.test?.title ?? "GAT test"} result={s.result} synthetic={synthetic} onLeave={onLeave} />;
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
      {synthetic && <Synthetic />}
      <p className={SMALL}>{s.test.instructions}</p>
      <nav aria-label="Questions" className="flex flex-wrap gap-2">
        {items.map((i, n) => (
          <button key={i.position} type="button" aria-current={n === at ? "step" : undefined} aria-label={`Question ${n + 1}, ${i.saved !== null ? "answered" : "not answered"}`} onClick={() => { setAt(n); setConfirming(false); }}
            className={cx("h-11 min-w-11 rounded-[12px] border-2 px-2 font-extrabold", i.saved !== null ? "bg-[#e5f2ee]" : "bg-white", n === at ? "border-[#0f3d40]" : "border-[#e4e1d8]")}>{n + 1}</button>
        ))}
      </nav>

      <p role="status" className="sr-only">Question {at + 1} of {items.length}</p>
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
        <fieldset key={q.position} className="m-0 flex min-w-0 flex-col gap-3 rounded-[1.25rem] border border-[#e4e1d8] bg-white px-4 pb-5 pt-4">
          <legend className="sr-only">Question {at + 1} of {items.length}</legend>
          <p aria-hidden className={SMALL}>Question {at + 1} of {items.length} · {q.marks} {q.marks === 1 ? "mark" : "marks"}</p>
          <GatQuestionBody q={q} picked={picked} locked={locked} onPick={(choice) => s.choose(q.position, choice)} />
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

function GatResultLive({ title, result: r, synthetic, onLeave }: { title: string; result: GatResultView; synthetic: boolean; onLeave: () => void }) {
  return (
    <Screen title={title} onBack={onLeave} backLabel="Back to GAT tests">
      {synthetic && <Synthetic />}
      <section className={CARD} aria-label="Your result">
        <h2 className={H1}>{r.score} of {r.max} marks</h2>
        <p className={SMALL}>{Math.round(r.percentage)}% · {r.answered} answered, {r.unanswered} not answered</p>
        {r.retake && <p className={SMALL}>This was a retake, so some questions may have been familiar.</p>}
        {r.timedOut && <p className={SMALL}>Time ran out, so only the answers saved before then were marked.</p>}
      </section>
      {/* a very short test has no type scores: they would show which answers were right */}
      {r.families.length > 0 && <section className={CARD} aria-label="By question type">
        <h2 className={H2}>By question type, weakest first</h2>
        <ul className="m-0 flex list-none flex-col gap-1 p-0">
          {r.families.map((f) => <li key={f.key} className="flex justify-between gap-3"><span>{f.label}</span><span className="tabular-nums">{f.score} of {f.max}</span></li>)}
        </ul>
      </section>}
      <div><button type="button" className={kb()} onClick={onLeave}>Back to GAT tests</button></div>
    </Screen>
  );
}
