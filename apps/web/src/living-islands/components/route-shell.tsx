"use client";
/* The app shell for a Living Islands screen that has its own route (the Mixed problems islands and the maths mocks):
 * the rail on laptop, the top and bottom bars on phone and tablet, the cream study page and the study look. The rail
 * and bars link back into the map's shell ("/home?page=practise"), so the learner always has the same way around.
 * Their page pieces (cards, buttons, titles) are in ./route-shell-styles.ts. */
import { useRouter } from "next/navigation";
import { useMemo, type ReactNode } from "react";

import { stageForLevel } from "../art/hornbill-art";
import { LookContext, STUDY_LOOK, WORLD_LOOK } from "../lib/look";
import { StudentSession } from "../lib/student-session";
import { DeviceContext, isCompact, useMeasuredDevice } from "../lib/viewport";
import { studentProfileFromApi, type ApiProfile } from "../api/profile";
import type { ApiPreferences } from "../api/progress";
import { playerFor, studentStore, useStudent } from "../student-store";
import { BottomBar, TopBar } from "./app-bars";
import { Rail, type LiveNav, type RailActive, type RailKey } from "./rail";

const PAGES: Partial<Record<RailKey, string>> = { plan: "plan", practise: "practise", me: "me" };


export function RouteShell({ studentId, today, learner, streakDays = null, active = "map", children }: {
  studentId: string;
  today: string;
  /** Days in a row, as the map counts them (lib/server/streak.ts). Null when unknown: the chip then says "Streak". */
  streakDays?: number | null;
  /** The signed-in learner, so the rail shows their own hornbill and its name. */
  learner: { profile: ApiProfile; preferences: ApiPreferences | null };
  /** The rail and bottom bar tab shown as current. */
  active?: RailActive;
  children: ReactNode;
}) {
  return (
    <StudentSession studentId={studentId} today={today} onStart={() => studentStore.setProfile(studentProfileFromApi(learner.profile, learner.preferences))} fallback={<p role="status" className="p-8 text-center">Loading</p>}>
      <Shell active={active} streakDays={streakDays}>{children}</Shell>
    </StudentSession>
  );
}

function Shell({ active, streakDays, children }: { active: RailActive; streakDays: number | null; children: ReactNode }) {
  const student = useStudent();
  const router = useRouter();
  const [ref, device] = useMeasuredDevice<HTMLDivElement>();
  const compact = isCompact(device);
  const player = useMemo(() => playerFor(student.profile), [student.profile]);
  const stage = stageForLevel(player.level);
  const nav: LiveNav = { hornbillName: student.profile.hornbillName, league: false };
  const known = streakDays !== null;
  const streakLabel = known ? `${streakDays} ${streakDays === 1 ? "day" : "days"}` : "Streak";
  const go = (key: RailKey) => router.push(PAGES[key] ? `/home?page=${PAGES[key]}` : "/home");
  return (
    <DeviceContext.Provider value={device}>
      <LookContext.Provider value={STUDY_LOOK}>
        <div ref={ref} data-look={WORLD_LOOK} className={`li-final fixed inset-0 z-[200] flex overflow-hidden bg-white font-ns ${compact ? "flex-col" : ""}`}>
          {!compact && <Rail active={active} player={player} stage={stage} streakLabel={streakLabel} streakDim={!known} onPick={go} onChip={() => go("map")} live={nav} />}
          {compact && <TopBar player={player} stage={stage} streakLabel={streakLabel} streakDim={!known} onChip={() => go("map")} onMe={() => go("me")} live={nav} />}
          <main id="main-content" data-li-app data-ui="study" className={compact ? "min-h-0 min-w-0 flex-1 overflow-y-auto bg-[#fffaf0]" : "min-w-0 flex-1 overflow-hidden p-3"}>
            {compact ? children : <div className="h-full overflow-y-auto rounded-[20px] bg-[#fffaf0]">{children}</div>}
          </main>
          {compact && <BottomBar active={active} onPick={go} live={nav} />}
        </div>
      </LookContext.Provider>
    </DeviceContext.Provider>
  );
}
