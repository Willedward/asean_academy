"use client";

/** Signed-in shell. Keep prototype content and its answer banks in the preview route. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { LiveDataContext } from "../api/live-data";
import { LIVE_PAGES, liveMeTab } from "../api/live-routes";
import { stageForLevel } from "../art/hornbill-art";
import { BottomBar, TopBar } from "../components/app-bars";
import { useEscapeBack } from "../components/layer-shell";
import { FillPageContext } from "../components/page-frame";
import { ParentNameContext } from "../components/plan-lock";
import { Rail, type LiveNav, type RailKey } from "../components/rail";
import { buildMap } from "../map-builder";
import { useSoundsSetting } from "../lib/audio";
import { introSeen, markIntroSeen } from "../lib/intro-seen";
import { DeviceContext, LiteContext, deviceAsksForLite, isCompact, useMeasuredDevice } from "../lib/viewport";
import { LookContext, STUDY_LOOK, WORLD_LOOK } from "../lib/look";
import type { LiveApp } from "../live-app";
import { SubjectMap } from "./subject-map";
import { FinalContext } from "./misc/stage-layer";
import { LayerHiddenContext } from "./compact-layer";
import { WelcomeTour } from "./help/welcome-tour";
import { MePage } from "./pages/me-page";
import { PlanPage } from "./pages/plan-page";
import { PractisePage } from "./pages/practise-page";
import { StreakPage } from "./pages/streak-page";
import type { PageKey } from "./pages/types";
import { TryAgainPage } from "./review/try-again-page";
import { TryAgainCountsContext, playerFor, studentStore, trackLabel, tryAgainCounts, useStudent } from "../student-store";
import type { RegionHud, RegionState, Subject } from "../types";
import { planGate } from "../billing/plan-store";
import { PlanLockLayer } from "../components/plan-lock-layer";

/** The sea behind the map where the panel is taller or wider than the drawing , in each map's own colours. The
 *  drawing sits at the bottom, so room above it is open sea, and room beside it carries on the sea and the shore. */
const SEA: Record<Subject, string> = {
  maths: "linear-gradient(#a8e0d7 82%, #9ddad0 82%)",
  english: "linear-gradient(#7cc4dc 91.1%, #0a2a2c 91.1% 91.5%, #e5d3ae 91.5%) left / 50% 100% no-repeat, #7cc4dc",
  patterns: "#8fd6cf",
};
const isSubject = (s: string | undefined): s is Subject => s === "maths" || s === "english" || s === "patterns";

