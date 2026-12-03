"use client";

import { usePlan } from "../../billing/plan-store";
import { LockedCard } from "../../components/plan-lock";
import { ISLANDS, MODULES } from "../../course";
import { useEffect, useMemo, useRef, useState } from "react";

import { HornbillPortrait } from "../../components/hornbills";
import { DISPLAY, PAGE_TITLE, SectionLabel } from "../../components/calm/calm";
import { PageFrame } from "../../components/page-frame";
import { Sheet } from "../../components/sheet";
import { planKey, studentStore, useTestMonth } from "../../student-store";
import { useRoughBand } from "../start/short-check-store";
import { BAND } from "../start/readiness-data";
import { CCard, CompactPage, C_EYE, C_H2, C_SMALL, cBtn, useCompact } from "../../components/compact";
import {
  DAY_COUNTS, DAY_FULL, DAY_SHORT, DEFAULT_DAYS, MIXES, MIX_ORDER, MONTHS, PLAN_TODAY, SUBJECT_COLOURS, TEST_OPTIONS,
  fmtMins, focusWhere, isFirst, planPace, planRange, planReason, planSeq, planTest, planToday, planWeek, studyCount, todayIndex, weekChips, weekDates, whereYouAre,
  type DayCount, type DayKind, type HomeState, type LessonState, type Mix, type PlanAct, type PlanChip, type PlanInput, type Readiness,
} from "./plan/plan-rules";
import type { PageKey, PageProps } from "./types";
import { GOLD_BTN, TEAL_BTN, btnOutline } from "../../components/game-ui";
import { CheckIcon, GlyphIcon, WithGlyph } from "../../components/icons";
import { playSfx } from "../../lib/sfx";
import { useFocusLook } from "../../lib/look";
import { useLiveData } from "../../api/live-data";
import { planTodayFromApi, weekPractised } from "../../api/calendar";
import { parseServerDay } from "../../lib/dates";

/* ------------------------------------------------------------------------------------------------
 * The Plan page (prototype v13 plmod.js planPage, with v25.16 regmod.js: the plan covers every subject).
 * Two states:
 *   setup: how many days, which days, how to share your time, what the plan also uses, Make my plan
 *   plan:  the countdown and pace check, this week by day (maths, English, Today's 5), today's list,
 *          focus topics from the readiness check, and the "How it's made" sheet
 * The rules live in plan/plan-rules.ts. Plan settings are local state for now (the prototype starts in setup).
 * Buttons that open other screens call props.onAction; a line it returns shows in the hornbill's speech bubble.
 * ---------------------------------------------------------------------------------------------- */

/** Today's state on the home screen ("back" = away 4 days, "done" = today's list finished). // NEW: sample until the API has it */
const SAMPLE_HOME: HomeState = "normal";
/** The lesson you are on: practice done but not proficient yet, so its button says Retry practice. // NEW: sample until the API has it */
const SAMPLE_LESSON_STATE: LessonState = "practice_completed";
/** Lessons on this island that are 2 weeks old and ready for a recheck (0-based). // NEW: sample until the API has it */
const SAMPLE_RECHECK: number[] | null = [0, 1];
/** Readiness check not taken yet. // NEW: sample until the API has it */
const SAMPLE_READINESS: Readiness = { state: "none" };
/** The final readiness check opens in the last weeks before the test. // NEW: sample until the API has it */
const SAMPLE_FINAL_CHECK_OPEN = false;
/** Right answers in today's 5 once done. // NEW: sample until the API has it */
const SAMPLE_GAT_GOT = 4;
/** The selection test date the student picked at sign up. // NEW: sample until the API has it */
const SAMPLE_TEST = "April 2027";

/* ---------------- styles (Tailwind; these were the prototype's pages.css classes) ----------------
 * Some text elements end in "!" (important) on size or margin: the shared page stylesheet still sets h1 and h2
 * sizes for everything inside .li-page while other screens move over, and these must win over it. */
const TITLE_FONT = "li-title font-ns";
const MUTED = "text-[#4e6667]";
const FOCUS = "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ns-ink";
/** A card on the page: position, size, padding and gap are added per card. */
/* Calm islands (Dec 2026): white card, 1px hairline, 16px corners, no shadow */
const CARD = "absolute box-border flex flex-col rounded-[16px] border border-[#e4e1d8] bg-white";
const H2 = `m-0 text-[20px] font-semibold text-ns-ink ${TITLE_FONT}`;
const EYE = `text-[13px] font-black uppercase tracking-[0.08em] ${MUTED}`;
const SMALL = `m-0 text-[13px] ${MUTED}`;
const PHEAD = "flex items-center justify-between gap-2.5";
/** The chunky game button (prototype .kb). `size` sets padding, text size and the bottom edge. */
const KB_MD = "px-5 py-[11px] text-[14px] border-b-[5px]";
const KB_SM = "whitespace-nowrap px-3 py-1.5 text-[13px] border-b-4";
function kb(style: "" | "g" | "s", size = KB_MD, extra = "") {
  const tone = style === "g" ? "border-2 border-[#e2d5b8] bg-white text-ns-ink disabled:cursor-not-allowed"
    : style === "s" ? btnOutline(TEAL_BTN, size)
    : btnOutline(GOLD_BTN, size);
  return `cursor-pointer rounded-[16px] font-black uppercase tracking-[0.04em] active:enabled:translate-y-[3px] active:enabled:border-b-2 focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-ns-ink ${tone} ${size} ${extra}`;
}
const QLINK = `cursor-pointer rounded-[12px] border-2 border-[#e2d5b8] bg-white font-extrabold text-ns-ink ${FOCUS}`;
const QLINK_WEEK = `${QLINK} px-[9px] py-1 text-[13px]`;
const PBADGE = "whitespace-nowrap rounded-full px-2.5 py-[3px] font-bold";
const BADGE_TONE = { due: "bg-[#fbe4dc] text-[#8a3418]", ok: "bg-[#e6f0ef] text-[#17796f]", soft: "bg-[#f3f1ea] text-ns-ink" };
/** A setup choice button (days a week, a day, a mix); `on` = picked. */
/* calm: a picked option is sea with a teal edge (direction: "selected options in sea") */
const choice = (on: boolean) => `cursor-pointer rounded-[12px] border text-ns-ink ${FOCUS} ${on ? "border-[#1b7f88] bg-[#e6f0ef] shadow-[inset_0_0_0_1px_#1b7f88]" : "border-[#e4e1d8] bg-white hover:border-[#c9c4b5]"}`;
/** The hornbill with a speech bubble whose point is on its left. */
const BIRD = "flex items-center gap-2.5 [&_svg]:flex-none";
const SBUB = "relative max-w-[300px] rounded-[16px] border-2 border-[#e8dcc3] bg-white px-4 py-2.5 text-left text-[14px] font-extrabold text-ns-ink "
  + "before:absolute before:left-[-9px] before:top-1/2 before:size-[14px] before:border-l-2 before:border-t-2 before:border-[#e8dcc3] before:bg-white before:content-[''] before:[transform:translateY(-50%)_rotate(-45deg)]";
/* phase 35 (grown-up look plan 5, Plan row): Explorer keeps a small hornbill; Focus shows no hornbill, so the line is a
 * plain note without the speech-bubble point, and the setup line drops the hornbill's "I". */
const NOTE = "max-w-[340px] rounded-[10px] border border-[#e4e1d8] bg-white px-3.5 py-2 text-left text-[14px] font-bold text-ns-ink";
const SETUP_LINE = { explorer: "I keep it light. Missed a day? The plan moves with you.", focus: "Missed a day? The plan moves with you." };
const PACE_PILL = { ip: "border-[#9bdccf] bg-[#e3f2f3] text-ns-ink", rr: "border-[#ff9f7a] bg-[#fff1ea] text-[#8a3418]", pf: "border-[#2fb5a5] bg-[#e1f5ec] text-[#0e6b47]" };

