"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import type { Stage } from "../../art/hornbill-art";
import { HornbillPortrait } from "../../components/hornbills";
import { GAT_DAILY_NAME, GAT_LESSONS, drillPass, lessonById } from "../../lib/gat-curriculum";
import { MODES } from "../../lib/gatgen";
import { useCountdown } from "../../lib/countdown";
import { QuestionScreen, type Act } from "./gat-question";
import { GatLessonView } from "./gat-lesson";
import { GatSpot } from "./gat-spot";
import { clock, drillName, finishMock, initialState, openLesson, openView, stamp, startSet, type GatState, type GatView } from "./gat-state";
import { BAR_BTN, CHIP_XP, TITLE_F, useGat } from "./gat-ui";
import { DailyDone, DrillDone, Guide, Home, MockIntro, Results } from "./gat-views";
import { GAME_BACK } from "../../components/game-ui";
import { playSfx } from "../../lib/sfx";
import { useFocusLook } from "../../lib/look";
import { QuizProgress, type SegLook } from "../../components/calm-app/calm-ui";

/* ------------------------------------------------------------------------------------------------
 * GAT practice ("Patterns", prototype v24 patmod.js, the #patL layer). Puzzles come from lib/gatgen.ts.
 * Views: GAT home (rules, Today's 5, mocks), Today's 5, rule lesson, drill of 12 (instant feedback, 3 hints),
 * mock intro, timed mock (100 questions in 60 minutes, 5 parts of 20 since 1 Dec 2026; the classic 48 in 20 is parked; exam-plain, no feedback until the end),
 * results (score, time per question, rules to work on, review every question), and Today's 5 done.
 * A full-screen layer inside the 1280 x 800 stage (mount it absolute inset-0, like practice-paper.tsx).
 * It moves between its own views; onClose leaves it (Back on the home, "Back to the map" after Today's 5).
 * Only the home carries the "still being reviewed" line (gat-review-note.tsx, G31; one calm line since 8 Nov 2026).
 * Keys in a question: A to F (or 1 to 8) pick, Enter checks or moves on, H for a hint, Escape closes the map.
 *
 * onProgress reports: { xp } for each checked practice answer and each finished mock; { practised: ruleId }
 * when a drill is passed (10 of 12; every drill ends on its result card); { dailyDone: true, dailyScore } when Today's 5 is finished.
 * onAction targets: "after-mock:gat" (phase 43), from a mock's results.
 * ---------------------------------------------------------------------------------------------- */

/** XP on the chip when the parent does not pass `xp` (the prototype's sample student). */
// NEW: sample until the API has it
const XP_SAMPLE = 340;

export interface GatScreenProps {
  view: GatView;
  /** Lesson or rule id for lesson/drill (e.g. "overlays"). */
  arg?: string;
  stage: Stage;
  /** Rule ids practised so far. */
  practised: string[];
  dailyDone: boolean;
  /** Today's 5 score when already done (shown on the home). Optional. */
  dailyScore?: number;
  /** Total XP for the chip in the top bar. When given, the parent adds what onProgress reports. */
  xp?: number;
  onClose: () => void;
  /** correct (phase 22): right answers in this event, for league points; right: a checked practice answer was right (group planks) */
  onProgress?: (e: { practised?: string; dailyDone?: boolean; dailyScore?: number; xp?: number; correct?: number; right?: boolean }) => void;
  onAction?: (target: string) => string | void;
}

/** Hands this mock to "After your mock". Loaded on tap, because it brings the maths and English banks with it. */
async function workOnMistakes(st: GatState, go: (target: string) => unknown) {
  const [{ gatRun }, { afterMockStore }] = await Promise.all([import("../after-mock/after-mock-rules"), import("../after-mock/after-mock-store")]);
  afterMockStore.finished(gatRun(`GAT: ${MODES[st.mock].label}`, st.qs, st.picked, false));
  go("after-mock:gat");
}

