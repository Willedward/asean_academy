"use client";

/* Interview practice (student, English): question cards by theme, follow-ups from the child's best 5, think, answer out
 * loud with a recording that stays on this device, listen back with a self-check, and what a mock with a mentor gives.
 * No AI interviewer. MOE doesn't publish the interview's format, so the copy says "could", never "will". */
import { useEffect, useState } from "react";

import { useCompact } from "../../components/compact";
import { dayOf, today } from "../../lib/dates";
import { useApplication } from "../application/application-store";
import { BODY, FLOW_CARD, StudentShell } from "../live-hour/student-shell";
import { FOCUS, PHEAD, eye, h2, kb, pbadge, small } from "../pages/me/ui";
import { tutorById } from "../tutoring/tutoring-data";
import { THEMES } from "./interview-bank";
import { ANSWER_SECS, CHECKS, LEVEL, SAMPLE_SHEET, THINK_SECS, cardById, cardsFor, clock, dailyCard, nextFix, type Card, type MicProblem, type SetId } from "./interview-rules";
import { interviewStore, useInterview, type Take } from "./interview-store";
import { useRecorder } from "./use-recorder";

const MIC: Record<MicProblem, string> = {
  blocked: "The microphone is blocked for this page. You can allow it in your browser's settings, or answer out loud without recording.",
  none: "We can't find a microphone. Answer out loud without recording, and ask someone at home to listen.",
  unsupported: "This browser can't record here. Answer out loud without recording, and ask someone at home to listen.",
};
const TITLE = "li-title font-ns font-bold text-ns-ink text-balance";
const GRID = (cc: boolean) => `grid items-start ${cc ? "gap-4" : "grid-cols-[1.45fr_1fr] gap-5"}`;

/* ---------------- one question ---------------- */

type Phase = "ready" | "think" | "answer" | "after";

