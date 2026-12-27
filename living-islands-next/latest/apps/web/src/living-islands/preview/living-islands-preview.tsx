"use client";

/* Preview of Living Islands with sample data, like /beta-kit/<key>.
 * In the app this can live at /living-islands (a client page that renders <LivingIslandsPreview />). */
import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { stageForLevel } from "../art/hornbill-art";
import { Rail } from "../components/rail";
import { BottomBar, TopBar } from "../components/app-bars";
import { STAGE_INFO } from "../art/hornbill-art";
import { ISLANDS, MODULES, RULES } from "../course";
import { audioContext, musicStore, playWhoosh, setAudioSwitches, setMusic, soundsStore, useMusicSetting, useSoundsSetting, type TrackKey } from "../lib/audio";
import { playSfx } from "../lib/sfx";
import { buildMap } from "../map-builder";
import { sampleSource } from "../content/sample-course";
import { sampleMixed } from "../screens/review/review-data";
import { sampleMap, sampleProgress } from "../sample-data";
import { SubjectMap, type SessionLogs, type SubjectMapHandle } from "../screens/subject-map";
import { LayerHiddenContext } from "../screens/compact-layer";
import { FinalContext } from "../screens/misc/stage-layer";
import { logSpaced, type MasteryLog } from "../screens/review/mastery";
import type { HomeState, MapProgress, RegionHud, Subject } from "../types";
import { DemoPanel, type DemoCommand } from "./demo-menu";
import { PreviewBar } from "./preview-bar";
import { chestStore } from "../lib/words";
import { essayStore } from "../screens/english/essay-store";
import { MePage } from "../screens/pages/me-page";
import { PlanPage } from "../screens/pages/plan-page";
import { PractisePage } from "../screens/pages/practise-page";
import type { PageKey } from "../screens/pages/types";
import type { RailKey } from "../components/rail";
import { ScaledStage } from "../components/page-frame";
/* perf P-03: the heavy layers load when they open (React.lazy + Suspense, see ./lazy-layers.tsx) */
import { FamilyApplication, FamilyTutoring, MentorsPage, GatScreen, MiscDemoLayer, MocksLayer, ParentDashboard, ParentView, SharedLinksPage, SignupFlow, TutorDashboard, EssayMonitor } from "./lazy-layers";
import { EnglishLayer, ENGLISH_XP_PER_MARK } from "../screens/english/english-layer";
import { WordsLayer } from "../screens/english/words-layer";
import { StreakPage } from "../screens/pages/streak-page";
import { QuestsPage } from "../screens/pages/quests-page";
import { TryAgainPage } from "../screens/review/try-again-page";
import { ReviewSession } from "../screens/review/review-session";
import { RecheckQuiz } from "../screens/review/recheck-quiz";
import { emptyLog, recordRecheck, type RecheckRecords, type TryAgainLog } from "../screens/review/retry-rules";
import { FirstVisit, ReadinessCheck, TestLook } from "../screens/start";
import { checkStatus, readinessStore, useReadiness } from "../screens/start/readiness-store";
import { planFromWelcome, startUpNext, type ReadyFeel } from "../screens/start/welcome-rules";
import { welcomeStore } from "../screens/start/welcome-store";
import { ShortCheck } from "../screens/start/short-check-flow";
import { shortCheckStore } from "../screens/start/short-check-store";
import { sampleShortAnswers } from "../screens/start/short-check";
import type { SignupStart } from "../screens/signup/signup-flow";
import type { ParentScreen } from "../screens/parent/parent-view";
import { ReportSheet, ReportsPage, SAMPLE_REPORTS, toReportRow, sampleQuestionTitle, type QuestionReport } from "../screens/misc/report";
import type { MiscDemo } from "../screens/misc/misc-demo-list";
import { parseMock, type MockOpen } from "../screens/mocks/mock-cards";
import { DeviceContext, LiteContext, PHONE_MAX, deviceAsksForLite, isCompact, useMeasuredDevice } from "../lib/viewport";
import { SAMPLE_QUESTS } from "../screens/pages/quests-page";
import { WARDROBE } from "../screens/pages/me/data";
import { familyStore, useFamilySelector } from "../screens/signup/signup-store";
import { isLadderRow, ladderLaterSample, ladderLeft, ladderToday } from "../screens/review/spaced-ladder";
import { dayOf, now, today } from "../lib/dates";
import { codeOf, samplePool, siblingFor } from "../screens/review/review-data";
import { TryAgainCountsContext, daysToTest, emptySession, playerFor, questsDone, questsWith, studentStore, trackLabel, tryAgainCounts, useStudent, type Session } from "../student-store";
import { GAT_DAILY_NAME } from "../lib/gat-curriculum";
import { LayerShell, LeaveAsk, useEscapeBack } from "./layer-shell";
import { ROUTED, headOf } from "./routes";
import type { FamilyView } from "../screens/tutoring/family-tutoring";
import type { TutorView } from "../screens/tutoring/tutor-dashboard";
import type { MonitorView } from "../screens/essay-review/essay-monitor"; // 16 Dec 2026
import { tutoringStore } from "../screens/tutoring/tutoring-data";
import { planGate, planStore, usePlanKind, usePlanLock } from "../billing/plan-store";
import type { LockReason } from "../billing/plan-rules";
import { LockSheet, ParentNameContext } from "../components/plan-lock";
import { EXTRAS } from "./extra";
import { applicationStore, type ApplicationDemo } from "../screens/application/application-store";
import type { BillingView } from "../screens/signup/parent-billing";
import { useLeagueEarn } from "../screens/league/use-league-earn";
import { leagueStore } from "../screens/league/league-store";
import type { WeekResult } from "../screens/league/league-rules";
import { GroupPage } from "../screens/group/group-page";
import { groupStore, myStatus as groupStatus, useGroupWork } from "../screens/group/group-store";
import { MusicIcon } from "../components/icons";
import { LookContext, STUDY_LOOK, WORLD_LOOK } from "../lib/look";
import { liveHref, type LiveLearner } from "../live/live-learner";
import { newPlayer } from "../sample-player";
import { useThemeMode } from "../lib/theme-mode";

/* phase 35: full-screen layers that are study screens (look.css data-ui="study"); GAT, English and words decide per
   screen inside their own layer, because they hold both maps (world) and lessons (study) */
const STUDY_LAYERS = new Set(["review", "recheck", "readiness", "test-look", "mock", "report"]);

/** Full-screen layers drawn over the main area (each brings its own look). */
type Overlay =
  | { kind: "gat"; view: "home" | "guide" | "spot" | "daily" | "lesson" | "drill" | "mintro" | "mock" | "results"; arg?: string }
  | { kind: "review"; mode: "review" | "mixed" }
  | { kind: "recheck"; demo?: "pass" | "fail" }
  | { kind: "first-visit"; name?: string; track?: "sec1" | "sec3"; parent?: string; linked?: boolean; demo?: boolean }
  /** short: came from the short public check (phase 21), so the end of sign-up shows its rough band */
  | { kind: "signup"; start: SignupStart; lang?: "en" | "id"; n: number; short?: boolean }
  | { kind: "readiness"; check: "first" | "final"; sample?: boolean; locked?: boolean }
  /** 4 Dec 2026: "See what the test looks like", the first card for a student who has never seen it */
  | { kind: "test-look" }
  /** phase 21: the short public maths check, before sign-up */
  | { kind: "short-check"; n: number }
  | { kind: "parent"; view: ParentScreen; lang?: "en" | "id"; reportKind?: string; gone?: string }
  | { kind: "report"; questionKey: string }
  | { kind: "misc"; demo: MiscDemo }
  | { kind: "english"; start: string; n: number }
  | { kind: "words"; start: "words" | "words-review" | "board"; n: number }
  /** phase 18: the full mocks (maths, English Paper 1, essay checkpoint) */
  | { kind: "mock"; open: MockOpen; n: number }
  /** phase 21: the family's Tutoring page and the tutor's dashboard (brand look) */
  | { kind: "tutoring"; side: "family"; view: FamilyView; lang?: "en" | "id"; n: number }
  | { kind: "tutoring"; side: "tutor"; view: TutorView; n: number }
  /** 4 Dec 2026: the public mentor page */
  | { kind: "mentors"; open?: string; n: number }
  /** 16 Dec 2026: the essay feedback monitor (admin) */
  | { kind: "essay-monitor"; view: MonitorView; n: number }
  /** 4 Dec 2026: the parent's application helper */
  | { kind: "application"; lang?: "en" | "id"; n: number }
  /** phase 43: the screens listed in ./extra */
  | { kind: "extra"; id: string; arg?: string; arg2?: string; n: number }
  /** phase 21: the parent dashboard opened on a billing page */
  | { kind: "billing"; view: BillingView; n: number; focus?: "group" };