/* What the page says to a real learner: only what the plan really does (no freezes, GAT puzzles or rechecks yet). */
const SETUP_INTRO = "Pick the days that suit you. NextScholar fills them in from your test date, your readiness check and where you are on the map.";
const SETUP_INTRO_LIVE = "Pick the days that suit you. NextScholar fills them in from your test date and where you are on the map.";
const LIVE_SPLIT: Record<Mix, readonly [number, number, number]> = { balanced: [70, 30, 0], maths: [85, 15, 0], english: [55, 45, 0] };
const GET_PREVIEW: [string, string][] = [
  ["A plan for each day", "Maths in map order, English lessons on some days, Today's 5 patterns every day"],
  ["A pace check", "How many lessons a week gets you ready before the test"],
  ["Focus topics", "Your weakest readiness topics get an extra day"],
  ["Rechecks", "Added when a lesson is 2 weeks old"],
  ["No catching up", "It updates every Monday, and sooner if you miss a few days"],
];
const GET_LIVE: [string, string][] = [
  ["A plan for each day", "Maths in the order your course opens it, and English lessons on some days"],
  ["A pace check", "How many lessons a week gets you ready before the test"],
  ["Review first", "Questions that are due come at the top of the day"],
  ["No catching up", "The plan always starts from where you are today"],
];
function goalLine(days: number, live: boolean): string {
  if (live) return `${days} days a week. You can change this any time.`;
  return days >= 5 ? "Your weekly goal is 5 days, and hitting it earns a streak freeze." : "That works. Your weekly goal stays at 5 days, so a freeze takes a little longer to earn.";
}

interface PlanSettings { days: boolean[]; mix: Mix; test: string; set: boolean; editing: boolean; saved: boolean[] | null; warn: string }

/** Phase 21: the free plan gets a simple view with the full planner locked; the full and beta plans are unchanged. */
export function PlanPage(props: PageProps) {
  const kind = usePlan().kind;
  return kind === "free" ? <SimplePlan {...props} /> : <FullPlanPage {...props} />;
}

/** The free plan's Plan page: the countdown, the free things to do next, and the full planner locked. */
function SimplePlan({ progress, stage, onAction, onNavigate }: PageProps) {
  const compact = useCompact();
  const bird = !useFocusLook();
  const testMonth = useTestMonth();
  const t = planTest(testMonth || SAMPLE_TEST);
  const isl = ISLANDS[Math.min(progress.maths.island, ISLANDS.length - 1)]!, mod = MODULES[progress.english.module] ?? MODULES[0]!;
  const mathsFirst = progress.maths.island < ISLANDS.length && progress.maths.lessonsDone === 0;
  const steps = [
    { eye: `Maths · ${isl.code}`, title: `Lesson 1: ${isl.lessons[0]}`, sub: mathsFirst ? "About 10 minutes, then practice." : "Practise it again for fresh questions.", label: mathsFirst ? "Start" : "Practise", target: mathsFirst ? `lesson:${isl.key}:0` : `practise:${isl.key}:0` },
    { eye: `English · ${mod.code}`, title: `Lesson 1 of ${mod.title}`, sub: "Read it, then try the questions inside.", label: "Open", target: `english-lesson:${mod.code}:1` },
    { eye: "Every day", title: "Review and Today's 5", sub: "A few minutes of review keeps it fresh.", label: "Practise", target: "page:practise" },
  ];
  const go = (target: string) => (target.startsWith("page:") ? onNavigate(target.slice(5) as PageKey, { subject: "maths" }) : void onAction(target));
  if (compact) return (
    <PageFrame layer="pageL" label="Plan">
      <CompactPage title="Your plan" intro="What to do next on the free plan. The full planner makes a day-by-day plan to your test.">
        <CCard label="Selection test">
          <span className={C_EYE}>Selection test</span>
          <b className={`text-[34px] font-semibold leading-none tracking-[-0.02em] text-ns-ink ${DISPLAY}`}>{t.weeks} <small className="text-[16px] text-[#4e6667]">weeks to go</small></b>
          <span className={C_SMALL}>{t.guess ? "Not sure yet, so April 2027" : t.label}</span>
        </CCard>
        <CCard label="Next steps">
          <h2 className={C_H2}>Next steps</h2>
          {steps.map((x) => (
            <div key={x.title} className="flex items-center gap-3 border-t-2 border-dashed border-[#f1e4c6] pt-3 first-of-type:border-t-0 first-of-type:pt-0">
              <div className="flex min-w-0 flex-1 flex-col"><span className={C_EYE}>{x.eye}</span><b className="text-[16px] leading-snug">{x.title}</b><span className={C_SMALL}>{x.sub}</span></div>
              <button type="button" className={cBtn("s")} onClick={() => go(x.target)}>{x.label}</button>
            </div>
          ))}
        </CCard>
        <LockedCard reason="planner" />
      </CompactPage>
    </PageFrame>
  );
  return (
    <PageFrame layer="pageL" label="Plan">
      <div className="absolute inset-0">
        <div className="absolute left-10 top-[28px] flex w-[760px] flex-col gap-1">
          <h1 className={`${PAGE_TITLE} text-[36px]!`}>Your plan</h1>
          <p className={`m-0 max-w-[60ch] text-[16px] ${MUTED}`}>What to do next on the free plan. The full planner makes a day-by-day plan to your test.</p>
        </div>
        <div className={`${CARD} left-10 top-[160px] w-[300px] gap-1 px-5 py-4`}>
          <span className={EYE}>Selection test</span>
          <b className={`text-[40px] font-semibold leading-none tracking-[-0.02em] text-ns-ink ${DISPLAY}`}>{t.weeks}<small className={`block text-[15px] ${MUTED}`}> weeks to go</small></b>
          <span className={SMALL}>{t.guess ? "Not sure yet, so April 2027" : t.label}</span>
          <div className="mt-3 flex items-center gap-2.5">{bird && <HornbillPortrait stage={stage} size={56} mood="happy" />}<span className="text-[14px] font-extrabold text-ns-ink">One lesson at a time is plenty.</span></div>
        </div>
        <div className={`${CARD} left-[360px] top-[160px] w-[560px] gap-3 px-5 py-4`}>
          <h2 className={H2}>Next steps</h2>
          {steps.map((x) => (
            <div key={x.title} className="flex items-center gap-3 border-t-2 border-dashed border-[#f1e4c6] pt-3 first-of-type:border-t-0">
              <div className="flex min-w-0 flex-1 flex-col"><span className={EYE}>{x.eye}</span><b className="text-[16px] leading-snug text-ns-ink">{x.title}</b><span className={SMALL}>{x.sub}</span></div>
              <button type="button" className={kb("s", KB_SM)} onClick={() => go(x.target)}>{x.label}</button>
            </div>
          ))}
        </div>
        <div className="absolute left-[950px] top-[160px] w-[290px]"><LockedCard reason="planner" /></div>
      </div>
    </PageFrame>
  );
}

