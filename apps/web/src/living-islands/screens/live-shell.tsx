"use client";

/** Signed-in shell. Keep prototype content and its answer banks in the preview route. */
import { useCallback, useEffect, useMemo, useState } from "react";

import { LiveDataContext } from "../api/live-data";
import { LIVE_PAGES, liveMeTab } from "../api/live-routes";
import { stageForLevel } from "../art/hornbill-art";
import { BottomBar, TopBar } from "../components/app-bars";
import { ParentNameContext } from "../components/plan-lock";
import { Rail, type RailKey } from "../components/rail";
import { buildMap } from "../map-builder";
import { DeviceContext, LiteContext, isCompact, useMeasuredDevice } from "../lib/viewport";
import { LookContext, STUDY_LOOK, WORLD_LOOK } from "../lib/look";
import type { LiveApp } from "../live-app";
import { SubjectMap } from "./subject-map";
import { FinalContext } from "./misc/stage-layer";
import { LayerHiddenContext } from "./compact-layer";
import { MePage } from "./pages/me-page";
import { PlanPage } from "./pages/plan-page";
import { PractisePage } from "./pages/practise-page";
import { StreakPage } from "./pages/streak-page";
import type { PageKey } from "./pages/types";
import { TryAgainPage } from "./review/try-again-page";
import { TryAgainCountsContext, playerFor, studentStore, trackLabel, tryAgainCounts, useStudent } from "../student-store";
import type { RegionHud, Subject } from "../types";

export function LivingIslandsLive({ live }: { live: LiveApp }) {
  const student = useStudent();
  const [appRef, device] = useMeasuredDevice<HTMLDivElement>();
  const compact = isCompact(device);
  const [subject, setSubject] = useState<Subject>("maths");
  const [page, setPage] = useState<{ key: PageKey; tab?: string; subject?: Subject; n: number }>({ key: "map", n: 0 });
  const [goTo, setGoTo] = useState<{ subject: Subject; n: number }>();
  const [liteOn, setLiteOn] = useState(false);
  const player = useMemo(() => playerFor(student.profile, { streakDays: live.streakDays }), [student.profile, live.streakDays]);
  const stage = stageForLevel(player.level);
  const map = useMemo(() => {
    const base = buildMap(player, live.progress, subject);
    const track = trackLabel(student.profile.track);
    const withTrack = (hud: RegionHud): RegionHud => ({ ...hud, eyebrow: `${hud.eyebrow} · ${track}` });
    const up = base.regions.maths.upNext;
    const after = live.reviewDue > 0 ? [{ label: `Review (${live.reviewDue})`, target: "try-again" }] : [];
    return {
      ...base,
      regions: {
        ...base.regions,
        maths: {
          ...base.regions.maths,
          hud: withTrack(base.regions.maths.hud),
          levels: base.regions.maths.levels?.map(withTrack),
          upNext: { ...up, after },
        },
      },
    };
  }, [player, live.progress, live.reviewDue, student.profile.track, subject]);
  const due = tryAgainCounts(live.reviewDue, []);
  const lite = useMemo(() => ({ lite: liteOn, state: { on: liteOn, auto: false }, setOn: setLiteOn }), [liteOn]);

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
    const result = live.open(target);
    if (result !== false) return typeof result === "string" ? result : undefined;
    const [head, arg] = target.split(":");
    if (head === "map") navigate("map");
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
                <ParentNameContext.Provider value="your parent">
                  <div ref={appRef} data-look={WORLD_LOOK} className={`li-final fixed inset-0 z-[200] flex overflow-hidden bg-white font-ns ${compact ? "flex-col" : ""}`}>
                    {!compact && <Rail active={railActive} player={player} stage={stage} due={live.reviewDue} streakLabel={streakLabel} onPick={pick} onChip={(key) => action(key)} />}
                    {compact && <TopBar player={player} stage={stage} streakLabel={streakLabel} onChip={(key) => action(key)} />}
                    <main data-li-app className={compact ? "relative min-h-0 min-w-0 flex-1 overflow-hidden" : "relative min-w-0 flex-1 p-3"}>
                      {page.key === "plan" && <PlanPage key={page.n} {...pageProps} />}
                      {page.key === "practise" && <PractisePage key={page.n} {...pageProps} tab={page.tab} />}
                      {page.key === "me" && <MePage key={page.n} {...pageProps} tab={page.tab} onTab={meTab} />}
                      {page.key === "try-again" && <TryAgainPage key={page.n} {...pageProps} live={live.review} tab={page.tab === "later" || page.tab === "cleared" ? page.tab : undefined} />}
                      {page.key === "streak" && <StreakPage key={page.n} {...pageProps} />}
                      <div className={compact ? "absolute inset-0" : "h-full min-h-0 overflow-hidden rounded-[20px] bg-[#a8e0d7]"} style={page.key === "map" ? undefined : { display: "none" }} inert={page.key !== "map"}>
                        <LayerHiddenContext.Provider value={page.key !== "map"}>
                          <SubjectMap map={map} goTo={goTo} onSubjectChange={setSubject} onAction={action} />
                        </LayerHiddenContext.Provider>
                      </div>
                      {student.toast && <div role="status" className="absolute inset-x-3 bottom-4 z-50 rounded-xl bg-ns-dark px-4 py-2 text-center font-bold text-white">{student.toast.text}</div>}
                    </main>
                    {compact && <BottomBar active={railActive} due={live.reviewDue} onPick={pick} />}
                  </div>
                </ParentNameContext.Provider>
              </FinalContext.Provider>
            </LiteContext.Provider>
          </TryAgainCountsContext.Provider>
        </LookContext.Provider>
      </DeviceContext.Provider>
    </LiveDataContext.Provider>
  );
}