/** A-11: the spoken name of a full-screen layer ("Lesson, dialog" rather than "Full screen, dialog"). */
function layerTitle(o: Overlay): string {
  switch (o.kind) {
    case "gat": return { home: "GAT patterns", guide: "GAT pattern guide", spot: "Spot the pattern", daily: "Daily GAT puzzle", lesson: "GAT lesson", drill: "GAT drill", mintro: "GAT mock", mock: "GAT mock", results: "GAT mock results" }[o.view];
    case "review": return o.mode === "mixed" ? "Mixed review" : "Review";
    case "recheck": return "Recheck quiz";
    case "first-visit": return "Meet your hornbill";
    case "signup": return o.lang === "id" ? "Daftar ke NextScholar" : "Sign up to NextScholar";
    case "readiness": return o.check === "final" ? "Final readiness check" : "Readiness check";
    case "test-look": return "What the test looks like";
    case "short-check": return "Short maths check";
    case "parent": return o.lang === "id" ? "Dasbor orang tua" : "Parent dashboard";
    case "report": return "Report a problem with this question";
    case "misc": return o.demo.kind === "celebrate" ? "Celebration" : o.demo.kind === "interest" ? "NextScholar interest page" : o.demo.kind === "brand" ? "Brand options" : "App message";
    case "english": {
      const what = o.start.split(":")[0];
      return what === "english-practice" ? "English practice" : what === "english-checkpoint" ? "English checkpoint" : what === "english-essay" ? "Essay practice" : what === "english-lesson" ? "English lesson" : "English";
    }
    case "words": return o.start === "board" ? "Harbour board" : o.start === "words-review" ? "Word review" : "Word chest";
    case "mock": return o.open.kind === "maths" ? "Maths mock" : o.open.kind === "english" ? "English Paper 1 mock" : "Essay mock";
    case "tutoring": return o.side === "tutor" ? "Tutor dashboard" : o.lang === "id" ? "Les privat" : "Tutoring";
    case "billing": return "Plan and billing";
    case "mentors": return "Mentors";
    case "essay-monitor": return "Essay feedback monitor";
    case "application": return "Application helper";
    case "extra": return EXTRAS[o.id]?.title ?? "";
  }
}

/* A target the preview has no screen for (routes.ts lists every one it handles; routes.test.ts checks the screens). */
function notInPreview(target: string): string {
  return `That button (${target.split(":")[0]}) has no screen in the preview.`;
}

/** The snapshot plus phase 18 mixed "Practise again" papers. */
const SOURCE = { ...sampleSource, mixed: sampleMixed };
/** A new student's English: on E0 lesson 1, no words met yet, nothing on the harbour board done (QA T2-08). */
const FRESH_ENGLISH: MapProgress["english"] = { ...sampleProgress.english, module: 0, lesson: 1, done: [], wordsMet: 0, wordsDue: 0, board: sampleProgress.english.board.map((b) => ({ ...b, done: false })) };
const TRACK: Record<Subject, TrackKey> = { english: "english", maths: "maths", patterns: "patterns" };

/** Apply one Demo menu progress button. Returns the new progress and a line saying what happened. */
function step(p: MapProgress, c: DemoCommand): [MapProgress, string] {
  if (c.kind === "maths") {
    const m = p.maths, isl = ISLANDS[m.island], n = isl?.lessons.length ?? 0;
    if (c.step === "reset") return [{ ...p, maths: sampleProgress.maths }, "Maths is back to the sample: Island 3, lesson 4 of 6."];
    if (c.step === "level2") return [{ ...p, maths: { island: 10, lessonsDone: 0 } }, "Level 1 done. Now on Island 11, the first Level 2 island."];
    if (c.step === "singapore") return [{ ...p, maths: { island: ISLANDS.length, lessonsDone: 0 } }, "All 19 islands done. The hornbill is in Singapore."];
    if (!isl) return [p, "Every island is done already. Try Back to the sample."];
    if (c.step === "lesson") return m.lessonsDone >= n ? [p, `All ${n} lessons are done here. Pass the checkpoint to sail on.`] : [{ ...p, maths: { ...m, lessonsDone: m.lessonsDone + 1 } }, `Lesson ${m.lessonsDone + 1} of ${n} done on Island ${isl.n}.`];
    if (c.step === "allLessons") return [{ ...p, maths: { ...m, lessonsDone: n } }, `All lessons done on Island ${isl.n}. The checkpoint is open.`];
    return [{ ...p, maths: { island: m.island + 1, lessonsDone: 0 } }, `Island ${isl.n} checkpoint passed. ${m.island + 1 < ISLANDS.length ? `Now on Island ${isl.n + 1}.` : "Singapore reached!"}`];
  }
  if (c.kind === "english") {
    const e = p.english, mod = MODULES[e.module]!;
    if (c.step === "reset") return [{ ...p, english: sampleProgress.english }, "English is back to the sample: E1, lesson 1."];
    if (e.lesson < mod.lessons) return [{ ...p, english: { ...e, lesson: e.lesson + 1 } }, `${mod.code} lesson ${e.lesson} done. On lesson ${e.lesson + 1} of ${mod.lessons}.`];
    const done = [...new Set([...e.done, e.module])];
    const next = MODULES.findIndex((m, i) => !m.soon && !done.includes(i));
    if (next < 0) return [{ ...p, english: { ...e, done } }, `${mod.code} done. Every stop is finished.`];
    return [{ ...p, english: { ...e, done, module: next, lesson: 1 } }, `${mod.code} done. The hornbill moves to ${MODULES[next]!.code} ${MODULES[next]!.title}.`];
  }
  if (c.kind === "gat") {
    const g = p.gat;
    if (c.step === "reset") return [{ ...p, gat: sampleProgress.gat }, "GAT is back to the sample: 5 of 9 lessons learned."];
    if (c.step === "daily") return [{ ...p, gat: { ...g, dailyDone: !g.dailyDone } }, g.dailyDone ? "Today's 5 not done yet." : "Today's 5 done."];
    const next = RULES.find((r) => !g.practised.includes(r.id));
    return next ? [{ ...p, gat: { ...g, practised: [...g.practised, next.id] } }, `Learned ${next.name}.`] : [p, "Every lesson is learned already."];
  }
  return [p, ""];
}


/** Laptop: each layer's stage sits at the top of the main area, and below it the wrapper shows the colour of the
 *  layer's own bottom edge, so a layer always fills the main area at any panel size (QA T4-01, T1-07). */
/** Website-look layers (parent, sign-up, tutoring, billing, public pages). On laptop they hide the student rail, so a
 *  parent never sees XP, streak or level beside their page (audit V-05). */
function isBrandLayer(o: Overlay | null): boolean {
  return !!o && (o.kind === "signup" || o.kind === "parent" || o.kind === "tutoring" || o.kind === "mentors" || o.kind === "essay-monitor" || o.kind === "application" || (o.kind === "extra" && !!EXTRAS[o.id]?.brand) || o.kind === "billing" || o.kind === "short-check" || (o.kind === "misc" && o.demo.kind === "interest"));
}
function backdrop(o: Overlay): { band: string; base?: string } {
  /* layers with a see-through dimmer (celebrations, the report sheet): the stage gets a light base, and the band shows
     the same dimmer over that base, so both read as one colour */
  if (o.kind === "misc" && o.demo.kind === "celebrate") return { band: "bg-[#718484]", base: "bg-[#eef2ee]" };
  if (o.kind === "report") return { band: "bg-[#93a2a0]", base: "bg-[#eef2ee]" };
  if (isBrandLayer(o)) return { band: "bg-[#fbfaf7]" };
  if (o.kind === "misc" && o.demo.kind === "brand") return { band: "bg-[#f4eedf]" };
  return { band: "bg-[#fffaf0]" };
}

/** Live mode (2 Dec 2026): pass `live` (built by liveFromApi from William's API) to start from a real student instead
 *  of the sample: their name and track, where they are on the maths islands and their Try again counts. Lessons,
 *  practice and checkpoints then open the real pages; the Demo menu and the preview frame are hidden. Areas the API
 *  doesn't have yet (English position, GAT, streak, league, parent, billing) start fresh rather than showing sample
 *  numbers. Render it in the browser only (the stores are module-level, audit F-024). */