function FullPlanPage(props: PageProps) {
  /* phase 21: the rough band from the short public check, until the full check is done */
  const rough = useRoughBand();
  const { progress, stage } = props;
  /* QA T2-05: the plan and the test month live with the student (student-store), so they stay when you leave Plan,
     and Settings, the first visit and the parent's report use the same month */
  const [pl, setPl] = useState<PlanSettings>(() => {
    const st = studentStore.get(), sv = st.plan;
    return { days: sv ? sv.days.slice() : DEFAULT_DAYS[5].slice(), mix: (sv?.mix as Mix | undefined) ?? "balanced", test: st.profile.testMonth || SAMPLE_TEST, set: !!sv?.set, editing: false, saved: null, warn: "" };
  });
  const [how, setHow] = useState(false);
  const [say, setSay] = useState<string | null>(null);
  const sayTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bird = !useFocusLook();
  const compact = useCompact();

  const speak = (t: string) => {
    setSay(t);
    if (sayTimer.current) clearTimeout(sayTimer.current);
    sayTimer.current = setTimeout(() => setSay(null), 4000);
  };
  useEffect(() => () => { if (sayTimer.current) clearTimeout(sayTimer.current); }, []);
  useEffect(() => {
    if (!how) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setHow(false); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [how]);

  /** "page:practise" goes to another page; anything else is passed on to the app. */
  const go = (target: string) => {
    if (target.startsWith("page:")) return props.onNavigate(target.slice(5) as PageKey, target === "page:practise" ? { subject: "maths" } : undefined);
    const r = props.onAction(target);
    if (typeof r === "string") speak(r);
  };

  /* port slice 6: in the app today's state and the current lesson come from the learner's data */
  const live = useLiveData();
  const lt = live ? planTodayFromApi(live.maths, live.today, live.practiceDays) : null;
  const order = live?.islandOrder;
  const planLive = useMemo(() => (live && order ? { today: parseServerDay(live.today), order, reviewDue: live.reviewDue, practised: weekPractised(live.today, live.practiceDays) } : undefined), [live, order]);
  const x: PlanInput = {
    island: progress.maths.island,
    lessonsDone: progress.maths.lessonsDone,
    englishModule: progress.english.module,
    englishLesson: progress.english.lesson,
    gatDailyDone: progress.gat.dailyDone,
    gatDailyGot: live ? 0 : SAMPLE_GAT_GOT,
    days: pl.days,
    mix: pl.mix,
    test: pl.test,
    /* having practised today does not mean the next steps are done: they are always the next ones */
    home: lt ? (lt.home === "done" ? "normal" : lt.home) : SAMPLE_HOME,
    live: planLive,
    currentLessonState: lt?.currentLessonState ?? SAMPLE_LESSON_STATE,
    reviewed: false,
    mixedDone: false,
    recheckLessons: live ? null : SAMPLE_RECHECK, /* no recheck in the beta (Q3-3) */
    finalCheckOpen: live ? false : SAMPLE_FINAL_CHECK_OPEN,
    readiness: rough ? { state: "short", band: BAND[rough.band] } : SAMPLE_READINESS,
  };

  useEffect(() => {
    if (pl.test !== studentStore.get().profile.testMonth) {
      studentStore.setTestMonth(pl.test);
      if (live) void live.savePreferences({ testMonth: pl.test }).catch(() => undefined); /* port slice 6 */
    }
    if (!pl.set || pl.editing) return;
    const px = { ...x, days: pl.days, mix: pl.mix }, pace = planPace(px);
    /* today's list goes with it, so the map's Today strip shows the same steps as the plan (QA T2-20) */
    const today = (planToday(px, pace, planWeek(px, pace)) ?? []).flatMap((t) => (!t.done && t.act?.kind === "go" ? [{ label: t.title, sub: t.sub, target: t.act.target }] : []));
    studentStore.setPlan({ days: pl.days.slice(), mix: pl.mix, set: true, perDay: pace.perDay, today, todayFor: planKey(progress) });
  }, [pl.set, pl.editing, pl.days, pl.mix, pl.test, progress]); // eslint-disable-line react-hooks/exhaustive-deps

  const today = planLive?.today ?? PLAN_TODAY, ti = todayIndex(x), week = weekDates(today), monday = week[0]!, sunday = week[6]!;

  /* ---------- setup ---------- */
  const pickCount = (n: DayCount) => setPl((s) => ({ ...s, days: DEFAULT_DAYS[n].slice(), warn: "" }));
  const toggleDay = (k: number) => setPl((s) => {
    if (s.days[k] && studyCount(s.days) <= 3) return { ...s, warn: "Keep at least 3 days. Short days are fine: one lesson and your Review questions." };
    return { ...s, days: s.days.map((v, i) => (i === k ? !v : v)), warn: "" };
  });
  const make = () => {
    const was = pl.set;
    playSfx("pop");
    setPl((s) => ({ ...s, set: true, editing: false, saved: s.days.slice() }));
    speak(was ? "Plan updated. Same lessons, new days." : compact ? "Your plan is ready! Today's list is at the top." : "Your plan is ready! Today's list is on the right.");
  };
  const cancel = () => setPl((s) => ({ ...s, editing: false, days: s.saved ? s.saved.slice() : s.days, warn: "" }));
  const edit = () => { setHow(false); setPl((s) => ({ ...s, editing: true, saved: s.days.slice() })); };

  if (!pl.set || pl.editing) {
    const t = planTest(pl.test, today), c = studyCount(pl.days), rd = x.readiness;
    const setupH2 = `${H2} mt-[2px]! text-[18px]!`;
    const setupSmall = `m-0 text-[14px] ${MUTED}`;
    if (compact) return (
      <PageFrame layer="pageL" label="Plan">
        <CompactPage title={pl.editing ? "Change your study days" : "Make your study plan"}
          intro={live ? SETUP_INTRO_LIVE : SETUP_INTRO}
          footer={<>
            {pl.editing && <button className={cBtn("g")} type="button" onClick={cancel}>Keep my old days</button>}
            <button className={cBtn("")} type="button" onClick={make}>{pl.editing ? "Update my plan" : "Make my plan"}</button>
          </>}>
          <div className="flex items-center gap-2.5">
            {bird && <HornbillPortrait stage={stage} size={56} mood="happy" />}
            <span className={`${bird ? SBUB : NOTE} text-[15px]!`} role="status">{say ?? SETUP_LINE[bird ? "explorer" : "focus"]}</span>
          </div>
          <CCard label="Your days">
            <h2 className={C_H2}><SectionLabel n={1} className="mr-2 align-[3px]" />How many days a week can you study?</h2>
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Days a week">
              {DAY_COUNTS.map((n) => (
                <button key={n} type="button" role="radio" aria-checked={n === c} className={`flex min-h-14 flex-col items-center justify-center ${choice(n === c)}`} onClick={() => pickCount(n)}>
                  <b className={`text-[22px] font-semibold leading-none ${DISPLAY}`}>{n}</b><span className={`text-[13px] font-extrabold ${MUTED}`}>days</span>
                </button>
              ))}
            </div>
            <p className={C_SMALL}>{goalLine(c, !!live)}</p>
            <h2 className={C_H2}><SectionLabel n={2} className="mr-2 align-[3px]" />Which days?</h2>
            <div className="grid grid-cols-4 gap-2 @min-[560px]:grid-cols-7">
              {DAY_SHORT.map((d, k) => (
                <button key={d} type="button" aria-pressed={!!pl.days[k]} className={`min-h-11 text-[16px] font-black ${choice(!!pl.days[k])}`} onClick={() => toggleDay(k)}>{d}</button>
              ))}
            </div>
            {pl.warn ? <p className="m-0 text-[15px] font-extrabold text-[#8a3418]" role="status">{pl.warn}</p> : <p className={C_SMALL}>Tap a day to switch it on or off. At least 3 days.</p>}
          </CCard>
          <CCard label="How to share your time">
            <h2 className={C_H2}><SectionLabel n={3} className="mr-2 align-[3px]" />How to share your time</h2>
            <span className={`inline-flex flex-wrap items-center gap-1 text-[14px] font-bold ${MUTED} [&_i]:ml-1 [&_i]:inline-block [&_i]:size-[10px] [&_i]:rounded-full`}><i style={{ background: SUBJECT_COLOURS.maths }} />Maths <i style={{ background: SUBJECT_COLOURS.english }} />English{!live && <> <i style={{ background: SUBJECT_COLOURS.gat }} />GAT, 5 puzzles every study day</>}</span>
            <div className="grid gap-2 @min-[560px]:grid-cols-3" role="radiogroup" aria-label="How to share your time">
              {MIX_ORDER.map((k) => {
                const m = MIXES[k], on = pl.mix === k;
                return (
                  <button key={k} type="button" role="radio" aria-checked={on} className={`flex min-h-12 flex-col gap-1.5 px-3 py-2 text-left ${choice(on)}`} onClick={() => setPl((s) => ({ ...s, mix: k }))}>
                    <b className="text-[16px]">{m.name}</b>
                    <SplitBar split={live ? LIVE_SPLIT[k] : m.split} />
                    <span className={`m-0 text-[14px] ${MUTED}`}>{live ? `${LIVE_SPLIT[k][0]} · ${LIVE_SPLIT[k][1]}%` : `${m.split[0]} · ${m.split[1]} · ${m.split[2]}%`} · {m.sub.replace("Good for most students", "for most students").replace("If ", "if ")}</span>
                  </button>
                );
              })}
            </div>
          </CCard>
          <CCard label="Your plan also uses">
            <h2 className={C_H2}><SectionLabel n={4} className="mr-2 align-[3px]" />Your plan also uses</h2>
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              <li className="flex flex-col gap-1.5 rounded-[12px] border-2 border-[#efe4cc] bg-white px-3 py-2">
                <label className="flex flex-wrap items-center justify-between gap-2">
                  <b className="text-[16px] text-ns-ink">Selection test</b>
                  <select className={`min-h-11 rounded-[10px] border-2 border-[#e2d5b8] bg-[#fffaf0] px-2 text-[16px] font-extrabold text-ns-ink ${FOCUS}`} value={pl.test} onChange={(e) => { const v = e.target.value; setPl((s) => ({ ...s, test: v })); }}>
                    {TEST_OPTIONS.map((o) => <option key={o}>{o}</option>)}
                  </select>
                </label>
                <span className={C_SMALL}>{t.guess ? "Not sure yet, so the plan uses April 2027." : "About " + t.weeks + " weeks from today."}</span>
              </li>
              {!live && <li className="flex flex-col gap-0.5 rounded-[12px] border-2 border-[#efe4cc] bg-white px-3 py-2"><b className="text-[16px] text-ns-ink">Readiness check</b><span className={C_SMALL}>{rd.state === "done" ? "Done: " + rd.band + ", " + rd.pct + "%. Your 3 lowest topics get extra time." : rd.state === "short" ? "Rough band from the short check: " + rd.band + ". Take the full check and your 3 lowest topics get extra time." : "Not taken yet. The plan works without it."}</span></li>}
              <li className="flex flex-col gap-0.5 rounded-[12px] border-2 border-[#efe4cc] bg-white px-3 py-2"><b className="text-[16px] text-ns-ink">Where you are</b><span className={C_SMALL}>{whereYouAre(x)}</span></li>
            </ul>
          </CCard>
          <CCard label="What you get">
            <h2 className={C_H2}>What you get</h2>
            <ul className="m-0 flex list-none flex-col gap-2.5 p-0 [&_b]:text-[16px] [&_b]:text-ns-ink">
              {(live ? GET_LIVE : GET_PREVIEW).map(([title, text]) => <li key={title} className={GET_ROW}><b>{title}</b><span className={C_SMALL}>{text}</span></li>)}
            </ul>
          </CCard>
        </CompactPage>
      </PageFrame>
    );
    return (
      <PageFrame layer="pageL" label="Plan">
        <div className="absolute inset-0">
          <div className="absolute left-10 top-[28px] flex w-[760px] flex-col gap-1">
            <h1 className={`${PAGE_TITLE} text-[36px]!`}>{pl.editing ? "Change your study days" : "Make your study plan"}</h1>
            <p className={`m-0 max-w-[60ch] text-[16px] ${MUTED}`}>{live ? SETUP_INTRO_LIVE : SETUP_INTRO}</p>
          </div>
          <div className={`${CARD} left-10 top-[150px] h-[626px] w-[760px] gap-2 px-6 pb-5 pt-4`}>
            <h2 className={setupH2}><SectionLabel n={1} className="mr-2 align-[3px]" />How many days a week can you study?</h2>
            <div className="flex gap-2.5" role="radiogroup" aria-label="Days a week">
              {DAY_COUNTS.map((n) => (
                <button key={n} type="button" role="radio" aria-checked={n === c} className={`flex h-[50px] w-[96px] flex-col items-center justify-center gap-0 ${choice(n === c)}`} onClick={() => pickCount(n)}>
                  <b className={`text-[22px] font-semibold leading-none ${DISPLAY}`}>{n}</b><span className={`text-[13px] font-extrabold ${MUTED}`}>days</span>
                </button>
              ))}
            </div>
            <p className={setupSmall}>{goalLine(c, !!live)}</p>
            <h2 className={setupH2}><SectionLabel n={2} className="mr-2 align-[3px]" />Which days?</h2>
            <div className="flex gap-2">
              {DAY_SHORT.map((d, k) => (
                <button key={d} type="button" aria-pressed={!!pl.days[k]} className={`h-9 w-[72px] text-[15px] font-black ${choice(!!pl.days[k])}`} onClick={() => toggleDay(k)}>{d}</button>
              ))}
            </div>
            {pl.warn ? <p className="m-0 text-[14px] font-extrabold text-[#8a3418]" role="status">{pl.warn}</p> : <p className={setupSmall}>Tap a day to switch it on or off. At least 3 days.</p>}
            <div className="flex items-baseline justify-between gap-2.5">
              <h2 className={setupH2}><SectionLabel n={3} className="mr-2 align-[3px]" />How to share your time</h2>
              <span className={`m-0 inline-flex items-center gap-1 whitespace-nowrap text-[13px] font-bold ${MUTED} [&_i]:ml-1 [&_i]:inline-block [&_i]:size-[9px] [&_i]:rounded-full`}><i style={{ background: SUBJECT_COLOURS.maths }} />Maths <i style={{ background: SUBJECT_COLOURS.english }} />English{!live && <> <i style={{ background: SUBJECT_COLOURS.gat }} />GAT, 5 puzzles every study day</>}</span>
            </div>
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="How to share your time">
              {MIX_ORDER.map((k) => {
                const m = MIXES[k], on = pl.mix === k;
                return (
                  <button key={k} type="button" role="radio" aria-checked={on} className={`flex flex-col gap-[5px] px-3 py-[7px] text-left ${choice(on)}`} onClick={() => setPl((s) => ({ ...s, mix: k }))}>
                    <b className="text-[15px]">{m.name}</b>
                    <SplitBar split={live ? LIVE_SPLIT[k] : m.split} />
                    <span className={`m-0 text-[13px] ${MUTED}`}>{live ? `${LIVE_SPLIT[k][0]} · ${LIVE_SPLIT[k][1]}%` : `${m.split[0]} · ${m.split[1]} · ${m.split[2]}%`} · {m.sub.replace("Good for most students", "for most students").replace("If ", "if ")}</span>
                  </button>
                );
              })}
            </div>
            <h2 className={setupH2}><SectionLabel n={4} className="mr-2 align-[3px]" />Your plan also uses</h2>
            <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
              {/* each row: a name, then a value; the first row has a control in the middle */}
              <li className={USES_ROW}>
                <b className="text-[14px] text-ns-ink">Selection test</b>
                <label>
                  <span className="sr-only">Selection test</span>
                  <select className={`rounded-[10px] border-2 border-[#e2d5b8] bg-[#fffaf0] px-2 py-1 text-[14px] font-extrabold text-ns-ink ${FOCUS}`} value={pl.test} onChange={(e) => { const v = e.target.value; setPl((s) => ({ ...s, test: v })); }}>
                    {TEST_OPTIONS.map((o) => <option key={o}>{o}</option>)}
                  </select>
                </label>
                <span className={setupSmall}>{t.guess ? "Not sure yet, so the plan uses April 2027." : "About " + t.weeks + " weeks from today."}</span>
              </li>
              {!live && <li className={USES_ROW}><b className="text-[14px] text-ns-ink">Readiness check</b><span className={`${setupSmall} col-[2/span_2]`}>{rd.state === "done" ? "Done: " + rd.band + ", " + rd.pct + "%. Your 3 lowest topics get extra time." : rd.state === "short" ? "Rough band from the short check: " + rd.band + ". Take the full check and your 3 lowest topics get extra time." : "Not taken yet. The plan works without it."}</span></li>}
              <li className={USES_ROW}><b className="text-[14px] text-ns-ink">Where you are</b><span className={`${setupSmall} col-[2/span_2]`}>{whereYouAre(x)}</span></li>
            </ul>
            <div className="mt-auto">
              <button className={kb("")} type="button" onClick={make}>{pl.editing ? "Update my plan" : "Make my plan"}</button>
              {pl.editing && <button className={kb("g")} type="button" onClick={cancel}>Keep my old days</button>}
            </div>
          </div>
          <div className={`${CARD} left-[820px] top-[150px] h-[626px] w-[420px] gap-3 px-5 py-4`}>
            <div className={BIRD}>
              {bird && <HornbillPortrait stage={stage} size={72} mood="happy" />}
              <span className={bird ? SBUB : NOTE} role="status">{say ?? SETUP_LINE[bird ? "explorer" : "focus"]}</span>
            </div>
            <h2 className={H2}>What you get</h2>
            <ul className="m-0 flex list-none flex-col gap-2.5 p-0 [&_b]:text-[15px] [&_b]:text-ns-ink">
              {(live ? GET_LIVE : GET_PREVIEW).map(([title, text]) => <li key={title} className={GET_ROW}><b>{title}</b><span className={SMALL}>{text}</span></li>)}
            </ul>
          </div>
        </div>
      </PageFrame>
    );
  }

  /* ---------- the plan ---------- */
  const p = planPace(x), w = planWeek(x, p), tasks = planToday(x, p, w), t = p.test, back = p.light, first = isFirst(x);
  const { chips, mins } = weekChips(x, p, w);
  const doneDays = w.days.filter((d) => d.kind === "past").length + (pl.days[ti] && (live ? live.practiceDays.has(live.today) : x.home === "done") ? 1 : 0);
  /* a learner whose course has one level sees only that level */
  const hasLevel = (level: number) => !planLive || planLive.order.some((i) => ISLANDS[i]!.level === level);
  const marks: [string, string, boolean][] = [["Now", MONTHS[(planLive ? today : monday).getMonth()]!, false], ...(hasLevel(1) ? [["Level 1 done", p.l1Done, false] as [string, string, boolean]] : []), ...(hasLevel(2) ? [["Level 2 done", p.l2Done, false] as [string, string, boolean]] : []), ["Review weeks", p.reviewFrom, false], ["Test", t.label, true]];
  const seq = planSeq(planLive?.order);
  const planIntro = live
    ? (back ? "You were away for a few days. No catching up needed: this week is lighter, and the plan starts from where you are." : first ? "Your first week. It starts at island 1 and grows as you go." : "Built from your test date and where you are on the map.")
    : `${back ? "You were away 4 days. No catching up needed: this week is lighter, and the plan moved with you." : first ? "Your first week. It starts at island 1 and grows as you go." : "Built from your test date, your readiness check and where you are on the map."} Updated Monday ${monday.getDate()} ${MONTHS[monday.getMonth()]}.`;
  const weekTitle = "Mon " + monday.getDate() + (monday.getMonth() !== sunday.getMonth() ? " " + MONTHS[monday.getMonth()] : "") + " to Sun " + sunday.getDate() + " " + MONTHS[sunday.getMonth()];
  const todayDate = week[ti]!;

  if (compact) return (
    <PageFrame layer="pageL" label="Plan">
      <CompactPage title="This week's plan"
        intro={planIntro}
        overlay={how ? (
          <Sheet label="How your plan is made" onClose={() => setHow(false)} backdropClassName="absolute inset-0 z-40 flex flex-col justify-end bg-ns-dark/40"
            className="mx-auto flex max-h-[88%] w-full max-w-[720px] flex-col gap-3 overflow-y-auto rounded-t-[24px] border-[3px] border-b-0 border-ns-dark bg-[#fffaf0] px-4 pt-4 pb-5">
              <div className={PHEAD}><h2 className={C_H2}>How your plan is made</h2><button className={`inline-flex size-11 cursor-pointer items-center justify-center border-0 bg-transparent text-[28px] leading-none ${MUTED} ${FOCUS}`} type="button" aria-label="Close" onClick={() => setHow(false)}>×</button></div>
              <HowSteps mix={pl.mix} className="text-[16px]" live={!!live} />
              <p className={C_SMALL}>No AI decides this. It's the same simple rules for everyone, so you can always see why something is in your plan.</p>
          </Sheet>
        ) : say ? (
          <div className="pointer-events-none absolute inset-x-3 bottom-3 z-30 flex items-center gap-2 rounded-[20px] border-[3px] border-b-[6px] border-ns-dark bg-[#fffaf0] px-3 py-2" role="status">
            {bird && <HornbillPortrait stage={stage} size={40} mood="happy" />}<span className="text-[15px] font-extrabold">{say}</span>
          </div>
        ) : null}>
        <div className="grid gap-4 @min-[560px]:grid-cols-2">
          <CCard label="Today">
            <span className={C_EYE}>Today · {DAY_FULL[ti]} {todayDate.getDate()} {MONTHS[todayDate.getMonth()]}</span>
            {!tasks ? (
              <>
                <h2 className={C_H2}>Rest day</h2>
                <p className={C_SMALL}>Nothing planned today. Your next plan day is {nextPlanDay(pl.days, ti)}. Want to do something anyway?</p>
                <div className="flex gap-2">
                  <button className={cBtn("g")} type="button" onClick={() => go("page:practise")}>Practise</button>
                  <button className={cBtn("g")} type="button" onClick={() => go("page:map")}>Map</button>
                </div>
              </>
            ) : <TodayList tasks={tasks} go={go} compact />}
          </CCard>
          <CCard label="Selection test">
            <div className="flex items-end justify-between gap-3">
              <div className="flex flex-col">
                <span className={C_EYE}>Selection test</span>
                <b className={`text-[40px] font-semibold leading-none tracking-[-0.02em] text-ns-ink ${DISPLAY}`}>{t.weeks}<small className={`ml-1 text-[16px] ${MUTED}`}>weeks to go</small></b>
              </div>
              <span className={"whitespace-nowrap rounded-full border-2 px-2.5 py-1 text-[13px] font-black " + PACE_PILL[back ? "ip" : p.tight ? "rr" : "pf"]}>{back ? "Lighter week" : p.tight ? "Tight" : "On track"}</span>
            </div>
            <span className={C_SMALL}>{t.guess ? "Not sure yet, so April 2027" : t.label + " · change in Settings"}</span>
            <ol className="m-0 flex list-none flex-col gap-0 p-0">
              {marks.map((m, k) => (
                <li key={m[0]} className={`relative flex items-center gap-3 py-1 pl-1 text-[15px] ${MUTED} not-last:after:absolute not-last:after:left-[11px] not-last:after:top-[26px] not-last:after:h-[calc(100%-14px)] not-last:after:w-1 not-last:after:rounded not-last:after:bg-[#f1e4c6] not-last:after:content-['']`}>
                  <i className={"relative z-[1] box-border size-4 flex-none rounded-full border-[3px] " + (k === 0 ? "border-ns-dark bg-[#f2a93b]" : m[2] ? "border-ns-dark bg-ns-ink" : "border-[#2fb5a5] bg-white")} />
                  <b className="text-ns-ink">{m[0]}</b><span className="ml-auto">{m[1]}</span>
                </li>
              ))}
            </ol>
            <p className={C_SMALL}>
              {p.rem
                ? "About " + p.perWeek + " lessons a week gets you ready. " + (back ? "This week, just " + p.planned + " more. Next week, back to " + p.perDay * p.dc + "." : "This plan has " + p.planned + "." + (p.tight ? " Add a study day to make it easier." : ""))
                : "Every lesson is done. Keep your islands fresh with review."}
            </p>
          </CCard>
        </div>
        <CCard label="This week">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className={C_H2}>{weekTitle}</h2>
            <span className={`${PBADGE} text-[14px] ${doneDays >= 5 ? BADGE_TONE.ok : BADGE_TONE.soft}`}>{doneDays} of {p.dc} days done</span>
          </div>
          <ol className="m-0 flex list-none flex-col gap-2 p-0">
            {w.days.map((d) => (
              <li key={d.d} className={`${dayBox(d.kind, d.d === ti)} flex-row! items-start gap-3! px-3! py-2.5!`}>
                <div className="flex w-12 flex-none flex-col">
                  <b className="text-[16px] text-ns-ink">{DAY_SHORT[d.d]}</b><span className={`text-[14px] font-extrabold ${MUTED}`}>{week[d.d]!.getDate()}</span>
                  {d.d === ti && <em className="mt-0.5 self-start rounded-[6px] bg-[#f2a93b] px-[5px] py-px text-[13px] font-black not-italic uppercase tracking-[0.06em] text-ns-ink">Today</em>}
                </div>
                <div className="flex min-w-0 flex-1 flex-wrap gap-1.5">
                  {d.kind === "rest" && <span className="text-[15px] font-bold text-[#4e6667]">Rest day</span>}
                  {d.kind === "before" && <span className="text-[15px] font-bold text-[#4e6667]">Before you joined</span>}
                  {d.kind === "missed" && <span className="text-[15px] font-bold text-[#4e6667]">{live ? "No practice. That's OK" : "Missed. That's OK, it moved on"}</span>}
                  {(chips[d.d] ?? []).map((c, j) => (
                    <span key={j} className={`${chipBox(c.kind, c.ok)} max-w-full text-[14px]! whitespace-normal!`} title={c.title}>
                      {c.code !== undefined && <em className={`${chipCode(c.kind, c.ok)} text-[13px]!`}><WithGlyph text={c.code} /></em>}<WithGlyph text={c.text} />
                    </span>
                  ))}
                </div>
              </li>
            ))}
          </ol>
          <p className={`m-0 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[15px] font-extrabold ${MUTED} [&_i]:inline-block [&_i]:size-2.5 [&_i]:rounded-full [&>span]:inline-flex [&>span]:items-center [&>span]:gap-[5px]`}>
            <span><i style={{ background: SUBJECT_COLOURS.maths }} />Maths {fmtMins(mins[0])}</span>
            <span><i style={{ background: SUBJECT_COLOURS.english }} />English {fmtMins(mins[1])}</span>
            {!live && <span><i style={{ background: SUBJECT_COLOURS.gat }} />GAT {fmtMins(mins[2])}</span>}
            <span className="font-bold">{MIXES[pl.mix].name} mix</span>
          </p>
          <p className={C_SMALL}><b className="text-ns-ink">Next week:</b> {w.next[1] > w.next[0] ? planRange(w.next[0], w.next[1], seq) : live ? "review" : "review and the second readiness check"}.</p>
          <div className="flex flex-wrap gap-2 [&>*]:flex-1">
            <button className={cBtn("g")} type="button" onClick={edit}>Change my days</button>
            <button className={cBtn("g")} type="button" onClick={() => setHow(true)}>How it's made</button>
          </div>
        </CCard>
        <Focus x={x} p={p} w={w} go={go} compact />
      </CompactPage>
    </PageFrame>
  );

  return (
    <PageFrame layer="pageL" label="Plan">
      <div className="absolute inset-0">
        <div className="absolute left-10 top-[28px] flex w-[760px] flex-col gap-1">
          <h1 className={`${PAGE_TITLE} text-[36px]!`}>This week's plan</h1>
          <p className={`m-0 max-w-[60ch] text-[16px] ${MUTED}`}>{planIntro}</p>
        </div>
        {say && (
          /* the hornbill's speech bubble (the prototype said these lines from the rail) */
          <div className={BIRD} style={{ position: "absolute", left: 820, top: 34, width: 420 }}>
            {bird && <HornbillPortrait stage={stage} size={56} mood="happy" />}
            <span className={bird ? SBUB : NOTE} role="status">{say}</span>
          </div>
        )}

        {/* countdown and pace */}
        <div className={`${CARD} left-10 top-[150px] h-[140px] w-[760px] flex-row! items-stretch gap-[18px] px-5 py-4`} data-tile="sea">
          <div className="flex w-[180px] flex-none flex-col gap-[2px] border-r-2 border-dashed border-[#f1e4c6] pr-3.5">
            <span className={EYE}>Selection test</span>
            <b className={`text-[40px] font-semibold leading-none tracking-[-0.02em] text-ns-ink ${DISPLAY}`}>{t.weeks}<small className={`block text-[15px] ${MUTED}`}> weeks to go</small></b>
            <span className={`m-0 text-[13px] ${MUTED}`}>{t.guess ? "Not sure yet, so April 2027" : t.label + " · change in Settings"}</span>
          </div>
          <div className="flex min-w-0 flex-1 flex-col justify-center gap-2.5">
            <ol className={`relative m-0 grid list-none ${marks.length === 4 ? "grid-cols-4" : "grid-cols-5"} p-0 before:absolute before:left-[7px] before:right-[7px] before:top-[6px] before:h-1 before:rounded-[4px] before:bg-[#f1e4c6] before:content-['']`}>
              {marks.map((m, k) => (
                <li key={m[0]} className={`relative flex flex-col gap-px text-[13px] ${MUTED} last:items-end last:text-right`}>
                  <i className={"relative mb-1 box-border size-4 rounded-full border-[3px] " + (k === 0 ? "border-ns-dark bg-[#f2a93b]" : m[2] ? "border-ns-dark bg-ns-ink" : "border-[#2fb5a5] bg-white")} />
                  <b className="text-[13px] text-ns-ink">{m[0]}</b><span>{m[1]}</span>
                </li>
              ))}
            </ol>
            <div className="flex items-center gap-2.5">
              <span className={"flex-none justify-self-start whitespace-nowrap rounded-full border-2 px-[9px] py-[3px] text-[13px] font-black " + PACE_PILL[back ? "ip" : p.tight ? "rr" : "pf"]}>{back ? "Lighter week" : p.tight ? "Tight" : "On track"}</span>
              <span className={SMALL}>
                {p.rem
                  ? "About " + p.perWeek + " lessons a week gets you ready. " + (back ? "This week, just " + p.planned + " more. Next week, back to " + p.perDay * p.dc + "." : "This plan has " + p.planned + "." + (p.tight ? " Add a study day to make it easier." : ""))
                  : "Every lesson is done. Keep your islands fresh with review."}
              </span>
            </div>
          </div>
        </div>

        {/* the week */}
        <div className={`${CARD} left-10 top-[306px] h-[470px] w-[760px] gap-2.5 px-5 py-4`}>
          <div className={PHEAD}>
            <h2 className={H2}>{weekTitle}</h2>
            <div>
              <span className={`${PBADGE} text-[13px] ${doneDays >= 5 ? BADGE_TONE.ok : BADGE_TONE.soft}`}>{doneDays} of {p.dc} days done</span>
              <button className={QLINK_WEEK} type="button" onClick={edit}>Change my days</button>
              <button className={QLINK_WEEK} type="button" onClick={() => setHow((h) => !h)}>How it's made</button>
            </div>
          </div>
          <div className="grid min-h-0 flex-1 grid-cols-[repeat(7,minmax(0,1fr))] gap-1.5" style={{ gridTemplateColumns: w.days.map((d) => (d.kind === "rest" || d.kind === "before" ? "minmax(0,.62fr)" : d.d === ti ? "minmax(0,1.4fr)" : "minmax(0,1fr)")).join(" ") }}>
            {w.days.map((d) => (
              <div key={d.d} className={dayBox(d.kind, d.d === ti)}>
                <div className="flex flex-wrap items-baseline gap-[5px]">
                  <b className="text-[14px] text-ns-ink">{DAY_SHORT[d.d]}</b><span className={`text-[13px] font-extrabold ${MUTED}`}>{week[d.d]!.getDate()}</span>
                  {d.d === ti && <em className="rounded-[6px] bg-[#f2a93b] px-[5px] py-px text-[13px] font-black not-italic uppercase tracking-[0.06em] text-ns-ink">Today</em>}
                </div>
                {d.kind === "rest" && <span className={DAY_NOTE}>Rest day</span>}
                {d.kind === "before" && <span className={DAY_NOTE}>Before you joined</span>}
                {d.kind === "missed" && <span className={DAY_NOTE}>{live ? "No practice. That's OK" : "Missed. That's OK, it moved on"}</span>}
                {(chips[d.d] ?? []).map((c, j) => {
                  const cls = chipBox(c.kind, c.ok);
                  if (c.code === undefined) return <span key={j} className={cls}><WithGlyph text={c.text} /></span>;
                  return <span key={j} className={cls} title={c.title}><em className={chipCode(c.kind, c.ok)}><WithGlyph text={c.code} /></em><span className="line-clamp-3"><WithGlyph text={c.text} /></span></span>;
                })}
              </div>
            ))}
          </div>
          <p className={`m-0 flex flex-wrap items-center gap-3.5 text-[13px] font-extrabold ${MUTED} [&_i]:inline-block [&_i]:size-2.5 [&_i]:rounded-full [&>span]:inline-flex [&>span]:items-center [&>span]:gap-[5px]`}>
            <span><i style={{ background: SUBJECT_COLOURS.maths }} />Maths {fmtMins(mins[0])}</span>
            <span><i style={{ background: SUBJECT_COLOURS.english }} />English {fmtMins(mins[1])}</span>
            {!live && <span><i style={{ background: SUBJECT_COLOURS.gat }} />GAT {fmtMins(mins[2])}</span>}
            <span className="ml-auto font-bold">{MIXES[pl.mix].name} mix · <button className={`${QLINK} px-2 py-[2px] text-[13px]`} type="button" onClick={edit}>change</button></span>
          </p>
          <p className={SMALL}><b className="text-ns-ink">Next week:</b> {w.next[1] > w.next[0] ? planRange(w.next[0], w.next[1], seq) : live ? "review" : "review and the second readiness check"}.</p>
        </div>

        {how && (
          <div className={`${CARD} left-10 top-[306px] z-[3] h-[470px] w-[760px] gap-2.5 px-5 py-4 shadow-[0_10px_30px_rgba(10,42,44,0.2)]`} role="dialog" aria-label="How your plan is made">
            <div className={PHEAD}><h2 className={H2}>How your plan is made</h2><button className={`cursor-pointer border-0 bg-transparent px-1.5 py-[2px] text-[26px] leading-none ${MUTED} focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-ns-ink`} type="button" aria-label="Close" onClick={() => setHow(false)}>×</button></div>
            <HowSteps mix={pl.mix} live={!!live} />
            <p className={`mb-0 mt-auto! text-[13px] ${MUTED}`}>No AI decides this. It's the same simple rules for everyone, so you can always see why something is in your plan.</p>
          </div>
        )}

        {/* today */}
        <div className={`${CARD} left-[820px] top-[150px] h-[432px] w-[420px] gap-2 px-5 py-4`}>
          <span className={EYE}>Today · {DAY_FULL[ti]} {todayDate.getDate()} {MONTHS[todayDate.getMonth()]}</span>
          {!tasks ? (
            <>
              <h2 className={`${H2} text-[20px]!`}>Rest day</h2>
              <p className={SMALL}>Nothing planned today. Your next plan day is {nextPlanDay(pl.days, ti)}. Want to do something anyway?</p>
              <div>
                <button className={kb("g")} type="button" onClick={() => go("page:practise")}>Practise</button>
                <button className={kb("g")} type="button" onClick={() => go("page:map")}>Map</button>
              </div>
            </>
          ) : (
            <TodayList tasks={tasks} go={go} />
          )}
        </div>

        <Focus x={x} p={p} w={w} go={go} />
      </div>
    </PageFrame>
  );
}

const USES_ROW = "grid min-h-[26px] grid-cols-[150px_auto_minmax(0,1fr)] items-center gap-3 rounded-[12px] border-2 border-[#efe4cc] bg-white px-3 py-1";
const GET_ROW = "relative flex flex-col gap-px pl-[26px] before:absolute before:left-0 before:top-0 before:flex before:size-[18px] before:items-center before:justify-center before:rounded-full before:bg-ns-mint-strong before:text-[13px] before:font-black before:text-white before:content-['✓']";
const DAY_NOTE = `text-[13px] font-bold ${MUTED}`;

/** One day column in the week. */
function dayBox(kind: DayKind, today: boolean): string {
  const dashed = kind === "rest" || kind === "before" ? " border-dashed" : "";
  const look = today ? "border-[3px] border-[#f2a93b] bg-[#fffdf6] shadow-[0_4px_0_#f2a93b]"
    : kind === "rest" || kind === "before" || kind === "missed" ? "border-2 border-[#efe4cc] bg-[#fbf6ea]"
    : "border-2 border-[#efe4cc] bg-white";
  return `flex min-w-0 flex-col gap-[5px] overflow-hidden rounded-[16px] px-1.5 py-2 ${look}${dashed}`;
}

/** One thing in a day: a lesson, checkpoint, Review, recheck, English lesson or Today's 5 (done ones turn green). */
function chipBox(kind: PlanChip["kind"], ok: boolean): string {
  const look = ok ? "border-[#2fb5a5] bg-[#e1f5ec] text-[#0e6b47]"
    : kind === "cp" ? "border-[#f2a93b] bg-[#fdebc8] text-ns-ink"
    : kind === "rv" ? "border-[#e2d5b8] bg-[#f3ead6] text-[#4e6667]"
    : kind === "rc" ? "border-ns-dark bg-ns-ink text-[#fffaf0]"
    : kind === "en" ? "border-[#eba48f] bg-[#fbe9e3] text-ns-ink"
    : kind === "pt5" ? "border-[#e7c38a] bg-[#fbf0dc] text-[#8a5a10]"
    : "border-[#9bdccf] bg-[#e3f2f3] text-ns-ink";
  const nowrap = kind === "pt5" ? " whitespace-nowrap" : ""; /* rv wraps: "Mixed review" is too long for one line at 13px */
  return `block flex-none rounded-[10px] border-2 px-1.5 py-1 text-[13px] font-extrabold leading-[1.25] ${look}${nowrap}`;
}

/** The small code line on top of a lesson chip (N3 · L4). */
function chipCode(kind: PlanChip["kind"], ok: boolean): string {
  const colour = ok ? "text-[#0e6b47]" : kind === "cp" ? "text-[#8a5a10]" : kind === "en" ? "text-[#b4513a]" : "text-[#1b7f88]";
  return `block whitespace-nowrap text-[13px] font-black not-italic uppercase tracking-[0.04em] ${colour}`;
}

function SplitBar({ split }: { split: readonly [number, number, number] }) {
  return (
    <span className="flex h-[7px] gap-[2px] overflow-hidden rounded-[4px] [&>i]:block" aria-hidden>
      <i style={{ flex: split[0], background: SUBJECT_COLOURS.maths }} />
      <i style={{ flex: split[1], background: SUBJECT_COLOURS.english }} />
      <i style={{ flex: split[2], background: SUBJECT_COLOURS.gat }} />
    </span>
  );
}

/** The rules behind the plan, as numbered steps ("How it's made"). */
function HowSteps({ mix, className = "text-[15px]", live = false }: { mix: Mix; className?: string; live?: boolean }) {
  if (live) return (
    <ol className={`m-0 flex flex-col gap-[9px] pl-[22px] text-ns-ink [&_b]:font-black ${className}`}>
      <li><b>Count the weeks.</b> From today to your test, minus the last 2 weeks, which are kept for review.</li>
      <li><b>Share out the lessons.</b> Every lesson and checkpoint left, split across your study days in the order your course opens them.</li>
      <li><b>Review first.</b> When questions are due they go at the top of the day, up to 5 a day.</li>
      <li><b>English.</b> English lessons go on {MIXES[mix].en} of your study days, spread out (your mix: {MIXES[mix].name}).</li>
      <li><b>No catching up.</b> The plan always starts from where you are today. Missed days are never piled on top.</li>
    </ol>
  );
  return (
    <ol className={`m-0 flex flex-col gap-[9px] pl-[22px] text-ns-ink [&_b]:font-black ${className}`}>
      <li><b>Count the weeks.</b> From today to your test, minus the last 2 weeks, which are kept for mixed review and a second readiness check.</li>
      <li><b>Share out the lessons.</b> Every lesson and checkpoint left, split across your study days in map order.</li>
      <li><b>Review every study day.</b> Up to 5 questions a day, oldest first.</li>
      <li><b>Weak topics first.</b> Your 3 lowest readiness topics get an extra practice day when you reach them.</li>
      <li><b>Rechecks</b> are added 2 weeks after you finish a lesson's practice paper.</li>
      <li><b>English and GAT.</b> English lessons go on {MIXES[mix].en} of your study days, spread out (your mix: {MIXES[mix].name}). Today's 5 pattern puzzles go on every study day.</li>
      <li><b>Mixed review</b> on your last study day of the week.</li>
      <li><b>Updates every Monday</b>, and sooner if you miss a few days. Missed days are never piled on top.</li>
    </ol>
  );
}

function nextPlanDay(days: boolean[], ti: number): string {
  for (let d = ti + 1; d < 7; d++) if (days[d]) return DAY_FULL[d]!;
  return "Monday";
}

const DONE = "text-[13px] font-black text-[#0e6b47]";

/** Audit F-010 (2 Dec 2026): only the first open task's button is gold (`main`); every other one is the white pill. */
function ActButton({ act, go, compact, main }: { act: PlanAct | null; go: (t: string) => void; compact?: boolean; main?: boolean }) {
  const size = compact ? "min-h-11 whitespace-nowrap px-3 py-2 text-[14px] border-b-4" : KB_SM;
  if (!act || act.kind === "done") return <span className={DONE}>Done</span>;
  if (act.kind === "off") return <button className={kb("g", size)} type="button" disabled>{act.label}</button>;
  return <button className={kb(main && act.style === "" ? "" : "g", size)} type="button" onClick={() => go(act.target)}>{act.label}</button>;
}

function TodayList({ tasks, go, compact }: { tasks: NonNullable<ReturnType<typeof planToday>>; go: (t: string) => void; compact?: boolean }) {
  const dn = tasks.filter((x) => x.done).length, left = tasks.length - dn;
  const first = tasks.findIndex((x) => !x.done && x.act?.kind === "go");
  if (compact) return (
    <>
      <h2 className={C_H2}>{left === 0 ? "All done for today!" : left + (left === 1 ? " thing" : " things") + " left today"}</h2>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {tasks.map((x, k) => (
          <li key={k} className={"grid grid-cols-[34px_minmax(0,1fr)] items-center gap-x-2.5 gap-y-1.5 rounded-[12px] border-2 border-[#efe4cc] px-2.5 py-2 [&>:nth-child(3)]:col-start-2 [&>:nth-child(3)]:justify-self-start " + (x.done ? "bg-[#f6fbf8]" : "bg-white")}>
            <span className={"flex size-[34px] items-center justify-center rounded-full text-[16px] font-black " + (x.done ? "bg-ns-mint-strong text-white" : "bg-[#f3ead6] text-ns-ink")} aria-hidden>{x.done ? <CheckIcon /> : <GlyphIcon g={x.ic} />}</span>
            <div className="flex min-w-0 flex-col">
              <b className={"text-[16px] leading-tight " + (x.done ? "text-[#4e6667] line-through decoration-[#9bdccf]" : "text-ns-ink")}>{x.title}</b>
              <span className={`m-0 text-[14px] ${MUTED}`}>{x.sub}</span>
            </div>
            {x.done ? <span className={DONE}>Done</span> : <ActButton act={x.act} go={go} compact main={k === first} />}
          </li>
        ))}
      </ul>
    </>
  );
  return (
    <>
      <h2 className={`${H2} text-[20px]!`}>{left === 0 ? "All done for today!" : left + (left === 1 ? " thing" : " things") + " left today"}</h2>
      <ul className="m-0 flex min-h-0 list-none flex-col gap-1 overflow-y-auto p-0">
        {tasks.map((x, k) => (
          <li key={k} className={"grid grid-cols-[30px_minmax(0,1fr)_auto] items-center gap-2.5 rounded-[12px] border-2 border-[#efe4cc] px-2.5 py-[3px] transition-[transform,translate,box-shadow] duration-150 ease-[ease] hover:-translate-y-[2px] hover:shadow-[0_4px_0_#efe4cc] motion-reduce:transition-none " + (x.done ? "bg-[#f6fbf8]" : "bg-white")}>
            <span className={"flex size-[30px] items-center justify-center rounded-full text-[15px] font-black " + (x.done ? "bg-ns-mint-strong text-white" : "bg-[#f3ead6] text-ns-ink")} aria-hidden>{x.done ? <CheckIcon /> : <GlyphIcon g={x.ic} />}</span>
            <div className="flex min-w-0 flex-col">
              <b className={"truncate text-[14px] " + (x.done ? "text-[#4e6667] line-through decoration-[#9bdccf]" : "text-ns-ink")}>{x.title}</b>
              <span className={`m-0 truncate text-[13px] ${MUTED}`}>{x.sub}</span>
            </div>
            {x.done ? <span className={DONE}>Done</span> : <ActButton act={x.act} go={go} main={k === first} />}
          </li>
        ))}
      </ul>
    </>
  );
}

function Focus({ x, p, w, go, compact }: { x: PlanInput; p: ReturnType<typeof planPace>; w: ReturnType<typeof planWeek>; go: (t: string) => void; compact?: boolean }) {
  const rd = x.readiness;
  /* the plan follows the course order; the readiness report is its own page */
  if (x.live) {
    const text = "It shows which maths topics need the most work, and where to start.";
    return compact ? (
      <CCard label="Readiness check">
        <h2 className={C_H2}>Readiness check</h2>
        <p className={C_SMALL}>{text}</p>
        <button className={cBtn("g", true)} type="button" onClick={() => go("readiness")}>Open the readiness check</button>
      </CCard>
    ) : (
      <div className={`${CARD} left-[820px] top-[596px] h-[180px] w-[420px] gap-1 px-5 pb-4 pt-3`}>
        <h2 className={H2}>Readiness check</h2>
        <p className={SMALL}>{text}</p>
        <button className={kb("g", KB_MD, "mt-auto self-start")} type="button" onClick={() => go("readiness")}>Open the readiness check</button>
      </div>
    );
  }
  if (compact) {
    const started = rd.state === "progress";
    return (
      <CCard label="Focus topics">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className={C_H2}>Focus topics</h2>{rd.state === "done" && rd.recs ? <span className={`${PBADGE} text-[13px] ${BADGE_TONE.soft}`}>From your readiness check</span> : rd.state === "short" ? <span className={`${PBADGE} text-[13px] ${BADGE_TONE.soft}`}>From the short check</span> : null}</div>
        {rd.state !== "done" || !rd.recs ? (
          <>
            <p className={C_SMALL}>{started ? "You started the readiness check. Finish it and the plan puts your weakest topics first." : rd.state === "short" ? `Rough band from the short check: ${rd.band}. It has no topics, so take the full check and the plan puts your weakest topics first.` : "Take the readiness check and the plan puts your weakest topics first. It works without it, but it can't pick your focus topics yet."}</p>
            <button className={cBtn("g", true)} type="button" onClick={() => go("readiness")}>{started ? "Resume the check" : rd.state === "short" ? "Take the full check" : "Take the readiness check"}</button>
          </>
        ) : (
          <ol className="m-0 flex list-none flex-col gap-2 p-0">
            {rd.recs.map((r) => (
              <li key={r.code + r.title} className="grid grid-cols-[40px_minmax(0,1fr)] items-start gap-2">
                <span className="rounded-[8px] border-2 border-ns-dark bg-[#ff9f7a] py-px text-center text-[13px] font-black text-[#4a1b08]">{r.code}</span>
                <div className="flex min-w-0 flex-col">
                  <b className="text-[16px] text-ns-ink">{r.title} · {r.got}/{r.max}</b>
                  <span className={C_SMALL}>{planReason(r.pct)}</span>
                  <em className="text-[14px] font-extrabold not-italic text-[#1b7f88]">{focusWhere(x, p, w, r)}</em>
                </div>
              </li>
            ))}
          </ol>
        )}
      </CCard>
    );
  }
  const card = `${CARD} left-[820px] top-[596px] h-[180px] w-[420px] gap-1 px-5 pb-2.5 pt-3`;
  if (rd.state !== "done" || !rd.recs) {
    const started = rd.state === "progress";
    return (
      <div className={card}>
        <div className={PHEAD}><h2 className={H2}>Focus topics</h2>{rd.state === "short" && <span className={`${PBADGE} text-[13px] ${BADGE_TONE.soft}`}>From the short check</span>}</div>
        <p className={SMALL}>{started ? "You started the readiness check. Finish it and the plan puts your weakest topics first." : rd.state === "short" ? `Rough band from the short check: ${rd.band}. It has no topics, so take the full check and the plan puts your weakest topics first.` : "Take the readiness check and the plan puts your weakest topics first. It works without it, but it can't pick your focus topics yet."}</p>
        <button className={kb("g", KB_MD, "mt-auto self-start")} type="button" onClick={() => go("readiness")}>{started ? "Resume the check" : rd.state === "short" ? "Take the full check" : "Take the readiness check"}</button>
      </div>
    );
  }
  return (
    <div className={card}>
      <div className={PHEAD}><h2 className={H2}>Focus topics</h2><span className={`${PBADGE} text-[13px] ${BADGE_TONE.soft}`}>From your readiness check</span></div>
      <ol className="m-0 flex min-h-0 flex-1 list-none flex-col gap-1 overflow-y-auto p-0">
        {rd.recs.map((r) => (
          <li key={r.code + r.title} className="grid grid-cols-[36px_minmax(0,1fr)] items-start gap-2">
            <span className="rounded-[8px] border-2 border-ns-dark bg-[#ff9f7a] py-px text-center text-[13px] font-black text-[#4a1b08]">{r.code}</span>
            <div className="flex min-w-0 flex-col">
              <b className="text-[13px] text-ns-ink">{r.title} · {r.got}/{r.max}</b>
              <span className={`m-0 truncate text-[13px] leading-[1.3] ${MUTED}`}>{planReason(r.pct)}</span>
              <em className="text-[13px] font-extrabold not-italic text-[#1b7f88]">{focusWhere(x, p, w, r)}</em>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