export function GatScreen(props: GatScreenProps) {
  const { view, arg, stage, practised, dailyDone, dailyScore, xp: xpTotal, onClose, onProgress } = props;
  /* phase 19: a column on phone and tablet (gat-ui useGat), the body scrolls under a compact top bar */
  const { LAYER, BODY, compact } = useGat();
  const [st, setSt] = useState<GatState>(() => openView(initialState(dailyDone, dailyScore, practised), view, arg));
  const t0 = useRef(Date.now());
  const since = () => { const now = Date.now(), s = (now - t0.current) / 1000; t0.current = now; return s; };

  /* a new entry view from the parent (Demo menu, map) */
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    t0.current = Date.now();
    setSt((s) => openView(s, view, arg));
  }, [view, arg]);
  useEffect(() => { setSt((s) => (s.daily.done || !dailyDone ? s : { ...s, daily: { done: true, got: dailyScore ?? s.daily.got } })); }, [dailyDone, dailyScore]);

  /* mock countdown */
  const running = st.view === "q" && st.mode === "mock";
  /* audit F-14: the time left comes from a deadline (lib/countdown), and time up is handled by the tick that reaches 0 */
  useCountdown({
    running, left: st.left,
    onTick: (left) => setSt((s) => ({ ...s, left })),
    onEnd: () => { const done = finishMock({ ...st, left: 0, times: stamp(st, since()) }); setSt(done); onProgress?.({ xp: done.res!.xp, correct: done.res!.got }); },
  });

  /** Show the next state; the hornbill nods only right after a right answer. `at` also restarts the question clock. */
  const go = (next: GatState, nod = false) => setSt({ ...next, nod });
  const at = (next: GatState) => { t0.current = Date.now(); go(next); };

  /* the prototype's data-pt actions */
  const act: Act = (a, k = -1, f) => {
    const s = st;
    if (a === "close") return onClose();
    if (a === "home") return go({ ...s, view: "home", mode: "" });
    if (a === "guide") return go({ ...s, view: "guide", mode: "" });
    if (a === "spot") return go({ ...s, view: "spot", mode: "", seed: s.seed + 61 });
    if (a === "daily") return at(startSet(s, "daily"));
    if (a === "lesson") return go(openLesson(s, f ?? s.fam));
    if (a === "drill") return at(startSet(s, "drill", f ?? s.fam));
    if (a === "mintro") return go({ ...s, view: "mintro", mode: "", mock: f === "classic" ? "classic" : f === "2024" ? "2024" : s.mock });
    if (a === "startmock") return at(startSet(s, "mock"));
    if (a === "showme") return go({ ...s, show: true });
    const q = s.qs[s.n];
    if (a === "pick") {
      if (!q || k < 0 || k >= q.options.length) return;
      if (s.mode === "review" || (s.checked[s.n] && s.mode !== "mock")) return go({ ...s, why: k });
      const picked = s.picked.slice(); picked[s.n] = k; return go({ ...s, picked });
    }
    if (a === "hint") { const hints = s.hints.slice(); if ((hints[s.n] ?? 0) < 3) { hints[s.n] = (hints[s.n] ?? 0) + 1; playSfx("hint"); } return go({ ...s, hints }); }
    if (a === "check") {
      const p = s.picked[s.n] ?? -1;
      if (!q || p < 0 || s.checked[s.n]) return;
      const ok = p === q.answerIndex, x = s.practice ? 0 : ok ? [10, 8, 5, 3][s.hints[s.n] ?? 0] ?? 3 : 2;
      const checked = s.checked.slice(); checked[s.n] = true;
      if (s.mode !== "mock") playSfx(ok ? "right" : "wrong"); /* mocks mark at the end: no sound */
      go({ ...s, times: stamp(s, since()), checked, why: -1, xp: s.xp + x, lastXp: x, gained: s.gained + x }, ok);
      if (!s.practice) onProgress?.({ xp: x, correct: ok ? 1 : 0, right: ok });
      return;
    }
    if (a === "next") {
      if (s.mode === "mock") return go({ ...s, times: stamp(s, since()), n: Math.min(s.n + 1, s.qs.length - 1) });
      const base = { ...s, why: -1, show: false, lastXp: 0 };
      if (s.n < s.qs.length - 1) return at({ ...base, n: s.n + 1 });
      const got = s.qs.filter((qq, i) => s.picked[i] === qq.answerIndex).length;
      if (s.mode === "daily") { go({ ...base, daily: { done: true, got }, view: "ddone" }); if (!s.practice) onProgress?.({ dailyDone: true, dailyScore: got }); return; }
      if (s.mode === "drill") {
        // a lesson counts as learned at 10 of 12 in its drill (study plan); every drill ends on a short result (QA T2-16)
        const isLesson = GAT_LESSONS.some((l) => l.id === s.fam), pass = got >= drillPass(s.qs.length);
        go({ ...base, famDone: isLesson && pass && !s.famDone.includes(s.fam) ? [...s.famDone, s.fam] : s.famDone, learned: isLesson && pass && !s.learned.includes(s.fam) ? [...s.learned, s.fam] : s.learned, res: null, view: "drilldone", mode: "" });
        if (isLesson && pass) onProgress?.({ practised: s.fam });
        return;
      }
      return;
    }
    if (a === "skip") return go({ ...s, times: stamp(s, since()), n: Math.min(s.n + 1, s.qs.length - 1) });
    if (a === "prev") return go({ ...s, times: stamp(s, since()), n: Math.max(0, s.n - 1) });
    if (a === "flag") { const flags = s.flags.slice(); flags[s.n] = !flags[s.n]; return go({ ...s, flags }); }
    if (a === "map") return go({ ...s, map: !s.map });
    if (a === "jump") return go({ ...s, times: stamp(s, since()), n: k, map: false, endAsk: false });
    if (a === "end") return go({ ...s, times: stamp(s, since()), endAsk: true });
    if (a === "goblank") { const i = s.picked.findIndex((p) => p < 0); return go({ ...s, n: i < 0 ? s.n : i, endAsk: false }); }
    if (a === "finish") { const done = finishMock({ ...s, times: s.view === "q" ? stamp(s, since()) : s.times }); go(done); onProgress?.({ xp: done.res!.xp, correct: done.res!.got }); return; }
    if (a === "quitmock") return go({ ...s, view: "home", mode: "" });
    if (a === "review") return go({ ...s, mode: "review", view: "q", n: k, why: -1, show: false });
    if (a === "rnext") return go({ ...s, n: Math.min(s.n + 1, s.qs.length - 1), why: -1, show: false });
    if (a === "rprev") return go({ ...s, n: Math.max(0, s.n - 1), why: -1, show: false });
    if (a === "results") return go({ ...s, mode: "mockdone", view: "results" });
  };

  /* keys while a question is on screen (prototype wirePat keydown) */
  const actRef = useRef(act); actRef.current = act;
  const stRef = useRef(st); stRef.current = st;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const s = stRef.current, q = s.qs[s.n];
      if (s.view !== "q" || !q) return;
      const tg = e.target as HTMLElement | null;
      if (tg && /input|textarea/i.test(tg.tagName)) return;
      const key = e.key.toLowerCase();
      let idx = "abcdefgh".indexOf(key.length === 1 ? key : "-");
      if (idx < 0 && /^[1-8]$/.test(key)) idx = +key - 1;
      if (key === "escape") { if (s.map) actRef.current("map"); return; }
      if (idx > -1 && idx < q.options.length) { actRef.current("pick", idx); e.preventDefault(); return; }
      const mock = s.mode === "mock", review = s.mode === "review", done = !!s.checked[s.n];
      if (key === "enter") {
        // like the prototype: Check if it can, else Next, else Finish
        const canCheck = !mock && !review && !done && (s.picked[s.n] ?? -1) > -1;
        const hasNext = mock ? s.n < s.qs.length - 1 : !review && done;
        if (canCheck) actRef.current("check"); else if (hasNext) actRef.current("next"); else if (mock) actRef.current("end"); else return;
        e.preventDefault();
        return;
      }
      if (key === "h" && !mock && !review && !done && (s.hints[s.n] ?? 0) < 3) actRef.current("hint");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const done = useMemo(() => new Set([...practised, ...st.famDone]), [practised, st.famDone]);
  const xpShown = xpTotal ?? XP_SAMPLE + st.gained;

  let body;
  if (st.view === "home") body = <Home st={st} practised={done} act={act} />;
  else if (st.view === "guide") body = <Guide act={act} />;
  else if (st.view === "spot") body = <GatSpot key={st.seed} seed={st.seed} act={act} onXp={(x) => { setSt((s0) => ({ ...s0, gained: s0.gained + x })); onProgress?.({ xp: x, correct: 1 }); }} />;
  else if (st.view === "lesson") body = <GatLessonView key={`${st.fam}-${st.seed}`} id={st.fam} seed={st.seed} learned={[...done]}
    onDone={() => undefined} onDrill={(id) => act("drill", undefined, id)} onHome={() => act("home")}
    onXp={(x) => { setSt((s0) => ({ ...s0, gained: s0.gained + x })); onProgress?.({ xp: x, correct: 1 }); }} />;
  else if (st.view === "mintro") body = <MockIntro st={st} act={act} />;
  else if (st.view === "results") body = <Results st={st} act={act} onWork={props.onAction && (() => void workOnMistakes(st, props.onAction!))} />;
  else if (st.view === "ddone") body = <DailyDone st={st} stage={stage} act={act} />;
  else if (st.view === "drilldone") body = <DrillDone st={st} stage={stage} act={act} />;
  else body = <QuestionScreen key={`${st.mode}-${st.n}`} st={st} act={act} />;

  return (
    /* phase 35: lessons, drills, the daily set, mocks and results are study screens; the atoll home too since 4 Dec 2026 */
    <section className={LAYER} aria-label="GAT practice" data-li-learn={compact || undefined} data-ui="study" data-calm={st.view === "home" ? true : undefined}>
      <Bar st={st} stage={stage} xp={xpShown} act={act} />
      <div className={BODY}>{body}</div>
    </section>
  );
}

