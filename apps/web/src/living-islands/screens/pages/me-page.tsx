"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import { studentStore } from "../../student-store";
import { useFocusLook } from "../../lib/look";

import { HornbillPortrait } from "../../components/hornbills";
import { PageFrame } from "../../components/page-frame";
import { CompactPage, SCROLL_HINT, useCompact } from "../../components/compact";
import { BadgesTab } from "./me/badges-league-tabs";
import { LeagueLive } from "../league/league-live";
import { LeagueTab } from "../league/league-screen";
import { ProfileLive } from "./me/profile-live";
import { ProfileTab } from "./me/profile-tab";
import { ProgressTab, type ProgSubject } from "./me/progress-tab";
import { ReadinessTab } from "./me/readiness-tab";
import { SettingsTab } from "./me/settings-tab";
import type { PageProps } from "./types";
import { TutorsTab } from "../tutoring/student-tutors";
import { PAGE_TITLE } from "../../components/calm/calm";
import { card, useTabs } from "./me/ui";
import { useLiveData } from "../../api/live-data";
import { liveMeTab } from "../../api/live-routes";

/* ------------------------------------------------------------------------------------------------
 * The Me page (prototype v24/v25 renderPage for "me": title, the tab bar and each tab).
 *   Profile:   the hornbill, "Your progress" by subject, wardrobe, ranks
 *   Progress:  All | English | Maths | GAT, opening on the map's subject
 *   Readiness: the readiness check (sample report until the API is wired up)
 *   Badges, League (phase 22, screens/league), Settings
 * Buttons whose screen isn't on this page call onAction (see the report for the targets); if it returns a line,
 * the hornbill says it in a bubble at the bottom right.
 * Audit fixes (2 Dec 2026, batch 3): F-056 the tabs follow the ARIA tabs pattern (useTabs: arrow keys, roving
 * tabindex, a tabpanel) and are 44px tall on every size. F-040 the note after a button uses the one toast motion
 * (opacity plus a 12px rise, 200ms in, 150ms out) and keeps its text while it fades, so no empty pill shows.
 * ---------------------------------------------------------------------------------------------- */

const ALL_TABS: [string, string][] = [["profile", "Profile"], ["progress", "Progress"], ["readiness", "Readiness"], ["tutors", "Tutors"], ["badges", "Badges"], ["league", "League"], ["settings", "Settings"]];
const TITLE: Record<string, string> = { progress: "Your progress", readiness: "Readiness check", tutors: "Your tutors", badges: "Badges", league: "League", settings: "Settings" };