export function LivingIslandsLive({ live, learnerId, openOn = "maths", openPage }: { live: LiveApp; learnerId: string; /** The subject the map opens on. */ openOn?: Subject; /** A page to open instead of the map. */ openPage?: "plan" | "practise" | "me" }) {
  const student = useStudent();
  const [appRef, device] = useMeasuredDevice<HTMLDivElement>();
  const compact = isCompact(device);
  const [subject, setSubject] = useState<Subject>(openOn);
  const [page, setPage] = useState<{ key: PageKey; tab?: string; subject?: Subject; n: number }>({ key: openPage ?? "map", n: 0 });
  const [goTo, setGoTo] = useState<{ subject: Subject; n: number }>();
  /* once, on the map. The shell is only drawn in the browser (StudentSession), so storage can be read here */
  const [welcome, setWelcome] = useState(() => !openPage && !introSeen(learnerId, "welcome"));
  const closeWelcome = useCallback(() => { markIntroSeen(learnerId, "welcome"); setWelcome(false); }, [learnerId]);
  /* keep the open subject and page in the address, so a refresh comes back to them (glitch maths #14, GAT #14).
     The server reads the same words: /home?subject=english|gat and /home?page=plan|practise|me */
  useEffect(() => {
    const url = new URL(window.location.href);
    const word = subject === "patterns" ? "gat" : subject;
    if (word === "maths") url.searchParams.delete("subject"); else url.searchParams.set("subject", word);
    if (page.key === "plan" || page.key === "practise" || page.key === "me") url.searchParams.set("page", page.key); else url.searchParams.delete("page");
    if (url.href !== window.location.href) window.history.replaceState(window.history.state, "", url);
  }, [subject, page.key]);
  const [liteOn, setLiteOn] = useState(false);
  const liteAuto = useMemo(() => deviceAsksForLite(), []);
  const sounds = useSoundsSetting();
  const gatOpen = live.supports("gat-home"), gatPractice = live.data?.gat === "live";
  const player = useMemo(() => playerFor(student.profile, { streakDays: live.streakDays }), [student.profile, live.streakDays]);
  const stage = stageForLevel(player.level);
  const map = useMemo(() => {
    const base = buildMap(player, live.progress, subject);
    const track = trackLabel(student.profile.track);
    const withTrack = (hud: RegionHud): RegionHud => ({ ...hud, eyebrow: `${hud.eyebrow} · ${track}` });
    const up = base.regions.maths.upNext;
    const english: RegionState = { ...base.regions.english, hud: { ...base.regions.english.hud, actions: [{ label: "Words", target: "english-words" }, { label: "Essay practice", target: "english-essay" }, { label: "Full mocks", target: "english-mocks" }] } };
    /* no daily puzzles or lessons: they have no backend */
    const gat: RegionState = gatOpen ? {
      ...base.regions.patterns,
      hud: { ...base.regions.patterns.hud, line: gatPractice ? "Timed tests and practice" : "Timed tests", actions: [{ label: gatPractice ? "Tests and practice" : "All timed tests", target: "rules" }] },
      upNext: { eyebrow: "GAT", title: gatPractice ? "Timed tests and practice" : "Timed tests", detail: gatPractice ? "Practise one type of question, or take a test against the clock." : "Tests against the clock. Your answers are marked when you finish.", primary: { label: "Open the tests", target: "gat-home" } },
    } : {
      ...base.regions.patterns,
      hud: { ...base.regions.patterns.hud, line: "Not open yet", actions: [] },
      upNext: { eyebrow: "GAT", title: "Opening later", detail: "GAT practice isn't open yet. Maths and English are ready for you.", primary: { label: "Go to Maths", target: "map:maths" } },
    };
    const after = live.reviewDue > 0 ? [{ label: `Review (${live.reviewDue})`, target: "try-again" }] : [];
    return {
      ...base,
      regions: {
        patterns: gat,
        english,
        maths: {
          ...base.regions.maths,
          hud: withTrack(base.regions.maths.hud),
          levels: base.regions.maths.levels?.map(withTrack),
          /* "Today: 1 of 2 lessons" is a sample: nothing counts lessons per day */
          upNext: { ...up, today: undefined, after },
        },
      },
    };
  }, [player, live.progress, live.reviewDue, student.profile.track, subject, gatOpen, gatPractice]);
  const due = tryAgainCounts(live.reviewDue, []);
  const lite = useMemo(() => ({ lite: liteOn || liteAuto, state: { on: liteOn, auto: liteAuto }, setOn: setLiteOn }), [liteOn, liteAuto]);

  const navigate = useCallback((key: PageKey, opts?: { tab?: string; subject?: Subject }) => {
    if (!LIVE_PAGES.has(key) || (key === "me" && opts?.tab && !liveMeTab(opts.tab, { league: !!live.data?.league }))) {
      const result = live.open(`page:${key}${opts?.tab ? `:${opts.tab}` : ""}`);
      if (typeof result === "string") studentStore.toast(result);
      return;
    }
    setPage((p) => ({ key, tab: opts?.tab, subject: opts?.subject, n: p.n + 1 }));
    if (key === "map" && opts?.subject) {
      setSubject(opts.subject);
      setGoTo((g) => ({ subject: opts.subject!, n: (g?.n ?? 0) + 1 }));
    }
  }, [live]);

  const action = useCallback((target: string): string | void => {
    /* the free plan (only while the paywall is on): a locked target opens the "full course" sheet instead */
    if (planGate(target)) return undefined;
    const result = live.open(target);
    if (result !== false) return typeof result === "string" ? result : undefined;
    const [head, arg] = target.split(":");
    if (head === "map") navigate("map", isSubject(arg) ? { subject: arg } : undefined);
    else if (head === "plan") navigate("plan");
    else if (head === "progress") navigate("me", { tab: "progress" });
    else if (head === "practise") navigate("practise", { subject: "maths" });
    else if (head === "try-again" || head === "review-list") navigate("try-again", { tab: arg });
    else if (head === "streak") navigate("streak");
    else if (head === "league") navigate("me", { tab: "league" });
    else if (head === "review") live.review?.start();
    else if (head === "lesson" || head === "checkpoint" || head === "island") {
      const current = map.regions.maths.places.find((place) => place.kind === "island" && place.island.state === "current");
      if (current?.kind !== "island") return undefined;
      const next = head === "checkpoint"
        ? `checkpoint:${current.island.key}`
        : `lesson:${current.island.key}:${current.island.lessonsDone ?? 0}`;
      const opened = live.open(next);
      return typeof opened === "string" ? opened : undefined;
    }
    return undefined;
  }, [live, map.regions.maths.places, navigate]);

  const pick = (key: RailKey) => navigate(key === "league" ? "me" : key, key === "league" ? { tab: "league" } : undefined);
  const railActive: RailKey = page.key === "try-again" ? "practise" : page.key === "streak" ? "me" : page.key === "me" && page.tab === "league" ? "league" : page.key as RailKey;
  const pageProps = { map, progress: live.progress, subject: page.subject ?? subject, stage, onNavigate: navigate, onAction: action };
  const streakLabel = `${live.streakDays} ${live.streakDays === 1 ? "day" : "days"}`;
  const nav: LiveNav = { hornbillName: student.profile.hornbillName, league: !!live.data?.league };
  /* Escape: the open page's own back step (an island, a sheet); a page without one goes back to the map */
  const mainRef = useRef<HTMLElement>(null);
  useEscapeBack(appRef, () => mainRef.current, () => { if (page.key !== "map") navigate("map"); }, () => page.key);
  const meTab = useCallback((tab: string) => setPage((current) =>
    current.key === "me" && current.tab !== tab ? { ...current, tab } : current), []);

  useEffect(() => {
    if (!student.toast) return;
    const timer = window.setTimeout(() => studentStore.clearToast(), 3600);
    return () => window.clearTimeout(timer);
  }, [student.toast]);

  return (
    <LiveDataContext.Provider value={live.data ?? null}>
      <DeviceContext.Provider value={device}>
        <LookContext.Provider value={STUDY_LOOK}>
          <TryAgainCountsContext.Provider value={due}>
            <LiteContext.Provider value={lite}>
              <FinalContext.Provider value={true}>
                <FillPageContext.Provider value={true}>
                <ParentNameContext.Provider value="your parent">
                  <div ref={appRef} data-look={WORLD_LOOK} className={`li-final fixed inset-0 z-[200] flex overflow-hidden bg-white font-ns ${compact ? "flex-col" : ""}`}>
                    {!compact && <Rail active={railActive} player={player} stage={stage} due={live.reviewDue} streakLabel={streakLabel} onPick={pick} onChip={(key) => action(key)} live={nav} />}
                    {compact && <TopBar player={player} stage={stage} streakLabel={streakLabel} onChip={(key) => action(key)} onMe={() => navigate("me", { tab: "profile" })} live={nav} />}
                    <main ref={mainRef} data-li-app className={compact ? "relative min-h-0 min-w-0 flex-1 overflow-hidden" : "relative min-w-0 flex-1 p-3"}>
                      {page.key === "plan" && <PlanPage key={page.n} {...pageProps} />}
                      {page.key === "practise" && <PractisePage key={page.n} {...pageProps} tab={page.tab} />}
                      {page.key === "me" && <MePage key={page.n} {...pageProps} tab={page.tab} onTab={meTab} />}
                      {page.key === "try-again" && <TryAgainPage key={page.n} {...pageProps} live={live.review} tab={page.tab === "later" || page.tab === "cleared" ? page.tab : undefined} />}
                      {page.key === "streak" && <StreakPage key={page.n} {...pageProps} />}
                      <div className={compact ? "absolute inset-0" : "flex h-full min-h-0 items-end justify-center overflow-hidden rounded-[20px]"} style={{ background: compact ? undefined : SEA[subject], display: page.key === "map" ? undefined : "none" }} inert={page.key !== "map"}>
                        <LayerHiddenContext.Provider value={page.key !== "map"}>
                          {/* laptop: as wide as the panel, but never taller than it (the drawing is 1280 x 800) */}
                          <div className={compact ? "contents" : "w-full flex-none"} style={compact ? undefined : { maxWidth: "calc((100dvh - 24px) * 1.6)", /* hides the drawing's own left edge, where the shore carries on beside it */ clipPath: subject === "english" ? "inset(0 0 0 3px)" : undefined }}>
                            <SubjectMap map={map} soundOn={sounds} goTo={goTo} onSubjectChange={setSubject} onAction={action} />
                          </div>
                        </LayerHiddenContext.Provider>
                      </div>
                      {/* staff accounts only: the server's unlock_all (the role is checked there, never here) */}
                      {page.key === "map" && live.progress.maths.unlockAll && (
                        <div role="note" className="pointer-events-none absolute top-2 left-1/2 z-40 -translate-x-1/2 rounded-full border-2 border-ns-dark bg-[#fdebc8] px-3 py-1 text-center text-[13px] font-bold text-ns-ink">Staff view: every island is unlocked for checking.</div>
                      )}
                      {welcome && <WelcomeTour stage={stage} onClose={closeWelcome} />}
                      {student.toast && <div role="status" className="absolute inset-x-3 bottom-4 z-50 rounded-xl bg-ns-dark px-4 py-2 text-center font-bold text-white">{student.toast.text}</div>}
                    </main>
                    {compact && <BottomBar active={railActive} due={live.reviewDue} onPick={pick} live={nav} />}
                  </div>
                  <PlanLockLayer />
                </ParentNameContext.Provider>
                </FillPageContext.Provider>
              </FinalContext.Provider>
            </LiteContext.Provider>
          </TryAgainCountsContext.Provider>
        </LookContext.Provider>
      </DeviceContext.Provider>
    </LiveDataContext.Provider>
  );
}