/* ---------------- top bar (prototype ptBar) ---------------- */
function Bar({ st, stage, xp, act }: { st: GatState; stage: Stage; xp: number; act: Act }) {
  const t: [string, string] = st.view === "home" ? ["Pattern Atoll", "GAT"]
    : st.view === "guide" ? ["Pattern guide", "GAT"]
    : st.view === "spot" ? ["Spot the pattern", "GAT"]
    : st.view === "lesson" ? ["Lesson: " + lessonById(st.fam).name, "GAT"]
    : st.view === "q" ? [st.mode === "daily" ? GAT_DAILY_NAME : st.mode === "drill" ? "Drill: " + drillName(st.fam) : st.mode === "review" ? "Review" : "Mock: " + MODES[st.mock].label, "GAT"]
    : st.view === "mintro" ? ["Mock: " + MODES[st.mock].label, "GAT"] : st.view === "results" ? ["Your results", "GAT"] : st.view === "drilldone" ? ["Drill: " + drillName(st.fam), "Done"] : [GAT_DAILY_NAME, "Done"];
  const inMock = st.mode === "mock" && st.view === "q";
  const back = st.view === "home" ? "close" : inMock ? "quitmock" : st.view === "q" && st.mode === "review" ? "results" : "home";
  /* phase 19: on phone and tablet the bar wraps: back, title, timer or XP on top, the question dots under them */
  const { compact } = useGat();
  const focus = useFocusLook(); /* phase 35: no hornbill in the bar of a Focus study screen */
  const btn = compact ? `${BAR_BTN} min-h-[44px] flex-none` : BAR_BTN;
  /* A-12: the home, mock intro and "done" views draw their own h1; on the others the bar's title is the page's h1 */
  const bodyH1 = st.view === "home" || st.view === "guide" || st.view === "mintro" || (st.view as string) === "ddone" || (st.view as string) === "drilldone";
  return (
    <div className={compact ? "flex flex-none flex-wrap items-center gap-x-2 gap-y-1.5 border-b border-[#e4e1d8] bg-[#fffaf0] px-2 py-1.5" : "flex items-center gap-[14px] border-b border-[#e4e1d8] bg-[#fffaf0] px-[22px]"}>
      <button className={inMock ? btn : GAME_BACK} type="button" onClick={() => act(back)}>{st.view === "home" ? "‹ Back to map" : inMock ? "Leave" : "‹ Back to GAT home"}</button>
      {!(focus && st.view !== "home") && <span key={st.nod ? `nod-${st.n}` : "calm"} className={`h-10 w-10 flex-none ${compact ? "@max-[420px]:hidden " : ""}${st.nod ? "animate-[li-ptnod_.5s_ease-in-out_2]" : ""}`}><HornbillPortrait stage={stage} size={38} mood={st.nod ? "happy" : "calm"} /></span>}
      {/* 25 Dec look check (LESA-02, LESA-05): the bar title is the page title, so Fraunces (.li-display); on phone it wraps to
          2 lines instead of truncating, and keeps at least ~40% of the row so the back button can't squeeze it */}
      <div className={compact ? `flex ${inMock ? "min-w-0" : "min-w-[40%]"} flex-1 flex-col leading-[1.15]` : "flex min-w-0 flex-col leading-[1.15]"}>{bodyH1 ? <b className={`${TITLE_F} li-display ${compact ? "line-clamp-2 text-[17px]" : "text-[22px]"}`}>{t[0]}</b> : <h1 className={`m-0 ${TITLE_F} li-display ${compact ? "line-clamp-2 text-[17px]" : "text-[22px]"} leading-[1.15]`}>{t[0]}</h1>}</div>
      {st.view === "q" ? (
        <>
          {/* Calm islands (Dec 2026): a thin bar plus "3 of 9" (Talkie grammar). Practice: one segment a question, mint
              when right, coral when wrong, ink for this one. Mocks (up to 100 questions): one bar for questions answered. The
              bar is announced as "Question 3 of 9" (A-17); flags stay on the question map. */}
          {(() => {
            const total = st.qs.length, answered = st.picked.filter((p) => (p ?? -1) > -1).length;
            const segs: SegLook[] | undefined = st.mode === "mock" ? undefined : st.qs.map((q, i) => (st.checked[i] || st.mode === "review" ? (st.picked[i] === q.answerIndex ? "done" : "wrong") : i === st.n ? "now" : ""));
            return <QuizProgress at={st.n + 1} total={total} segments={segs} value={st.mode === "mock" ? answered / Math.max(1, total) : undefined}
              label={st.mode === "mock" ? `Question ${st.n + 1} of ${total}, ${answered} answered` : undefined} compact={compact}
              className={compact ? "order-last w-full basis-full px-1" : "mx-auto max-w-[520px] flex-1"} />;
          })()}
          {st.mode === "mock" ? (
            <>
              <button className={btn} type="button" onClick={() => act("map")}>{compact ? "Map" : "Question map"}</button>
              <button className={btn} type="button" onClick={() => act("end")}>Finish</button>
              <span className={`min-w-[72px] flex-none rounded-full border px-3 py-1 text-center text-[18px] font-extrabold tabular-nums ${st.left <= 300 ? "border-[#e0b65c] bg-[#fdf0d5] text-[#6b4a10]" : "border-[#e4e1d8] bg-white"}`} aria-label="Time left">{clock(st.left)}</span>
            </>
          ) : st.mode !== "review" && st.xp > 0 ? <span className={`${CHIP_XP} ${compact ? "@max-[480px]:hidden" : ""}`} title="XP this round" aria-label={`${st.xp.toLocaleString("en-US")} XP this round`}>+{st.xp.toLocaleString("en-US")} XP</span> : null}
        </>
      ) : (
        <>{!compact && <span className="flex-1" />}<span className={`${CHIP_XP} ${compact ? "@max-[480px]:hidden" : ""}`}>{xp.toLocaleString("en-US")} XP</span></>
      )}
    </div>
  );
}