export function MePage(props: PageProps & { tab?: string; /** phase 22: tells the shell, so the rail shows League on the League tab */ onTab?: (tab: string) => void }) {
  /* port slice 6: in the app only the tabs that read the API (Profile, Progress, Settings) */
  const live = useLiveData();
  const TABS = live ? ALL_TABS.filter(([k]) => liveMeTab(k, { league: !!live.league })) : ALL_TABS;
  const { map, progress, stage } = props;
  const player = map.player;
  const firstName = player.displayName.split(" ")[0] ?? player.displayName;
  const [tab, setTab] = useState(props.tab && TABS.some((t) => t[0] === props.tab) ? props.tab : "profile");
  const [subj, setSubj] = useState<ProgSubject>(props.subject);
  const [subjFresh, setSubjFresh] = useState(false);
  const [outfit, setOutfit] = useState<string>(player.equippedOutfit ?? (player.level >= 3 ? "scarf" : ""));
  const [readiness, setReadiness] = useState(false);
  /* F-040: the text stays while the note fades out; `sayOn` is what shows or hides it */
  const [say, setSay] = useState<string>("");
  const [sayOn, setSayOn] = useState(false);
  /* phase 35: in Focus the note after a button has no hornbill (Explorer keeps it) */
  const bird = !useFocusLook();

  useEffect(() => { if (props.tab && TABS.some((t) => t[0] === props.tab)) setTab(props.tab); }, [props.tab]);
  const onTab = props.onTab;
  useEffect(() => { onTab?.(tab); }, [tab, onTab]);
  useEffect(() => { setSubj(props.subject); setSubjFresh(false); }, [props.subject]);
  const [sayN, setSayN] = useState(0);
  useEffect(() => {
    if (!sayN) return;
    const t = setTimeout(() => setSayOn(false), 3200);
    return () => clearTimeout(t);
  }, [sayN]);

  const act = (target: string) => { const r = props.onAction(target); if (typeof r === "string" && r) { setSay(r); setSayOn(true); setSayN((n) => n + 1); } };
  const tabs = useTabs(TABS.map((t) => t[0]), tab, setTab);
  const goMap = () => props.onNavigate("map");
  const openProgress = (s: ProgSubject) => { setSubj(s); setSubjFresh(false); setTab("progress"); };
  const pickSubject = (s: ProgSubject) => { setSubj(s); setSubjFresh(true); };

  const compact = useCompact();
  let body: ReactNode;
  if (tab === "progress")
    body = <ProgressTab player={player} progress={progress} subject={subj} onSubject={pickSubject} fresh={subjFresh} readiness={readiness} onTab={setTab} act={act} goMap={goMap} mastery={props.mastery} />;
  else if (tab === "readiness") body = live ? (
    <div className={`${card("left-10 top-[156px] w-[1200px]", { gap: "gap-0", pad: "p-6" }, compact)} items-start text-ns-ink`}>
      <h2 className="text-[22px] font-bold">Readiness check</h2>
      <p className="mt-3 text-[16px]">Open your readiness check and report.</p>
      <button className="mt-5 min-h-11 rounded-[12px] bg-[#0f3d40] px-5 font-bold text-white" type="button" onClick={() => act("readiness")}>Open readiness</button>
    </div>
  ) : <ReadinessTab stage={stage} firstName={firstName} shown={readiness} onShowSample={() => setReadiness(true)} act={act} />;
  else if (tab === "tutors") body = <TutorsTab act={act} />;
  else if (tab === "badges") body = <BadgesTab act={act} />;
  else if (tab === "league") body = live ? live.league && <LeagueLive league={live.league} /> : <LeagueTab act={act} />;
  else if (tab === "settings") body = <SettingsTab player={player} act={act} />;
  else if (live) body = <ProfileLive live={live} player={player} progress={progress} stage={stage} act={act} onProgress={() => setTab("progress")} onMap={(s) => props.onNavigate("map", s ? { subject: s } : undefined)} />;
  else body = <ProfileTab player={player} progress={progress} stage={stage} outfit={outfit} onWear={(k) => { setOutfit(k); studentStore.setOutfit(k as never); }} onOpenProgress={openProgress} />;

  /* phone: a tab opened from elsewhere (Me > Tutors) is scrolled into the tab row */
  const tabRow = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = tabRow.current, b = el?.querySelector<HTMLElement>("[aria-selected=true]");
    if (el && b && b.offsetLeft + b.offsetWidth > el.clientWidth + el.scrollLeft) el.scrollLeft = b.offsetLeft - 16;
  }, [tab, compact]);
  /* F-040: the one toast motion (same as the landing's): opacity plus a 12px rise, 200ms in, about 150ms out */
  const TOAST_MOTION = `transition-[opacity,translate] motion-reduce:transition-none ${sayOn ? "translate-y-0 opacity-100 duration-200 ease-[cubic-bezier(.23,1,.32,1)]" : "translate-y-3 opacity-0 duration-150 ease-out"}`;
  if (compact) return (
    <PageFrame layer="pageL" label="Me">
      <CompactPage title={tab === "profile" ? `Hello, ${firstName}` : TITLE[tab]}
        overlay={
          <div className={`pointer-events-none absolute inset-x-3 bottom-3 z-30 flex items-center gap-2 rounded-[16px] border border-[#e4e1d8] bg-white px-3 py-2 shadow-[0_12px_32px_rgb(15_61_64/0.10)] ${TOAST_MOTION} ${say ? "" : "invisible"}`} role="status" aria-live="polite">
            {bird && say && <HornbillPortrait stage={stage} size={44} mood="happy" />}<span className="text-[15px] font-bold">{say}</span>
          </div>
        }>
        <div ref={tabRow}
          className={`-mx-4 -mt-1 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] ${SCROLL_HINT}`} {...tabs.list("Me")}>
          {TABS.map(([k, label]) => (
            <button key={k} {...tabs.tab(k)}
              className={`flex min-h-11 flex-none cursor-pointer items-center gap-[6px] rounded-[16px] border-2 border-b-4 px-4 py-2 text-[16px] font-extrabold text-ns-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40] transition-transform duration-100 active:not-disabled:translate-y-[2px] active:not-disabled:border-b-2 motion-reduce:transition-none motion-reduce:active:not-disabled:translate-y-0 ${k === tab ? "border-[#f2a93b] bg-[#fdebc8]" : "border-[#e2d5b8] bg-white"}`}>
              {label}
            </button>
          ))}
        </div>
        <div className="relative flex flex-col gap-4 rounded-[16px] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40]" {...tabs.panel()}>{body}</div>
      </CompactPage>
    </PageFrame>
  );

  return (
    <PageFrame layer="pageL" label="Me">
      <div className="absolute inset-0">
        <div className="absolute left-10 top-7 flex w-[700px] flex-col gap-1">
          <h1 className={`${PAGE_TITLE} !text-[36px]`}>{tab === "profile" ? `Hello, ${firstName}` : TITLE[tab]}</h1>
        </div>
        <div className="absolute left-10 top-24 z-[3] flex gap-2" {...tabs.list("Me")}>
          {TABS.map(([k, label]) => (
            <button key={k} {...tabs.tab(k)}
              className={`flex min-h-11 cursor-pointer items-center gap-[6px] rounded-[16px] border-2 border-b-4 px-4 py-2 text-[15px] font-extrabold text-ns-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40] transition-transform duration-100 active:not-disabled:translate-y-[2px] active:not-disabled:border-b-2 motion-reduce:transition-none motion-reduce:active:not-disabled:translate-y-0 ${k === tab ? "border-[#f2a93b] bg-[#fdebc8]" : "border-[#e2d5b8] bg-white"}`}>
              {label}
            </button>
          ))}
        </div>
        <div className="pointer-events-none absolute inset-0 focus-visible:outline-3 focus-visible:-outline-offset-4 focus-visible:outline-[#0f3d40] *:pointer-events-auto" {...tabs.panel()}>{body}</div>
        <div className={`pointer-events-none flex items-center gap-[10px] ${TOAST_MOTION} ${say ? "" : "invisible"}`} role="status" aria-live="polite" style={{ position: "absolute", right: 40, bottom: 24, width: "auto", zIndex: 6 }}>
          {bird && say && <HornbillPortrait stage={stage} size={56} mood="happy" />}
          {say && <span className="relative max-w-[300px] rounded-[16px] border border-[#e4e1d8] bg-white px-4 py-[10px] text-center text-[16px] font-bold text-ns-ink shadow-[0_12px_32px_rgb(15_61_64/0.10)]">{say}</span>}
        </div>
      </div>
    </PageFrame>
  );
}