function Practice({ card, take, onNext, last }: { card: Card; take?: Take; onNext: () => void; last: boolean }) {
  const cc = useCompact();
  const [phase, setPhase] = useState<Phase>(take ? "after" : "ready");
  const [left, setLeft] = useState(THINK_SECS);
  const rec = useRecorder((secs, url) => { interviewStore.save({ cardId: card.id, q: card.q, secs, url, checks: [] }); setPhase("after"); });
  useEffect(() => {
    if (phase !== "think") return;
    const end = Date.now() + THINK_SECS * 1000;
    const t = setInterval(() => { const s = Math.ceil((end - Date.now()) / 1000); setLeft(Math.max(0, s)); if (s <= 0) clearInterval(t); }, 200);
    return () => clearInterval(t);
  }, [phase]);
  const think = () => { setLeft(THINK_SECS); setPhase("think"); };
  const answer = (mic: boolean) => { setPhase("answer"); void rec.start(mic); };
  const fix = take ? nextFix(take.checks) : null;
  const recording = phase === "answer" && rec.state === "on";
  return (
    <div className={GRID(cc)}>
      <section className={`${FLOW_CARD} gap-5! ${cc ? "" : "min-h-[380px] px-8! py-7!"}`} aria-label="The question">
        <div className="flex flex-col gap-3">
          <span className={eye()}>{card.label}</span>
          {card.about && <span className="self-start rounded-[10px] bg-[#f3f1ea] px-3 py-2 text-[15px] font-medium leading-[1.4] text-ns-ink">On your list: <b className="font-bold">{card.about}</b></span>}
          <h2 className={`${TITLE} leading-[1.2] ${cc ? "text-[26px]" : "text-[34px]"}`}>{card.q}</h2>
        </div>
        {(phase === "ready" || phase === "think") && <p className="m-0 max-w-[56ch] rounded-[12px] bg-[#e6f0ef] px-4 py-3 text-[16px] font-medium leading-[1.5] text-ns-ink"><b className="font-bold">Hint: </b>{card.tip}</p>}

        {phase === "ready" && (
          <div className="mt-auto flex flex-wrap gap-3">
            <button type="button" className={kb("p")} onClick={think}>Think for {THINK_SECS} seconds</button>
            <button type="button" className={kb("g")} onClick={() => answer(true)}>Record now</button>
          </div>
        )}
        {phase === "think" && (
          <div className="mt-auto flex flex-col gap-4">
            <div className="flex items-baseline gap-3"><b className={`${TITLE} text-[52px] leading-none tabular-nums`}>{left}</b><span className={BODY} role="status">{left ? "seconds to think" : "Ready? Press record when you are."}</span></div>
            <div className="h-2 overflow-hidden rounded-full bg-[#ece9e0]" aria-hidden="true"><i className="block h-full rounded-full bg-[#17796f] transition-[width] duration-200 motion-reduce:transition-none" style={{ width: `${(left / THINK_SECS) * 100}%` }} /></div>
            <button type="button" className={kb("p", "md", "self-start")} onClick={() => answer(true)}>Record my answer</button>
          </div>
        )}
        {phase === "answer" && rec.problem && (
          <div className="mt-auto flex flex-col gap-3">
            <p role="alert" className="m-0 rounded-[12px] bg-[#fbe4dc] px-4 py-3 text-[16px] font-medium leading-[1.5] text-[#6d2813]">{MIC[rec.problem]}</p>
            <div className="flex flex-wrap gap-3">
              <button type="button" className={kb("p")} onClick={() => answer(false)}>Answer without recording</button>
              <button type="button" className={kb("g")} onClick={() => answer(true)}>Try the microphone again</button>
            </div>
          </div>
        )}
        {phase === "answer" && !rec.problem && (
          <div className="mt-auto flex flex-col gap-4">
            {rec.state === "asking" ? <p role="status" className={BODY}>Your browser is asking to use the microphone. Choose Allow.</p> : (
              <>
                <div className="flex items-baseline gap-3">
                  <b className={`${TITLE} text-[52px] leading-none tabular-nums`}>{clock(rec.secs)}</b>
                  <span className={BODY}>{rec.secs > ANSWER_SECS - 15 ? "Time for your last sentence" : `Speak for up to ${clock(ANSWER_SECS)}`}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-[#ece9e0]" aria-hidden="true"><i className="block h-full rounded-full bg-[#c2452d]" style={{ width: `${(rec.secs / ANSWER_SECS) * 100}%` }} /></div>
              </>
            )}
            <div className="flex flex-wrap gap-3">
              {recording ? <button type="button" className={kb("p")} onClick={rec.stop}>Stop, I'm done</button>
                : <button type="button" className={kb("p")} onClick={() => answer(false)}>Answer without recording</button>}
              <button type="button" className={kb("g")} onClick={() => { rec.cancel(); setPhase("ready"); }}>Start over</button>
            </div>
          </div>
        )}
        {phase === "after" && take && (
          <div className="mt-auto flex flex-col gap-4">
            {take.url
              ? <div className="flex flex-col gap-2"><b className="text-[16px] font-bold text-ns-ink">Listen to your answer ({clock(take.secs)})</b><audio controls src={take.url} className="h-12 w-full max-w-[460px]" /></div>
              : <p className={BODY}>You spoke for {clock(take.secs)}. This one wasn't recorded.</p>}
            <div className="flex flex-wrap gap-3">
              <button type="button" className={kb("p")} onClick={onNext}>{last ? "Back to all questions" : "Next question"}</button>
              <button type="button" className={kb("g")} onClick={() => setPhase("ready")}>Try it again</button>
            </div>
          </div>
        )}
      </section>

      <div className="flex min-w-0 flex-col gap-4">
        {phase === "after" && take ? (
          <section className={FLOW_CARD} aria-label="Check your answer">
            <div className={PHEAD}><h2 className={h2()}>Check your answer</h2><span className={pbadge(take.checks.length === CHECKS.length ? "ok" : "soft")}>{take.checks.length} of {CHECKS.length}</span></div>
            <p className={BODY}>{take.url ? "Listen once, then tick what's true." : "Tick what's true. If someone listened, ask them."}</p>
            <ul className="m-0 flex list-none flex-col p-0">
              {CHECKS.map((c) => (
                <li key={c.id} className="border-t border-[#e4e1d8] first:border-t-0">
                  <label className="flex min-h-11 cursor-pointer items-center gap-3 py-[9px] text-[16px] font-medium leading-[1.35] text-ns-ink">
                    <input type="checkbox" checked={take.checks.includes(c.id)} onChange={() => interviewStore.check(card.id, c.id)} className={`size-6 flex-none cursor-pointer accent-[#1b7f88] ${FOCUS}`} />{c.text}
                  </label>
                </li>
              ))}
            </ul>
            <p role="status" className="m-0 rounded-[12px] bg-[#e6f0ef] px-4 py-3 text-[15px] font-medium leading-[1.5] text-ns-ink">{fix ? <><b className="font-bold">Next time: </b>{fix}</> : "All five. Try it once more tomorrow without the hint."}</p>
            {take.url && <button type="button" className={kb("dz", "sm", `self-start ${cc ? "min-h-11!" : ""}`)} onClick={() => { interviewStore.remove(card.id); setPhase("ready"); }}>Delete this recording</button>}
          </section>
        ) : (
          <section className={FLOW_CARD} aria-label="How to practise">
            <h2 className={h2()}>How to practise</h2>
            <ol className="m-0 flex list-decimal flex-col gap-2 pl-5 text-[16px] font-medium leading-[1.45] text-ns-ink">
              <li>Think of two or three points. Don't write a script.</li>
              <li>Say your answer out loud in English.</li>
              <li>Listen back and tick the list.</li>
            </ol>
            <p className={small("text-[14px]", "leading-[1.45] font-medium")}>Your recording stays on this device. Nobody else can hear it, and it's gone when you close the app.</p>
          </section>
        )}
      </div>
    </div>
  );
}

/* ---------------- the mock with a mentor ---------------- */

function Mock({ onPractise }: { onPractise: (id: string) => void }) {
  const cc = useCompact(), s = SAMPLE_SHEET;
  return (
    <div className={GRID(cc)}>
      <section className={`${FLOW_CARD} gap-4! ${cc ? "" : "px-7! py-6!"}`} aria-label="Sample score sheet">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className={h2("text-[24px]")}>The score sheet you get</h2><span className={pbadge("soft")}>Sample, not yours</span></div>
        <p className={small("text-[15px]", "font-medium")}>{tutorById(s.mentorId).name} asked the questions, {tutorById(s.noteTakerId).name} took notes · {s.mins} minutes</p>
        <ul className="m-0 flex list-none flex-col p-0">
          {s.rows.map((r) => (
            <li key={r.what} className={`grid gap-x-5 gap-y-1 border-t border-[#e4e1d8] py-3 ${cc ? "" : "grid-cols-[190px_1fr]"}`}>
              <div className={`flex gap-1 ${cc ? "items-center justify-between" : "flex-col"}`}>
                <b className="text-[16px] font-bold leading-[1.3] text-ns-ink">{r.what}</b>
                <span className="flex items-center gap-2 whitespace-nowrap text-[14px] font-bold text-[#17796f]">
                  <span className="flex gap-[3px]" aria-hidden="true">{[1, 2, 3, 4].map((n) => <i key={n} className={`block h-2 w-4 rounded-full ${n <= r.level ? "bg-[#17796f]" : "bg-[#dedad0]"}`} />)}</span>{LEVEL[r.level]}
                </span>
              </div>
              <p className="m-0 text-[15px] font-medium leading-[1.5] text-ns-ink">{r.note}</p>
            </li>
          ))}
        </ul>
        <p className="m-0 rounded-[12px] bg-[#e6f0ef] px-4 py-3 text-[16px] font-medium leading-[1.5] text-ns-ink"><b className="font-bold">Keep this: </b>{s.keep}</p>
        <div className="flex flex-col gap-1">
          <h3 className="m-0 text-[18px] font-bold text-ns-ink">Three things to work on</h3>
          <ol className="m-0 flex list-none flex-col p-0">
            {s.fix.map((f, i) => (
              <li key={f.text} className="flex items-center gap-3 border-t border-[#e4e1d8] py-3 first:border-t-0">
                <b className="w-5 flex-none text-[18px] font-bold text-[#17796f]">{i + 1}</b>
                <span className="min-w-0 flex-1 text-[16px] font-medium leading-[1.45] text-ns-ink">{f.text}</span>
                <button type="button" className={kb("g", "sm", cc ? "min-h-11!" : "")} aria-label={`Practise: ${f.text}`} onClick={() => onPractise(f.practise)}>Practise</button>
              </li>
            ))}
          </ol>
        </div>
      </section>
      <div className="flex min-w-0 flex-col gap-4">
        <section className={FLOW_CARD}>
          <h2 className={h2()}>How a mock works</h2>
          <ol className="m-0 flex list-decimal flex-col gap-2 pl-5 text-[16px] font-medium leading-[1.45] text-ns-ink">
            <li>Two mentors join a video call with you. One asks, one takes notes.</li>
            <li>It starts with "Tell us about yourself".</li>
            <li>They ask about your best 5 and something you wrote.</li>
            <li>There's one surprise question.</li>
            <li>You get this sheet, and your parent does too.</li>
          </ol>
        </section>
        <section className={FLOW_CARD}>
          <h2 className={h2()}>Want to do one?</h2>
          <p className={BODY}>Ask your parent. They book it from their own page. It helps to practise five questions here first.</p>
        </section>
      </div>
    </div>
  );
}

/* ---------------- the page ---------------- */

type View = { kind: "home" } | { kind: "mock" } | { kind: "card"; set: SetId | "one"; id: string };

/** `start`: "mock", "mine", a theme id, a question id ("q12"), or nothing for the home page. */
export function InterviewPage({ start, onBack, onList }: { start?: string; onBack: () => void; onList: () => void }) {
  const cc = useCompact();
  const best = useApplication().best, { takes } = useInterview();
  const open = (set: SetId): View => { const c = cardsFor(set, best), first = c.find((x) => !takes.some((t) => t.cardId === x.id)) ?? c[0]; return first ? { kind: "card", set, id: first.id } : { kind: "home" }; };
  const [view, setView] = useState<View>(() => start === "mock" ? { kind: "mock" } : start === "mine" || THEMES.some((t) => t.id === start) ? open(start as SetId) : start && cardById(start, best) ? { kind: "card", set: "one", id: start } : { kind: "home" });
  const home = () => setView({ kind: "home" });

  if (view.kind === "mock") return <StudentShell pageKey="mock" title="Mock interview with a mentor" backLabel="All questions" onBack={home}><Mock onPractise={(id) => setView({ kind: "card", set: "one", id })} /></StudentShell>;

  const card = view.kind === "card" ? cardById(view.id, best) : undefined;
  if (view.kind === "card" && card) {
    const list = view.set === "one" ? [card] : cardsFor(view.set, best), at = list.findIndex((c) => c.id === card.id), next = list[at + 1], prev = list[at - 1];
    const name = view.set === "mine" ? "From your best 5" : THEMES.find((t) => t.id === view.set)?.name ?? "Practise one question";
    const go = (c?: Card) => c ? setView({ ...view, id: c.id }) : home();
    return (
      <StudentShell pageKey={card.id} title={name} backLabel="All questions" onBack={home}>
        <div className="flex flex-col gap-4">
          {list.length > 1 && (
            <div className="flex items-center gap-3">
              <button type="button" className={kb("g", "sm", cc ? "min-h-11!" : "")} disabled={!prev} onClick={() => go(prev)}>Previous</button>
              <span className="text-[15px] font-bold tabular-nums text-ns-ink">Question {at + 1} of {list.length}</span>
              <button type="button" className={kb("g", "sm", cc ? "min-h-11!" : "")} disabled={!next} onClick={() => go(next)}>{takes.some((t) => t.cardId === card.id) ? "Next" : "Skip"}</button>
            </div>
          )}
          <Practice key={card.id} card={card} take={takes.find((t) => t.cardId === card.id)} last={!next} onNext={() => go(next)} />
        </div>
      </StudentShell>
    );
  }

  const daily = dailyCard(dayOf(today())), mine = cardsFor("mine", best), did = (c: Card) => takes.some((t) => t.cardId === c.id);
  return (
    <StudentShell pageKey="home" title="Interview practice" intro="Practise out loud, one question at a time. A few minutes a day is enough." backLabel="Back to Mentors" onBack={onBack}>
      <div className={GRID(cc)}>
        <div className="flex min-w-0 flex-col gap-5">
          <section className={`${FLOW_CARD} border-[#bcd9d5]! bg-[#e6f0ef]! ${cc ? "" : "px-7! py-6!"}`} aria-label="Today's question">
            <span className={eye("text-[13px] text-[#17605a]")}>Today's question</span>
            <h2 className={`${TITLE} leading-[1.2] ${cc ? "text-[24px]" : "text-[28px]"}`}>{daily.q}</h2>
            <button type="button" className={kb("p", "md", "mt-1 self-start")} onClick={() => setView({ kind: "card", set: "one", id: daily.id })}>{did(daily) ? "Open again" : "Practise this"}</button>
          </section>
          <section className="flex flex-col gap-3" aria-label="Pick a theme">
            <h2 className={h2("text-[22px]")}>Pick a theme</h2>
            <div className={`grid gap-3 ${cc ? "" : "grid-cols-3"}`}>
              {THEMES.map((t) => {
                const cs = cardsFor(t.id, best), n = cs.filter(did).length;
                return (
                  <button key={t.id} type="button" onClick={() => setView(open(t.id))}
                    className={`flex min-h-11 cursor-pointer flex-col gap-1 rounded-[16px] border border-[#e4e1d8] bg-white px-4 py-3 text-left transition-colors duration-150 hover:border-[#1b7f88] motion-reduce:transition-none ${FOCUS}`}>
                    <b className="text-[17px] font-bold leading-[1.25] text-ns-ink">{t.name}</b>
                    <span className={small("text-[14px]", "leading-[1.4] font-medium")}>{t.line}</span>
                    <span className="mt-auto pt-1 text-[14px] font-bold text-[#17796f]">{n ? `${n} of ${cs.length} practised` : cs.length === 1 ? "1 question" : `${cs.length} questions`}</span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <section className={FLOW_CARD} aria-label="From your best 5">
            <div className={PHEAD}><h2 className={h2()}>From your best 5</h2>{mine.length > 0 && <span className={pbadge("soft")}>{mine.length} questions</span>}</div>
            {mine.length ? (
              <>
                <p className={BODY}>They could ask about anything on your form. Practise the things you wrote.</p>
                <ul className="m-0 flex list-disc flex-col gap-1 pl-5 text-[15px] font-medium leading-[1.4] text-ns-ink">{best.map((b) => <li key={b.id}>{b.title}</li>)}</ul>
                <button type="button" className={kb("s", "md", "self-start")} onClick={() => setView(open("mine"))}>Practise these</button>
              </>
            ) : (
              <>
                <p className={BODY}>Your list is empty. Add an award, a club or something you did, and we'll make questions from it.</p>
                <button type="button" className={kb("s", "md", "self-start")} onClick={onList}>Open my list</button>
              </>
            )}
          </section>
          <section className={FLOW_CARD} aria-label="Mock interview">
            <h2 className={h2()}>Mock interview with a mentor</h2>
            <p className={BODY}>Two mentors ask you questions, then write down what went well and what to work on.</p>
            <button type="button" className={kb("g", "md", "self-start")} onClick={() => setView({ kind: "mock" })}>See how it works</button>
          </section>
          {takes.length > 0 && (
            <section className={FLOW_CARD} aria-label="Your answers">
              <h2 className={h2()}>Your answers</h2>
              <ul className="m-0 flex list-none flex-col p-0">
                {takes.slice(0, 4).map((t) => (
                  <li key={t.cardId} className="flex items-center gap-3 border-t border-[#e4e1d8] py-2 first:border-t-0">
                    <span className="min-w-0 flex-1 text-[15px] font-medium leading-[1.4] text-ns-ink">{t.q}</span>
                    <button type="button" className={kb("g", "sm", cc ? "min-h-11!" : "")} aria-label={`Open: ${t.q}`} onClick={() => setView({ kind: "card", set: "one", id: t.cardId })}>Open</button>
                  </li>
                ))}
              </ul>
              <p className={small("text-[14px]", "font-medium")}>Kept on this device until you close the app.</p>
            </section>
          )}
          <section className="flex flex-col gap-2 rounded-[16px] bg-[#f3f1ea] px-5 py-4" aria-label="What we know about the interview">
            <h2 className={h2("text-[18px]")}>What we know</h2>
            <p className="m-0 text-[15px] font-medium leading-[1.5] text-ns-ink">MOE doesn't say what it asks. These questions come from what past applicants remember, so yours could be different. Many describe a friendly talk with two to four adults.</p>
          </section>
        </div>
      </div>
    </StudentShell>
  );
}