export function LivingIslandsPreview({ live }: { live?: LiveLearner } = {}) {
  useThemeMode(); // dark mode: keeps <html data-theme> right on every screen (lib/theme-mode.ts)
  useState(() => { if (live) { studentStore.startLive({ firstName: live.firstName, fullName: live.fullName, track: live.track }); applicationStore.demo("fresh"); } return 0; });
  const student = useStudent();
  /* phase 21: the family's plan (the sample is on the full plan); a locked button opens planStore.lock.
     Two selectors, so a worked solution used on the free plan doesn't re-render the shell (audit F-12). */
  const planKind = usePlanKind(), planLock = usePlanLock();
  const [subject, setSubject] = useState<Subject>(sampleMap.current);
  const music = useMusicSetting();
  /* the Sounds switch lives in lib/audio.ts (soundsStore) so Settings, the Demo menu and the music button share it */
  const sounds = useSoundsSetting();
  const [progress, setProgress] = useState<MapProgress>(() => (live ? { maths: live.maths, english: FRESH_ENGLISH, gat: { practised: [], dailyDone: false } } : sampleProgress));
  const [level, setLevel] = useState(live ? newPlayer.level : sampleMap.player.level); /* live: no level API yet, so a new student's level */
  const [goTo, setGoTo] = useState<{ subject: Subject; n: number } | undefined>();
  const [note, setNote] = useState<string>();
  /* the map's imperative calls (audit F-07): open or close the current island */
  const mapRef = useRef<SubjectMapHandle>(null);
  const [islandOpen, setIslandOpen] = useState(false);
  const [learning, setLearning] = useState(false);
  const [demoCp, setDemoCp] = useState<{ pass: boolean; n: number } | undefined>();
  const [page, setPage] = useState<{ key: PageKey; tab?: string; subject?: Subject; n: number }>({ key: "map", n: 0 });
  const [openReq, setOpenReq] = useState<{ target: string; n: number } | undefined>();
  const [overlay, setOverlay] = useState<Overlay | null>(null);
  const [taLog, setTaLog] = useState<TryAgainLog>(emptyLog());
  /* this session's skill meter events (T2-04): papers, checkpoints, Try again and recheck answers */
  const [mLog, setMLog] = useState<MasteryLog>({});
  /** Update both session logs from one result (pure, so it is safe to run once for each log). */
  const updLogs = (f: (l: SessionLogs) => SessionLogs) => {
    setTaLog((t) => f({ tryAgain: t, mastery: {} }).tryAgain);
    setMLog((m) => f({ tryAgain: emptyLog(), mastery: m }).mastery);
  };
  const [rcRecords, setRcRecords] = useState<RecheckRecords>({});
  const [reports, setReports] = useState<QuestionReport[]>(SAMPLE_REPORTS);
  const [gatScore, setGatScore] = useState<number | undefined>();
  /* the first readiness check, kept with its answers while the student does other things (4 Dec 2026) */
  const check = checkStatus(useReadiness()), readinessDone = check.state === "done";
  const [seenTest, setSeenTest] = useState(false);
  const [home, setHome] = useState<HomeState>("normal");
  /* XP earned and work done in this session: added to the sample (or new) student's totals, so the rail, Me, the
     quests and the Up next card all count the same (QA T2-08, T2-10, T4-18) */
  const [xpGained, setXpGained] = useState(0);
  const [session, setSession] = useState<Session>(emptySession());
  const addXp = (n: number) => { if (n) setXpGained((x) => x + n); };
  /* phase 22: league points from right answers and skill steps up (one hook; the daily cap lives in leagueStore) */
  const earnLeague = useLeagueEarn(mLog, progress.maths);
  const did = (s: Partial<Session>) => setSession((o) => ({ answered: o.answered + (s.answered ?? 0), firstTry: o.firstTry + (s.firstTry ?? 0), lessons: o.lessons + (s.lessons ?? 0), cleared: o.cleared + (s.cleared ?? 0) }));
  /* the sample student has his parent (Rahma, from the sample sign-up); a new sign-up replaces them */
  useState(() => { familyStore.ensureSample(); return 0; });
  /* preview only: show the app in a desktop, tablet (820 x 1180) or phone (390 x 844) frame; the device the
     screens see is measured from the app box, so a real phone gets the phone layout too */
  /* "Laptop" always shows the desktop layout (the 1280 x 800 stage scaled to fit, rail, clouds), however narrow the
     preview panel is; only the Tablet and Phone frames use the compact layouts. On a real phone the preview opens
     on the Phone frame. (Fix, 3 Nov: a narrow artifact panel was measuring as "tablet" and switching laptop to
     bottom tabs and the no-cloud phone map.) */
  /* audit F-06: the first render is the same on the server and in the browser (Laptop, not full screen); the window's
     width and the #app link are read in a layout effect, before the browser paints, so nothing flashes */
  const [frame, setFrame] = useState<"desktop" | "tablet" | "phone">("desktop");
  const [appRef, measured] = useMeasuredDevice<HTMLDivElement>();
  /* Full screen (Alvaro, 5 Nov): the app fills the browser window like the real product, and the Demo menu moves into
   * a small pop-up. Opens straight away when the link ends in #app. The layout follows the window's own width. */
  const [full, setFull] = useState(!!live);
  useLayoutEffect(() => {
    if (window.innerWidth < PHONE_MAX) setFrame("phone");
    if (/^#(app|full)$/.test(window.location.hash)) setFull(true);
  }, []);
  const [demoOpen, setDemoOpen] = useState(false);
  useEffect(() => {
    if (!full) return;
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [full]);
  const enterFull = () => {
    setFull(true); setDemoOpen(false);
    try { void document.documentElement.requestFullscreen?.().catch(() => {}); } catch { /* the page may not allow it; the window view still works */ }
  };
  const exitFull = () => {
    setFull(false); setDemoOpen(false);
    try { if (document.fullscreenElement) void document.exitFullscreen().catch(() => {}); } catch { /* ignore */ }
  };
  const device = full ? measured : frame === "desktop" ? "desktop" : measured;
  const [liteOn, setLiteOn] = useState(false);
  const liteAuto = useMemo(() => deviceAsksForLite(), []);
  const liteValue = useMemo(() => ({ lite: liteOn || liteAuto, state: { on: liteOn, auto: liteAuto }, setOn: setLiteOn }), [liteOn, liteAuto]);
  const [replay, setReplay] = useState(0);
  const navigate = (key: PageKey, opts?: { tab?: string; subject?: Subject }) => {
    setPage((p) => ({ key, tab: opts?.tab, subject: opts?.subject, n: p.n + 1 }));
    if (key === "map" && opts?.subject && opts.subject !== subject) setGoTo((g) => ({ subject: opts.subject!, n: (g?.n ?? 0) + 1 }));
  };
  const toast = (t: string) => studentStore.toast(t);
  /* phase 22: the one hook every finished screen calls, so work in the app adds planks to the group's bridge */
  const groupWork = useGroupWork({ addXp, toast });
  /** The island you are on and its next lesson, for buttons that only say "lesson" or "practise". */
  const hereTarget = (kind: "lesson" | "retry" | "checkpoint" | "island"): string => {
    const isl = ISLANDS[progress.maths.island];
    if (!isl) return "final-check";
    if (kind === "island") return `island:${isl.key}`;
    if (kind === "checkpoint" || progress.maths.lessonsDone >= isl.lessons.length) return `checkpoint:${isl.key}`;
    return `${kind}:${isl.key}:${progress.maths.lessonsDone}`;
  };
  const parentName = () => familyStore.get().parent?.name ?? "your parent";

  /* every button that leaves its own screen comes through here */
  const route = (target: string): string | void => {
    const [what, arg, arg2] = target.split(":");
    /* phase 21: anything the free plan locks (lessons after Lesson 1, checkpoints) opens the "full plan" sheet */
    if (planGate(target)) return;
    if (what && EXTRAS[what]) { setOverlay((o) => ({ kind: "extra", id: what, arg, arg2, n: (o?.kind === "extra" ? o.n : 0) + 1 })); return; }
    switch (what) {
      case "billing": setOverlay((o) => ({ kind: "billing", view: (arg ?? "home") as BillingView, n: (o?.kind === "billing" ? o.n : 0) + 1 })); return;
      /* phase 22: the Group page ("group", "group:join", "group:create", "group:how") and the parent's Group card */
      case "group": setOverlay(null); navigate("group", arg ? { tab: arg } : undefined); return;
      case "parent-group": setOverlay((o) => ({ kind: "billing", view: "home", focus: "group", n: (o?.kind === "billing" ? o.n : 0) + 1 })); return;
      case "locked": setOverlay(null); planStore.showLock((arg ?? "tutor") as LockReason); return;
      case "map": setOverlay(null); navigate("map"); return;
      case "words": case "words-review": case "board": setOverlay((o) => ({ kind: "words", start: what, n: (o && o.kind === "words" ? o.n : 0) + 1 })); return;
      case "streak": case "quests": setOverlay(null); navigate(what); return;
      case "progress": setOverlay(null); navigate("me", { tab: "progress" }); return;
      case "plan": setOverlay(null); navigate("plan"); return;
      /* bare words (quests, Up next, 404): the lesson you are on, or the Practise page (QA T1-01: these used to loop) */
      case "lesson": case "notes": case "checkpoint": case "island":
        setOverlay(null);
        if (!arg) { const t = hereTarget(what === "notes" ? "lesson" : what); return t === "final-check" ? route(t) : pageAction(t); }
        return pageAction(target);
      case "practise":
        setOverlay(null);
        if (!arg) { navigate("practise", { subject: "maths" }); return; }
        return pageAction(target);
      case "retry": if (!arg) return; setOverlay(null); return pageAction(target); /* bare: the error screen's Try again shows its own line */
      case "new-session": setOverlay(null); return pageAction(hereTarget("retry"));
      case "warm-up": setOverlay(null); return pageAction(hereTarget("island"));
      case "checkpoint-answers": setOverlay(null); return pageAction(hereTarget("checkpoint"));
      case "wear": {
        const w = WARDROBE.find((x) => x.key === arg);
        if (!w) return;
        if (w.unlockLevel && level < w.unlockLevel) setLevel(w.unlockLevel);
        studentStore.setOutfit(w.key as never);
        setOverlay(null); navigate("me");
        toast(`${student.profile.hornbillName} is wearing the ${w.name.toLowerCase()}.`);
        return;
      }
      case "share-parent": toast(`Sent to ${parentName()}. They see your progress, never your answers.`); return;
      case "sign-in": toast("In the preview you're already signed in."); return;
      case "celebrate": if (arg === "streak") setOverlay({ kind: "misc", demo: { kind: "celebrate", what: "streak" } }); return;
      case "english-lesson": case "english-practice": case "english-checkpoint": case "english-essay": setOverlay((o) => ({ kind: "english", start: target, n: (o && o.kind === "english" ? o.n : 0) + 1 })); return;
      case "gat-home": case "rules": setOverlay({ kind: "gat", view: "home" }); return;
      case "gat-guide": setOverlay({ kind: "gat", view: "guide" }); return;
      case "gat-spot": setOverlay({ kind: "gat", view: "spot" }); return;
      case "gat-daily": setOverlay({ kind: "gat", view: "daily" }); return;
      case "gat-lesson": setOverlay({ kind: "gat", view: "lesson", arg }); return;
      case "gat-drill": setOverlay({ kind: "gat", view: "drill", arg }); return;
      case "gat-mock": setOverlay({ kind: "gat", view: "mintro", arg: arg === "classic" ? "classic" : "2024" }); return;
      case "mock": { const m = parseMock(target); if (m) setOverlay((o) => ({ kind: "mock", open: m, n: (o && o.kind === "mock" ? o.n : 0) + 1 })); return; }
      case "review": case "english-review": setOverlay({ kind: "review", mode: "review" }); return;
      case "mixed-review": case "all-review": case "english-mixed": setOverlay({ kind: "review", mode: "mixed" }); return;
      case "review-list": case "try-again": case "english-review-list": setOverlay(null); navigate("try-again", arg ? { tab: arg } : undefined); return;
      case "recheck": setOverlay({ kind: "recheck" }); return;
      case "test-look": setSeenTest(true); setOverlay({ kind: "test-look" }); return;
      case "readiness": setOverlay({ kind: "readiness", check: readinessDone ? "final" : "first", locked: readinessDone && progress.maths.island < ISLANDS.length }); return;
      case "final-check": setOverlay({ kind: "readiness", check: "final", locked: progress.maths.island < ISLANDS.length }); return;
      case "shared-links": setOverlay(null); navigate("shared-links"); return;
      /* the old student-led sign-up is gone (QA T3-05): a new student starts with the parent-first sign-up */
      case "first-visit": case "signup": setOverlay((o) => ({ kind: "signup", start: (what === "signup" && arg ? arg : "welcome") as SignupStart, n: (o?.kind === "signup" ? o.n : 0) + 1 })); return;
      case "question-reports": setOverlay(null); navigate("reports"); return;
      case "report": if (arg) setOverlay({ kind: "report", questionKey: arg }); return;
      case "interest": setOverlay({ kind: "misc", demo: { kind: "interest", state: "page", lang: "en" } }); return;
      /* phase 21: the short public check; "short-check:signup" carries its answers into the parent-first sign-up,
         "short-check:result" is the Demo menu's sample (answers saved, sign-up done, rough band showing) */
      case "short-check":
        if (arg === "signup" || arg === "result") {
          if (arg === "result") shortCheckStore.save(sampleShortAnswers());
          setOverlay((o) => ({ kind: "signup", start: arg === "result" ? "done" : "welcome", short: true, n: (o?.kind === "signup" ? o.n : 0) + 1 }));
        } else setOverlay((o) => ({ kind: "short-check", n: (o?.kind === "short-check" ? o.n : 0) + 1 }));
        return;
      case "sign-out": case "delete-account": return "In the preview nobody is signed in, so there is nothing to sign out of.";
      case "music": turnMusic(arg === "on" && !liteValue.lite); return; /* Me > Settings > Music */
      case "tutoring": setOverlay((o) => ({ kind: "tutoring", side: "family", view: (arg as FamilyView) || "home", n: (o?.kind === "tutoring" ? o.n : 0) + 1 })); return;
      case "tutor-dashboard": setOverlay((o) => ({ kind: "tutoring", side: "tutor", view: (arg as TutorView) || "home", n: (o?.kind === "tutoring" ? o.n : 0) + 1 })); return;
      case "essay-monitor": setOverlay((o) => ({ kind: "essay-monitor", view: (arg as MonitorView) || "overview", n: (o?.kind === "essay-monitor" ? o.n : 0) + 1 })); return;
      case "mentors": setOverlay((o) => ({ kind: "mentors", open: arg, n: (o?.kind === "mentors" ? o.n : 0) + 1 })); return;
      case "application":
        if (arg) applicationStore.demo(arg as ApplicationDemo);
        setOverlay((o) => ({ kind: "application", lang: arg2 === "id" ? "id" : undefined, n: (o?.kind === "application" ? o.n : 0) + 1 }));
        return;
      case "my-application": if (arg) applicationStore.demo(arg as ApplicationDemo); setOverlay(null); navigate("me", { tab: "application" }); return;
      case "tutors": setOverlay(null); navigate("me", { tab: "tutors" }); return;
      /* phase 22: the League (Me > League); the Demo states set the league and the parent's switch first */
      case "league": {
        if (arg && !["ask-parent", "parent"].includes(arg)) backToSample();
        if (arg === "this-week") { leagueStore.reset(); if (familyStore.get().league !== true) familyStore.setLeague(true, "en", now()); }
        else if (arg === "promoted" || arg === "building-up") { if (familyStore.get().league !== true) familyStore.setLeague(true, "en", now()); leagueStore.endWeek(arg as WeekResult); }
        else if (arg === "parent-off") { leagueStore.reset(); familyStore.setLeague(false, "en", now()); }
        else if (arg === "under13") { leagueStore.reset(); familyStore.clearLeagueChoice(); }
        else if (arg === "ask-parent") { toast(`We'll show ${parentName()} where the League switch is.`); return; }
        else if (arg === "parent") { setOverlay((o) => ({ kind: "signup", start: "dashboard", n: (o?.kind === "signup" ? o.n : 0) + 1 })); return; }
        setOverlay(null); navigate("me", { tab: "league" }); return;
      }
      case "parent-view": {
        if (arg === "first" || (arg === "report" && arg2 !== "progress")) setOverlay({ kind: "parent", view: "report" });
        else if (arg === "progress" || arg === "report") setOverlay({ kind: "parent", view: "compare" });
        else if (arg === "expired") setOverlay({ kind: "parent", view: "expired", reportKind: arg2 });
        else if (arg === "off") setOverlay({ kind: "parent", view: "expired", reportKind: arg2, gone: "off" });
        else if (arg === "email") setOverlay({ kind: "parent", view: "email" });
        return;
      }
    }
    return ROUTED.has(headOf(target)) ? undefined : notInPreview(target);
  };

  /* buttons on the pages: things on the islands open there; the rest go through the router */
  const pageAction = (target: string): string | void => {
    if (planGate(target)) return; /* phase 21 */
    if (/^notes:/.test(target)) target = target.replace(/^notes:/, "lesson:"); // the lesson screen is the notes
    if (/^(island|lesson|practise|retry|checkpoint):/.test(target)) {
      setPage((p) => ({ key: "map", n: p.n + 1 }));
      setOpenReq((r) => ({ target, n: (r?.n ?? 0) + 1 }));
      return;
    }
    /* route() turns bare words ("lesson", "practise") into full targets before calling back here, so this can't loop */
    return route(target);
  };
  /* phase 22: the Me page's tab, so the rail lights League on Me > League (no remount: n stays) */
  const meTab = useCallback((t: string) => setPage((p) => (p.key === "me" && p.tab !== t ? { ...p, tab: t } : p)), []);
  const railPick = (k: RailKey) => {
    setOverlay(null);
    navigate(k === "league" ? "me" : k, k === "league" ? { tab: "league" } : undefined);
  };

  /* the streak follows the home state like the prototype: 0 after a break, 13 when today is done */
  const fresh = student.profile.fresh;
  const streakDays = home === "back" ? 0 : home === "done" ? 13 : home === "first" || fresh ? 1 : undefined;
  /* phase 35: the look (Explorer or Focus) follows the track unless the student picked one; in Focus the hornbill's
     outfit is hidden unless the student turned outfits on (A115, provisional) */
  /* standardized 1 Dec 2026: screens get the Focus version (STUDY_LOOK), the maps the Explorer version (WORLD_LOOK) */
  const look = STUDY_LOOK;
  const player = useMemo(() => playerFor(student.profile, { level, xpGained, streakDays }), [student.profile, level, xpGained, streakDays]);
  /* one "today" (lib/dates) and test day for every Try again ladder (the 10th of the test month) */
  const todayNum = dayOf(today());
  const testDay = todayNum + daysToTest(student.profile.testMonth);
  /* Try again: the questions due today, from the same list the Try again page shows */
  const tryAgainDue = useMemo(() => (live ? live.tryAgain.due : ladderLeft(ladderToday(progress.maths, samplePool, codeOf, siblingFor), taLog).length), [live, taLog, progress.maths]);
  /* audit F-04: the counts for Me > Progress, Practise and Try again (QA T2-10) are worked out here, from the one Try
     again log, and handed down with TryAgainCountsContext. No second copy in a store to fall out of step. */
  const taCounts = useMemo(() => {
    if (live) return live.tryAgain; /* live mode: the API's retry counts */
    const later = [...taLog.later, ...ladderLaterSample(progress.maths, samplePool, todayNum, testDay)];
    return tryAgainCounts(tryAgainDue, later.map((r) => (isLadderRow(r) ? r.days : 1)));
  }, [live, tryAgainDue, taLog.later, progress.maths, todayNum, testDay]);
  const quests = useMemo(() => questsWith(SAMPLE_QUESTS[fresh ? "first" : home], session), [fresh, home, session]);
  /* the map opens on Maths; after that it keeps its own subject and only redraws. The shell adds what only it knows:
     the student's track on the journey card, today's lessons and quests on the Up next card. */
  const map = useMemo(() => {
    const m = buildMap(player, progress, sampleMap.current, home);
    const track = trackLabel(student.profile.track);
    const withTrack = (h: RegionHud): RegionHud => ({ ...h, eyebrow: `${h.eyebrow} · ${track}` });
    const up0 = m.regions.maths.upNext;
    /* a new student: the first card follows "How ready do you feel?", and the readiness check comes after lesson 1 */
    const up = fresh && !live ? startUpNext(up0, { feel: student.profile.feel, seenTest, island: progress.maths.island, lessonsDone: progress.maths.lessonsDone, check: { state: check.state, partsDone: check.partsDone, later: check.later } }) : up0;
    const sec = up.secondary && up.secondary.target === "quests" ? { ...up.secondary, label: `See quests (${questsDone(quests)} of ${quests.length} done)` } : up.secondary;
    /* critique 8 Nov 2026: Try again and Today's 5 fold into one quiet "After this" line inside Up next (no Today
       strip or chips, so the gold Continue is the only call to action on the map) */
    const after = [
      ...(tryAgainDue > 0 ? [{ label: `Review (${tryAgainDue})`, target: "review" }] : []),
      ...(!progress.gat.dailyDone ? [{ label: GAT_DAILY_NAME, target: "gat-daily" }] : []),
    ];
    const today = up.today && /lessons/.test(up.today.label)
      ? (() => { const done = Math.min(up.today.total, (fresh ? 0 : up.today.done) + session.lessons); return { ...up.today, done, label: up.today.label.replace(/\d+ of (\d+)/, `${done} of $1`) }; })()
      : up.today;
    return {
      ...m,
      regions: {
        ...m.regions,
        maths: { ...m.regions.maths, hud: withTrack(m.regions.maths.hud), levels: m.regions.maths.levels?.map(withTrack), upNext: { ...up, secondary: sec, today, after } },
      },
    };
  }, [player, progress, home, student.profile.track, student.profile.feel, quests, session.lessons, fresh, tryAgainDue, live, seenTest, check.state, check.partsDone, check.later]);
  const stage = stageForLevel(level);

  const pageProps = { map, progress, subject: page.subject ?? subject, stage, onNavigate: navigate, onAction: pageAction, mastery: mLog };

  const turnMusic = (on: boolean) => {
    audioContext();
    musicStore.set(on);
    if (on && !sounds) soundsStore.set(true); /* music button also turns the sound effects on (prototype v25.23) */
    void setMusic(on ? (islandOpen ? "village" : TRACK[subject]) : null).then((ok) => {
      /* the music files can't load (a preview opened as a file): say so and put the switch back off */
      if (on && !ok && musicStore.get()) { musicStore.set(false); toast("Music can't play when the preview is opened as a file. Open it from a web server to hear it."); }
    });
  };
  /* the AudioContext sleeps while the tab is hidden or both switches are off (perf P-06) */
  useEffect(() => setAudioSwitches(music, sounds), [music, sounds]);

  /* Lite mode: no music (it stops when Lite mode comes on) */
  const stopMusic = useEffectEvent(() => { if (music) turnMusic(false); });
  useEffect(() => { if (liteValue.lite) stopMusic(); }, [liteValue.lite]);

  /* the shell's toast: one line over the main area, for buttons whose own screen closes (QA T1-08, T1-09, T1-12) */
  useEffect(() => {
    if (!student.toast) return;
    const t = window.setTimeout(() => studentStore.clearToast(), 3600);
    return () => window.clearTimeout(t);
  }, [student.toast]);

  /* Escape: the top screen's own back step; a layer without one closes (QA T1-06, T4-23) */
  const layerRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const [leaveAsk, setLeaveAsk] = useState<HTMLElement | null>(null);
  useEffect(() => setLeaveAsk(null), [overlay]);
  useEscapeBack(appRef, () => (overlay ? layerRef.current : mainRef.current), () => { if (overlay && overlay.kind !== "mock") setOverlay(null); }, () => overlay, (b) => setLeaveAsk(b));

  /** Back to Dimas, the sample student (the Demo menu's "Back to the sample" and home states). */
  const backToSample = () => {
    if (!studentStore.get().profile.fresh) return;
    studentStore.reset(); familyStore.reset(); familyStore.ensureSample(); shortCheckStore.reset(); leagueStore.reset();
    setLevel(sampleMap.player.level); setXpGained(0); setSession(emptySession()); setTaLog(emptyLog()); setMLog({}); readinessStore.reset(); setSeenTest(false);
    chestStore.reset(); essayStore.reset(); groupStore.reset(); planStore.reset();
  };
  /** "Back to the sample" for one subject also clears what this session did in it (the logs, the word chest, essays). */
  const clearSubject = (k: "maths" | "english" | "gat") => {
    if (k === "maths") { setTaLog(emptyLog()); setMLog({}); shortCheckStore.reset(); }
    if (k === "english") { chestStore.reset(); essayStore.reset(); }
  };
  /** A brand new student (after the first visit, or the Demo menu's "Home screen: First visit"). */
  const startFresh = (p: { name: string; hornbillName: string; track: "sec1" | "sec3"; testMonth: string; feel?: ReadyFeel }) => {
    studentStore.start({ firstName: p.name, hornbillName: p.hornbillName, track: p.track, testMonth: p.testMonth, feel: p.feel });
    setSeenTest(false);
    leagueStore.startFresh();
    groupStore.reset();
    setLevel(1); setXpGained(0); setSession(emptySession()); setTaLog(emptyLog()); setMLog({}); setRcRecords({});
    chestStore.reset(); essayStore.reset();
  };

  /* phase 19: phone and tablet get a top bar and a bottom tab bar instead of the rail; lessons and full-screen layers
     (GAT, English, mocks, parent's view ...) hide both so they get the whole screen */
  const compact = isCompact(device);
  const focus = learning || !!overlay;
  const pageRail = page.key === "me" && page.tab === "league" ? "league" : page.key === "try-again" ? "practise" : page.key === "reports" || page.key === "shared-links" || page.key === "streak" || page.key === "quests" ? "me" : page.key;
  /* look check 25 Dec (TEAM-03, MOCK-05): the rail follows the open layer too, so mocks and essays light up Practise,
     test season lights up Plan, and live hour, interview, help and the readiness report light up Me. Anything not
     listed (errors, lessons, GAT islands) keeps the page it came from. */
  const overlayRail = ((): "practise" | "plan" | "me" | undefined => {
    if (!overlay) return undefined;
    switch (overlay.kind) {
      case "mock": case "review": case "recheck": return "practise";
      case "gat": return overlay.view === "mintro" || overlay.view === "mock" || overlay.view === "results" ? "practise" : undefined;
      case "english": return /^english-(essay|practice)/.test(overlay.start) ? "practise" : undefined;
      case "readiness": return "me";
      case "misc": return overlay.demo.kind === "state" && overlay.demo.state === "session-closed" ? "practise" : undefined;
      case "extra": {
        const id = overlay.id;
        if (id === "after-mock" || id === "mistakes" || id === "mock-day" || id === "short-test" || id === "tryout") return "practise";
        if (id.startsWith("season-")) return "plan";
        if (id === "live-hour" || id === "interview" || id === "help" || id === "messages" || id === "reminders" || id === "more-settings") return "me";
        return undefined;
      }
      default: return undefined;
    }
  })();
  const railActive = overlayRail ?? pageRail;
  const streakLabel = { normal: undefined, first: "Day 1", back: "Best: 12 days", done: "13 days" }[home] ?? (fresh ? "Day 1" : undefined);
  const fill = (el: ReactNode) => (compact ? <div className="absolute inset-0">{el}</div> : el);

  const run = (c: DemoCommand) => {
    /* audit U-01, V-04: a Demo command starts clean, with no student lock sheet left over from the last one */
    planStore.closeLock();
    switch (c.kind) {
      case "subject": setGoTo((g) => ({ subject: c.subject, n: (g?.n ?? 0) + 1 })); return setNote(undefined);
      case "level": {
        const next = c.level === "grow" ? (STAGE_INFO.find((s) => s.lv > level)?.lv ?? level) : c.level;
        setLevel(next);
        return setNote(next === level && c.level === "grow" ? "Already a Scholar, the last stage." : `Level ${next}: ${STAGE_INFO[stageForLevel(next)]!.name}.`);
      }
      case "music": return turnMusic(c.on);
      case "sounds": audioContext(); soundsStore.set(c.on); if (c.on) playSfx("pop"); return;
      case "whoosh": audioContext(); return playWhoosh(c.inward);
      case "plan": { planStore.setKind(c.plan); return setNote(c.plan === "free" ? "Free plan: Lesson 1 of each island and stop, 5 worked solutions a week. The AI tutor, checkpoints and the full planner are locked." : c.plan === "beta" ? "Beta plan: everything is open while the beta runs." : "Full plan: everything is open (the sample)."); }
      case "checkpoint": {
        if (planGate(`checkpoint:${ISLANDS[progress.maths.island]?.key ?? "n1"}`)) return;
        if (subject !== "maths") { setNote("Checkpoints are on the Maths islands. Switch to Maths first."); return; }
        const isl = ISLANDS[progress.maths.island];
        if (!isl) { setNote("Every island is done already. Try Back to the sample."); return; }
        setProgress((p) => ({ ...p, maths: { ...p.maths, lessonsDone: isl.lessons.length } }));
        setOverlay(null); navigate("map");
        setDemoCp((d) => ({ pass: c.pass, n: (d?.n ?? 0) + 1 }));
        return setNote(c.pass ? `Island ${isl.n} checkpoint answered with all the right answers.` : `Island ${isl.n} checkpoint answered with half of them wrong.`);
      }
      case "go": { const r = route(c.target); if (typeof r === "string") setNote(r); return; }
      case "misc": return setOverlay({ kind: "misc", demo: c.demo });
      /* "Start as a new student": the parent-first sign-up (QA T3-05); the first visit follows "Continue as <child>" */
      case "first-visit": return setOverlay((o) => ({ kind: "signup", start: "welcome", n: (o?.kind === "signup" ? o.n : 0) + 1 }));
      case "welcome": welcomeStore.clear(); readinessStore.reset(); return setOverlay({ kind: "first-visit", name: "Rani", track: "sec1", parent: "rahma@example.com", linked: true });
      case "signup": return setOverlay((o) => ({ kind: "signup", start: c.start, lang: c.lang, n: (o?.kind === "signup" ? o.n : 0) + 1 }));
      case "readiness": return setOverlay({ kind: "readiness", check: c.check, sample: c.sample });
      case "recheck": return setOverlay({ kind: "recheck", demo: c.demo });
      case "parent": return setOverlay({ kind: "parent", view: c.view, lang: c.lang });
      case "shared-links": setOverlay(null); return navigate("shared-links");
      case "gat-results": return setOverlay({ kind: "gat", view: "results", arg: c.arg });
      case "practise-mocks": setOverlay(null); return navigate("practise", { tab: "mocks" });
      case "home": {
        setHome(c.state); setOverlay(null);
        const isl2 = ISLANDS[2]!;
        if (c.state === "first") {
          /* a first visit is a new student: Level 1, no sample XP, streak or Try again questions (QA T4-18) */
          startFresh({ name: studentStore.get().profile.firstName, hornbillName: studentStore.get().profile.hornbillName, track: studentStore.get().profile.track, testMonth: studentStore.get().profile.testMonth });
          readinessStore.reset();
          setProgress((p) => ({ ...p, maths: { island: 0, lessonsDone: 0 }, english: { ...FRESH_ENGLISH } }));
        } else { const was = studentStore.get().profile.fresh; backToSample(); setProgress((p) => ({ ...p, english: was ? sampleProgress.english : p.english, maths: { island: 2, lessonsDone: c.state === "done" ? 4 : 3 } })); }
        navigate("map", { subject: "maths" });
        return setNote({ normal: "A normal day.", first: "First visit: the hornbill is new and small, on Island 1.", back: `Back after 4 days: the hornbill is asleep. Tap the map to wake it.`, done: `Done for today: dusk over the islands. ${isl2.title} lesson 5 is next.` }[c.state]);
      }
      case "tutoring": {
        if (c.side === "reset") { tutoringStore.reset(); return setNote("Tutoring is back to the sample: 8 session pack, 3 left."); }
        if (c.side === "student") { setOverlay(null); navigate("me", { tab: "tutors" }); return setNote(undefined); }
        /* the rating demo: ask about the latest sample session again (it is one that gets the prompt) */
        if (c.view === "rate") tutoringStore.unrate("s4");
        setNote(undefined);
        return route(`${c.side === "tutor" ? "tutor-dashboard" : "tutoring"}:${c.view ?? "home"}`) as undefined;
      }
      case "group": {
        if (c.state === "friends") return setNote(groupStore.friendsJoin());
        groupStore.demo(c.state);
        setOverlay(null); navigate("group");
        return setNote({ none: "Group: not in a group yet.", waiting: "Group: Dimas asked to join Coral Crew. Waiting for his parent.", progress: "Group: Coral Crew's bridge has 34 of 40 planks. Two practice papers finish it.", finished: "Group: the bridge is finished." }[c.state]);
      }
      case "parent-group": {
        if (c.request) groupStore.demo("waiting");
        else if (groupStatus() === "none") groupStore.demo("progress");
        setNote(undefined);
        return route("parent-group") as undefined;
      }
      case "replay": {
        if (subject !== "maths") { setNote("Islands are on the Maths map. Switch to Maths first."); return; }
        const isl = ISLANDS[progress.maths.island];
        if (!isl) return;
        navigate("map");
        setOpenReq((r) => ({ target: `island:${isl.key}`, n: (r?.n ?? 0) + 1 }));
        window.setTimeout(() => setReplay((n) => n + 1), 500);
        return setNote(undefined);
      }
      case "island":
        if (c.open && subject !== "maths") { setNote("Islands are on the Maths map. Switch to Maths first."); return; }
        /* audit V-22: "Mastery: sample levels" opens the island on the map, so the map comes to the front first
           (it used to open behind whatever page the last Demo button showed, e.g. Try again) */
        if (c.open) { if (overlay) setOverlay(null); if (page.key !== "map") navigate("map"); }
        mapRef.current?.showIsland(c.open);
        return setNote(undefined);
      default: {
        if ((c.kind === "maths" || c.kind === "english" || c.kind === "gat") && c.step === "reset") { clearSubject(c.kind); backToSample(); }
        const [p, line] = step(progress, c);
        setProgress(p);
        setNote(line);
        const want: Subject = c.kind === "gat" ? "patterns" : c.kind;
        if (want !== subject) setGoTo((g) => ({ subject: want, n: (g?.n ?? 0) + 1 }));
      }
    }
  };

  const behind = !!overlay || undefined;
  /* the parent's first name for the lock cards' "Sent to Rahma" (audit F-066: passed in, not read by plan-lock) */
  const parentFirst = useFamilySelector((f) => f.parent?.name?.split(" ")[0]);
  const musicBtn = !compact && !liteValue.lite && !learning && !overlay && page.key === "map" ? (
    <button
      type="button"
      aria-pressed={music}
      onClick={() => turnMusic(!music)}
      /* look check 25 Dec (MAP-2): a Focus outline pill, sentence case, 1px line, no game lip */
      className={`absolute bottom-4 left-4 z-10 inline-flex h-10 items-center gap-2 rounded-full border px-4 text-[14px] font-semibold text-ns-ink shadow-[0_1px_2px_rgba(20,40,40,0.08)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ns-ink ${music ? "border-[#e0b65c] bg-[#fdf0d5]" : "border-[#e4e1d8] bg-white hover:bg-[#f6f4ee]"}`}
    >
      <MusicIcon /> {music ? "Music on" : "Music off"}
    </button>
  ) : null;

  return (
    <DeviceContext.Provider value={device}>
    <LookContext.Provider value={look}>
    <TryAgainCountsContext.Provider value={taCounts}>
    <LiteContext.Provider value={liteValue}>
    <FinalContext.Provider value={full}>
    <ParentNameContext.Provider value={parentFirst}>
    <div className={full ? "fixed inset-0 z-[200] flex bg-white" : "flex w-full flex-col gap-3"}>
      {/* 10 Dec 2026: every reviewer control in one bar above the frame (was a size row here and the Demo menu below) */}
      {!full && !live && <PreviewBar subject={subject} level={level} music={music} sounds={sounds} note={note} run={run}
        frame={frame} setFrame={setFrame} layout={`${device}${liteValue.lite ? ", Lite mode" : ""}`} onFull={enterFull} />}
      <div ref={appRef} data-look={WORLD_LOOK} className={`flex overflow-hidden bg-white font-ns ${full ? "li-final h-[100dvh] w-full" : `rounded-[24px] border-[10px] border-ns-dark ${frame === "desktop" ? "min-h-[640px] w-full" : "mx-auto"}`}${compact ? " flex-col" : ""}${liteValue.lite ? " li-lite" : ""}`}
        style={full ? undefined : frame === "phone" ? { width: "min(410px, 100%)", height: 844 + 20 } : frame === "tablet" ? { width: "min(840px, 100%)", height: 1180 + 20 } : compact ? { height: "calc(100dvh - 24px)", minHeight: 560 } : undefined}>
        {/* no rail in the welcome questions: a new student has no level or streak yet (4 Dec 2026) */}
        {!compact && !isBrandLayer(overlay) && overlay?.kind !== "first-visit" && <Rail onChip={(k) => { setOverlay(null); navigate(k); }} streakLabel={streakLabel} streakDim={home === "back"} active={railActive} player={player} stage={stage} due={tryAgainDue} onPick={railPick} />}
        {compact && !focus && (
          <TopBar wide={device === "tablet"} player={player} stage={stage} streakLabel={streakLabel} streakDim={home === "back"}
            onChip={(k) => { setOverlay(null); navigate(k); }} onMe={() => railPick("me")}
            music={page.key === "map" && !liteValue.lite ? music : undefined} onMusic={() => turnMusic(!music)} />
        )}
        <main ref={mainRef} data-li-app className={compact ? "relative min-h-0 min-w-0 flex-1 overflow-hidden" : "relative min-w-0 flex-1 p-3"}>
          <div className="contents" inert={behind}>
          {page.key === "plan" && fill(<PlanPage key={`plan-${page.n}`} {...pageProps} />)}
          {page.key === "practise" && fill(<PractisePage key={`prac-${page.n}`} {...pageProps} tab={page.tab} />)}
          {page.key === "me" && fill(<MePage key={`me-${page.n}`} {...pageProps} tab={page.tab} onTab={meTab} />)}
          {page.key === "try-again" && fill(<TryAgainPage key={`ta-${page.n}`} {...pageProps} log={taLog} tab={page.tab === "squeeze" ? "later" : page.tab === "later" || page.tab === "cleared" ? page.tab : undefined} testInDays={page.tab === "squeeze" ? 12 : daysToTest(student.profile.testMonth)} />)}
          {page.key === "reports" && fill(<ReportsPage key={`rp-${page.n}`} {...pageProps} reports={reports} />)}
          {page.key === "shared-links" && fill(<SharedLinksPage key={`sl-${page.n}`} {...pageProps} />)}
          {page.key === "streak" && fill(<StreakPage key={`st-${page.n}`} {...pageProps} home={fresh ? "first" : home} />)}
          {page.key === "group" && fill(<GroupPage key={`gr-${page.n}`} {...pageProps} tab={page.tab} />)}
          {page.key === "quests" && fill(<QuestsPage key={`qu-${page.n}`} {...pageProps} home={fresh ? "first" : home} quests={quests} />)}
          </div>
          {overlay && (
            <LayerShell openKey={overlay.kind} fallback={() => mainRef.current} className={`absolute z-30 ${compact ? "inset-0" : `inset-3 overflow-hidden rounded-[20px] ${backdrop(overlay).band}`}`}>
              <div ref={layerRef} role="dialog" aria-modal="true" aria-label={layerTitle(overlay)} data-ui={STUDY_LAYERS.has(overlay.kind) ? "study" : undefined} className="absolute inset-0">
              <ScaledStage fit="contain" align="top">
                {!compact && backdrop(overlay).base && <div className={`absolute inset-0 ${backdrop(overlay).base}`} />}
                {overlay.kind === "gat" && (
                  <GatScreen view={overlay.view} arg={overlay.arg} stage={stage} practised={progress.gat.practised} dailyDone={progress.gat.dailyDone} dailyScore={gatScore} xp={player.xpTotal}
                    onClose={() => setOverlay(null)} onAction={route}
                    onProgress={(e) => {
                      if (e.xp) addXp(e.xp);
                      if (e.correct) earnLeague({ correct: e.correct });
                      if (e.right || e.practised) groupWork({ correct: e.right ? 1 : 0, lessons: e.practised ? 1 : 0 });
                      if (e.practised) setProgress((p) => (p.gat.practised.includes(e.practised!) ? p : { ...p, gat: { ...p.gat, practised: [...p.gat.practised, e.practised!] } }));
                      if (e.dailyDone) { setGatScore(e.dailyScore); setProgress((p) => ({ ...p, gat: { ...p.gat, dailyDone: true } })); }
                    }} />
                )}
                {overlay.kind === "review" && (
                  <ReviewSession mode={overlay.mode} stage={stage} xp={player.xpTotal} progress={progress.maths} log={taLog} testDay={testDay}
                    onClose={() => setOverlay(null)}
                    onSave={(r) => { addXp(r.gained); earnLeague({ correct: r.cleared.length }); did({ answered: r.cleared.length + r.later.length, cleared: r.cleared.length }); groupWork({ correct: r.cleared.length }); setTaLog(r.log); setMLog((m) => r.spaced.reduce((a, x) => logSpaced(a, x.i, x.k, x.clean), m)); }}
                    onReport={(key) => setOverlay({ kind: "report", questionKey: key })}
                    onFinish={(r, next) => { addXp(r.gained); earnLeague({ correct: r.cleared.length }); did({ answered: r.cleared.length + r.later.length, cleared: r.cleared.length }); groupWork({ tryAgain: 1, correct: r.cleared.length }); setTaLog(r.log); setMLog((m) => r.spaced.reduce((a, x) => logSpaced(a, x.i, x.k, x.clean), m)); setOverlay(null); if (next === "list") navigate("try-again"); }} />
                )}
                {overlay.kind === "recheck" && (
                  <RecheckQuiz island={Math.min(progress.maths.island, ISLANDS.length - 1)} stage={stage} xp={player.xpTotal} progress={progress.maths} log={taLog} demo={overlay.demo}
                    onClose={() => setOverlay(null)}
                    onReviewLesson={(k) => { setOverlay(null); pageAction(`lesson:${ISLANDS[Math.min(progress.maths.island, ISLANDS.length - 1)]!.key}:${k}`); }}
                    onFinish={(r) => { const isl = Math.min(progress.maths.island, ISLANDS.length - 1); addXp(r.gained); earnLeague({ correct: r.answers.filter((a) => a.right).length }); did({ answered: r.total }); groupWork({ tryAgain: 1, correct: r.got }); setTaLog(r.log); setMLog((m) => r.answers.reduce((a, x) => logSpaced(a, isl, x.k, x.right), m)); setRcRecords((rec) => recordRecheck(rec, Math.min(progress.maths.island, ISLANDS.length - 1), r.lessons, r.got, r.total)); setOverlay(null); }} />
                )}
                {overlay.kind === "first-visit" && (
                  <FirstVisit key={JSON.stringify(overlay)} stage={0} onAction={route} prefillName={overlay.name} track={overlay.track} parentLinked={overlay.linked} parentContact={overlay.parent} demo={overlay.demo}
                    onDone={(r) => {
                      if (overlay.demo) { setOverlay(null); setNote(`Demo over: ${r.hornbillName} says bye. Nothing was saved.`); return; }
                      setOverlay(null); setHome("first");
                      /* the name, hornbill, track and test month carry into the app (QA T2-01, T2-02, T2-05, T2-08) */
                      startFresh({ name: r.name, hornbillName: r.hornbillName, track: overlay.track ?? "sec1", testMonth: r.answers.testMonth, feel: r.answers.feel });
                      studentStore.setPlan(planFromWelcome(r.answers));
                      setProgress({ ...sampleProgress, maths: { island: 0, lessonsDone: 0 }, english: { ...FRESH_ENGLISH }, gat: { practised: [], dailyDone: false } });
                      setNote(`${r.hornbillName} hatched for ${r.name}. The plan is made: ${r.answers.days} days a week.`);
                      navigate("map", { subject: "maths" });
                      if (r.go === "lesson") pageAction(`lesson:${ISLANDS[0]!.key}:0`);
                      else if (r.go) route(r.go);
                    }} />
                )}
                {overlay.kind === "signup" && (
                  <SignupFlow key={overlay.n} start={overlay.start} lang={overlay.lang} onAction={route} onClose={() => setOverlay(null)}
                    shortCheck={overlay.short} onFullCheck={() => setOverlay({ kind: "readiness", check: "first" })}
                    onChildStart={(ch) => setOverlay({ kind: "first-visit", name: ch.name, track: ch.track, parent: ch.parent, linked: true })}
                    onDemo={() => setOverlay({ kind: "first-visit", demo: true })} />
                )}
                {overlay.kind === "readiness" && (
                  <ReadinessCheck kind={overlay.check} stage={stage} sampleAnswers={overlay.sample} locked={overlay.locked} firstName={student.profile.firstName} onAction={route}
                    onClose={() => { if (overlay.check === "first") readinessStore.putOff(); setOverlay(null); }}
                    onDone={(r) => { if (overlay.check === "first") shortCheckStore.fullCheckDone(); setNote(`Readiness check: ${r.pct}%, ${r.band}.`); }} />
                )}
                {overlay.kind === "test-look" && <TestLook stage={stage} onClose={() => setOverlay(null)} onLesson={() => { setOverlay(null); pageAction(`lesson:${ISLANDS[0]!.key}:0`); }} />}
                {overlay.kind === "parent" && (
                  <ParentView view={overlay.view} lang={overlay.lang} kind={overlay.reportKind as never} gone={overlay.gone as never} mathsIsland={progress.maths.island} onClose={() => setOverlay(null)}
                    name={student.profile.firstName} test={student.profile.testMonth}
                    plan={student.plan?.set ? { days: student.plan.days, perDay: student.plan.perDay ?? 1 } : null} />
                )}
                {overlay.kind === "report" && (
                  <div className="absolute inset-0 bg-ns-dark/40">
                    <ReportSheet questionKey={overlay.questionKey} questionTitle={sampleQuestionTitle(overlay.questionKey) ?? undefined}
                      onClose={() => setOverlay(null)}
                      onSent={(r) => { setReports((all) => [toReportRow(overlay.questionKey, sampleQuestionTitle(overlay.questionKey) ?? overlay.questionKey, r, all.length + 1), ...all]); setNote("Report sent. Thank you!"); }} />
                  </div>
                )}
                {overlay.kind === "english" && (
                  <EnglishLayer key={overlay.n} start={overlay.start} progress={progress.english} stage={stage} track={student.profile.track}
                    onClose={() => setOverlay(null)}
                    onReport={(key) => setOverlay({ kind: "report", questionKey: key })}
                    onProgress={(e) => {
                      /* English XP reaches the rail; chest counts, the board's Writing task and the module move (QA T2-11, T2-14, T2-16) */
                      if (e.xp) { addXp(e.xp); earnLeague({ correct: Math.round(e.xp / ENGLISH_XP_PER_MARK) }); /* English XP is 10 a right mark */ }
                      /* phase 22: right answers (10 XP a mark) and finished lessons or checkpoints add planks */
                      if (e.xp || e.lessonDone || e.checkpointPassed) groupWork({ correct: Math.round((e.xp ?? 0) / ENGLISH_XP_PER_MARK), lessons: e.lessonDone || e.checkpointPassed ? 1 : 0 });
                      setProgress((p) => {
                        let en = p.english;
                        const cur = MODULES[en.module];
                        if (e.wordsDue !== undefined) en = { ...en, wordsDue: e.wordsDue, wordsMet: e.wordsMet ?? en.wordsMet };
                        if (e.essayHandedIn) en = { ...en, board: en.board.map((b) => (/^writing/i.test(b.label) ? { ...b, done: true } : b)) };
                        if (e.lessonDone && cur && e.lessonDone.code === cur.code && e.lessonDone.n === en.lesson) {
                          setNote(`${cur.code} lesson ${en.lesson} done.`);
                          en = { ...en, lesson: Math.min(en.lesson + 1, cur.lessons + 1) };
                        }
                        if (e.checkpointPassed && cur && e.checkpointPassed === cur.code) {
                          const done = [...new Set([...en.done, en.module])], next = MODULES.findIndex((m, i) => i > en.module && !done.includes(i));
                          setNote(`${cur.code} checkpoint passed.`);
                          en = { ...en, done, module: next < 0 ? en.module : next, lesson: 1 };
                        }
                        return en === p.english ? p : { ...p, english: en };
                      });
                    }} />
                )}
                {overlay.kind === "words" && (
                  <WordsLayer key={overlay.n} start={overlay.start} progress={progress.english} stage={stage}
                    onClose={() => setOverlay(null)}
                    onAction={(t) => { const r = route(t); if (typeof r === "string") setNote(r); }}
                    onProgress={(e) => { addXp(e.xp); earnLeague({ correct: e.wordsReviewed.filter((w) => w.right).length }); groupWork({ correct: e.wordsReviewed.filter((w) => w.right).length }); setProgress((p) => ({ ...p, english: { ...p.english, wordsDue: e.wordsDue, wordsMet: e.wordsMet, board: p.english.board.map((b) => (b.label === "Word review" ? { ...b, done: true } : b)) } })); }} />
                )}
                {overlay.kind === "billing" && <ParentDashboard key={overlay.n} billing={overlay.view} focus={overlay.focus} onClose={() => setOverlay(null)} onOpen={route} />}
                {overlay.kind === "short-check" && <ShortCheck key={overlay.n} stage={0} onClose={() => setOverlay(null)} onAction={route} />}
                {overlay.kind === "mock" && <MocksLayer key={overlay.n} open={overlay.open} stage={stage} onClose={() => setOverlay(null)} onAction={route} />}
                {overlay.kind === "tutoring" && overlay.side === "family" && <FamilyTutoring key={overlay.n} view={overlay.view} lang={overlay.lang} onClose={() => setOverlay(null)} />}
                {overlay.kind === "essay-monitor" && <EssayMonitor key={overlay.n} view={overlay.view} onClose={() => setOverlay(null)} onSeeStudent={() => route("english-essay:E6:review")} />}
                {overlay.kind === "mentors" && <MentorsPage key={overlay.n} open={overlay.open} onClose={() => setOverlay(null)} onJoin={() => route("interest")} />}
                {overlay.kind === "extra" && (() => { const X = EXTRAS[overlay.id]?.Screen; return X ? <X key={overlay.n} arg={overlay.arg} arg2={overlay.arg2} stage={stage} onClose={() => setOverlay(null)} onAction={route} /> : null; })()}
                {overlay.kind === "application" && <FamilyApplication key={overlay.n} lang={overlay.lang} onClose={() => setOverlay(null)} onBack={() => route("billing:home")} onOpen={route} />}
                {overlay.kind === "tutoring" && overlay.side === "tutor" && (
                  <TutorDashboard key={overlay.n} view={overlay.view} spot={progress.maths} mastery={mLog} testDay={testDay} onClose={() => setOverlay(null)}
                    onSeeParent={() => route("tutoring:reports")} onSeeStudent={() => route("tutors")} />
                )}
                {overlay.kind === "misc" && <MiscDemoLayer demo={overlay.demo} level={level} onClose={() => setOverlay(null)} onAction={route} />}
              </ScaledStage>
              </div>
              {leaveAsk && <LeaveAsk onStay={() => setLeaveAsk(null)} onLeave={() => { const b = leaveAsk; setLeaveAsk(null); b.click(); }} />}
            </LayerShell>
          )}
          <div className={compact ? "absolute inset-0" : "flex h-full min-h-0 flex-col"} style={page.key === "map" ? undefined : { display: "none" }} inert={behind}>
          {/* laptop: the map keeps the stage's shape; in a panel taller than that, the sea fills the rest (QA T1-07) */}
          <div className={compact ? "contents" : "relative min-h-0 flex-1 overflow-hidden rounded-[20px] bg-[#a8e0d7]"}>
          <div className={compact ? "contents" : "relative"}>
          <LayerHiddenContext.Provider value={page.key !== "map"}>
          <SubjectMap
            map={map}
            soundOn={sounds}
            goTo={goTo}
            onSubjectChange={(s) => { setSubject(s); if (music) void setMusic(TRACK[s]); }}
            onAction={route}
            openElsewhere={live ? (t) => { const href = liveHref(live, t); if (!href) return false; window.location.assign(href); return true; } : undefined}
            ref={mapRef}
            content={planKind === "free" ? sampleSource : SOURCE /* phase 21: on free, "Practise again" stays on the free lesson (no mixed-in later lessons) */}
            onLearnChange={setLearning}
            demoCheckpoint={demoCp}
            onCheckpointPassed={(e) => {
              addXp(e.xp);
              setProgress((p) => (ISLANDS[p.maths.island]?.key === e.island ? { ...p, maths: { island: p.maths.island + 1, lessonsDone: 0 } } : p));
              setNote(`Checkpoint passed on ${e.island.toUpperCase()}. Sailed on.`);
            }}
            onLessonDone={(e) => {
              addXp(e.xp);
              if (e.result) earnLeague({ correct: e.result.items.filter((q) => q.max > 0 && q.got >= q.max).length });
              if (e.result) did({ answered: 9, firstTry: e.result.first });
              /* phase 22: a finished practice paper (also "Practise again") adds planks for its right answers and for finishing */
              if (e.result || e.lesson >= 0) groupWork({ correct: e.result ? e.result.items.filter((x) => x.max > 0 && x.got >= x.max).length : 0, lessons: 1 });
              if (e.lesson < 0) return;
              did({ lessons: 1 });
              setProgress((p) => (ISLANDS[p.maths.island]?.key === e.island && p.maths.lessonsDone === e.lesson ? { ...p, maths: { ...p.maths, lessonsDone: e.lesson + 1 } } : p));
              setNote(`Lesson ${e.lesson + 1} done${e.result ? `: ${e.result.got} of ${e.result.max} marks` : ""}. The hornbill moves on.`);
            }}
            onIslandChange={(key) => { setIslandOpen(!!key); if (music) void setMusic(key ? "village" : TRACK[subject]); }}
            open={openReq}
            replayArrival={replay}
            masteryLog={mLog}
            onLogs={updLogs}
            today={todayNum}
            testDay={testDay}
            covered={!!overlay}
          />
          </LayerHiddenContext.Provider>
          {musicBtn}
          </div>
          </div>
          </div>
          {student.toast && (
            <div key={student.toast.n} role="status" className={`pointer-events-none absolute z-[95] rounded-[16px] bg-[#0f3d40] px-[18px] py-[10px] text-center text-[15px] font-black text-[#fffaf0] shadow-[0_6px_20px_rgba(10,42,44,.25)] ${compact ? "inset-x-3 bottom-3" : "bottom-6 left-1/2 max-w-[80%] -translate-x-1/2"}`}>{student.toast.text}</div>
          )}
          {planLock && <LockSheet key={planLock.n} reason={planLock.reason} compact={compact} onClose={() => planStore.closeLock()} />}
        </main>
        {compact && !focus && <BottomBar active={railActive} due={tryAgainDue} onPick={railPick} />}
      </div>
      {full && !live && (
        <>
          {/* the reviewer's way back in: a small, quiet button in the corner; the Demo menu opens in a pop-up */}
          <button type="button" onClick={() => setDemoOpen(true)} aria-label="Open the Demo menu"
            className="fixed bottom-3 left-3 z-[210] flex h-11 w-11 max-[699px]:bottom-[84px] max-[699px]:left-auto max-[699px]:right-3 items-center justify-center rounded-full bg-ns-dark/35 text-white opacity-60 shadow-lg backdrop-blur transition-opacity hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ns-dark">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
          </button>
          {demoOpen && (
            <div className="fixed inset-0 z-[220] flex items-end justify-center bg-[rgba(10,42,44,.45)] p-0 min-[700px]:items-center min-[700px]:p-6" role="dialog" aria-modal="true" aria-label="Demo menu"
              onClick={(e) => { if (e.target === e.currentTarget) setDemoOpen(false); }}
              onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); setDemoOpen(false); } }}>
              <div className="flex max-h-[85dvh] w-full max-w-[980px] flex-col overflow-hidden rounded-t-[24px] bg-[#fbfaf7] font-ns min-[700px]:rounded-[24px]">
                <div className="flex items-center gap-2 border-b border-ns-line px-4 py-3">
                  <b className="mr-auto text-[16px] text-ns-ink">Jump to a screen</b>
                  <button type="button" aria-pressed={music} onClick={() => run({ kind: "music", on: !music })} className="h-11 rounded-full border-2 border-ns-line bg-white px-4 text-[14px] font-extrabold text-ns-ink aria-pressed:border-[#c87a1e] aria-pressed:bg-[#fbe7c4] max-[520px]:hidden">Music {music ? "on" : "off"}</button>
                  <button type="button" onClick={exitFull} className="h-11 rounded-full border-2 border-ns-line bg-white px-4 text-[14px] font-extrabold text-ns-ink">Exit full screen</button>
                  <button type="button" autoFocus onClick={() => setDemoOpen(false)} aria-label="Close the Demo menu" className="h-11 w-11 rounded-full bg-ns-dark text-[20px] text-white">×</button>
                </div>
                <div className="overflow-y-auto p-3">
                  <DemoPanel subject={subject} level={level} run={(c) => { run(c); setDemoOpen(false); }} />
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
    </ParentNameContext.Provider>
    </FinalContext.Provider>
    </LiteContext.Provider>
    </TryAgainCountsContext.Provider>
    </LookContext.Provider>
    </DeviceContext.Provider>
  );
}
