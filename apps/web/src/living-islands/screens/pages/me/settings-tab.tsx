/* Me > Settings (prototype settingsTab, sw() and the delete-account box from wirePages). Switches and fields are local
 * state for now; saving them is backend work. */
import { useContext, useEffect, useRef, useState } from "react";

import type { Player } from "../../../types";
import { GOOGLE_EMAIL, QUESTION_REPORTS_SENT, SELECTION_TEST, SELECTION_TESTS } from "./data";
import { parentLinksLine, useParentStore } from "../../parent/parent-store";
import { h2, kb, small, useCard } from "./ui";
import { celebrateStore, useCelebrateSetting } from "../../misc/celebrate-store";
import { LiteContext } from "../../../lib/viewport";
import { audioContext, soundsStore, useSoundsSetting } from "../../../lib/audio";
import { playSfx } from "../../../lib/sfx";
import { buzz, buzzNote, deviceBuzzSupport, hapticsStore, useHapticsSetting } from "../../../lib/haptics";
import { useCompact } from "../../../components/compact";
import { studentStore, useHornbillName, useTestMonth } from "../../../student-store";
import { leagueStore, useLeague, useLeagueAccess } from "../../league/league-store";
import { accessLine, showsMe } from "../../league/league-rules";
import { Avatar, NameSheet } from "../../league/league-screen";
import { useLiveData } from "../../../api/live-data";
import { ApiRequestError } from "@/lib/api/errors";

const FLD = "flex flex-col gap-1 text-[13px] font-extrabold text-ns-ink";
const FIELD = "rounded-[12px] border-2 border-[#e2d5b8] bg-white px-[10px] py-2 text-[15px] text-ns-ink";
const INPUT = `${FIELD} font-bold read-only:bg-[#f6f1e4] read-only:text-[#4e6667] focus-visible:outline-3 focus-visible:outline-offset-1 focus-visible:outline-[#f2a93b]`;
const NOTE = "text-[13px] font-bold not-italic text-[#4e6667]";
const REP = "flex items-center justify-between gap-[10px] border-t-2 border-dashed border-[#f1e4c6] pt-[10px]";

type SwitchKey = "sounds" | "buzz" | "music" | "celebrate" | "reminder" | "league" | "pause";
const SWITCHES: { key: SwitchKey; label: string; sub: string }[] = [
  { key: "sounds", label: "Sounds", sub: "Soft sound effects: right answers, hints, finished lessons, level ups, badges, the hornbill and sailing. Off to start." },
  { key: "buzz", label: "Phone buzz", sub: "A soft tap on a right answer and on level ups, badges and streaks. Never on a mistake." },
  { key: "music", label: "Music", sub: "Calm music on the map and islands only. Off to start." },
  { key: "celebrate", label: "Celebrations", sub: "Confetti and the hornbill dance. Turns off by itself if your device reduces motion." },
  { key: "reminder", label: "Streak reminder", sub: "One gentle message at 7 pm if you haven't practised." },
  { key: "league", label: "Show me in the league", sub: "Others see only your league name, avatar and points." },
  { key: "pause", label: "Holiday pause", sub: "For exams or trips. Your streak waits until you switch it off." },
];

export function SettingsTab({ player, act }: { player: Player; act: (target: string) => void }) {
  const [sw0, setSw] = useState<Record<Exclude<SwitchKey, "buzz">, boolean>>(() => ({ sounds: false, music: false, celebrate: true, reminder: true, league: false, pause: false }));
  /* Celebrations is the one switch that already does something (G30): it lives in celebrate-store */
  const celebrate = useCelebrateSetting();
  /* phase 22: "Show me in the league" lives in league-store; it is off (and can't be turned on) while the parent's
     switch is off, or for an under 13 before the parent turns the league on (QA: it used to be on by default) */
  const league = useLeague(), access = useLeagueAccess();
  const [naming, setNaming] = useState(false);
  /* Sounds is shared with the Demo menu and the music button (lib/audio.ts soundsStore); turning it on plays "pop" */
  const sounds = useSoundsSetting();
  /* Phone buzz (lib/haptics.ts, trial 28 Dec): on to start where the phone can buzz; on a phone that can't (newer
     iPhones, Firefox) it is off and greyed out with a short note saying why; on a laptop the row is left out (there
     is nothing to switch, and the laptop card has no room to spare). Turning it on gives one tap you can feel. */
  const buzzOn = useHapticsSetting(), buzzSupport = deviceBuzzSupport(), noBuzz = buzzSupport !== "yes";
  const turnBuzz = () => { hapticsStore.set(!buzzOn); if (!buzzOn) buzz("light"); };
  const sw = { ...sw0, sounds, buzz: buzzOn, celebrate, league: showsMe(access, league.showMe) };
  const turnSounds = () => { audioContext(); soundsStore.set(!sounds); if (!sounds) playSfx("pop"); };
  const flip = (k: SwitchKey) => (k === "sounds" ? turnSounds() : k === "buzz" ? turnBuzz() : k === "celebrate" ? celebrateStore.set(!celebrate) : k === "league" ? leagueStore.setShowMe(!sw.league) : setSw((o) => ({ ...o, [k]: !o[k] })));
  const [name, setName] = useState(player.displayName);
  /* the test month lives with the student, so Plan, Try again and the parent's report count to the same day (QA T2-05) */
  const test = useTestMonth() || SELECTION_TEST;
  /* port slice 6: in the app the test month and the hornbill's name are saved on the server */
  const live = useLiveData();
  const compact = useCompact();
  const hornbill = useHornbillName();
  const [birdName, setBirdName] = useState(hornbill);
  const [saving, setSaving] = useState<"" | "saving" | "saved" | "error">("");
  /* the server's reason when it refuses a name ("Use 1 to 24 letters and spaces only."): trying again would never work */
  const [refused, setRefused] = useState<string | null>(null);
  const save = async (change: { hornbillName?: string; testMonth?: string }) => {
    if (!live) return;
    setSaving("saving");
    setRefused(null);
    try { await live.savePreferences(change); setSaving("saved"); } catch (e) {
      setSaving("error");
      if (e instanceof ApiRequestError && e.status === 422 && e.code.startsWith("hornbill_name_")) setRefused(e.message);
    }
  };
  const setTest = (m: string) => { studentStore.setTestMonth(m); void save({ testMonth: m }); };
  const savedLine = saving === "saving" ? "Saving..." : saving === "saved" ? "Saved." : saving === "error" ? refused ?? "Could not save. Try again." : null;
  const [delOpen, setDelOpen] = useState(false);
  const parentState = useParentStore();
  const [delText, setDelText] = useState("");
  /* phase 19: Lite mode (lib/viewport.ts LiteContext) */
  const lite = useContext(LiteContext);
  const delIn = useRef<HTMLInputElement>(null);
  const card = useCard();
  const subOf = (s: (typeof SWITCHES)[number]) => (live && s.key === "sounds" ? "Soft sound effects: right answers, hints and sailing. Off to start." : s.sub);
  useEffect(() => { if (delOpen) delIn.current?.focus(); }, [delOpen]);

  return (
    <>
      {/* The live Account card has more in it, so it takes the full height and Leave moves to the right column. */}
      <div className={card(live ? "left-10 top-[156px] h-[618px] w-[560px]" : "left-10 top-[156px] h-[458px] w-[560px]")}>
        <h2 className={h2()}>Account</h2>
        <label className={FLD}><span>Display name</span><input className={INPUT} type="text" value={name} maxLength={30} readOnly={!!live} onChange={(e) => setName(e.target.value)} /></label>
        {live && (
          <form className={FLD} onSubmit={(e) => { e.preventDefault(); const n = birdName.trim(); if (n) void save({ hornbillName: n }); }}>
            <label htmlFor="li-hornbill-name">Hornbill&apos;s name</label>
            <span className="flex gap-2">
              <input id="li-hornbill-name" className={`${INPUT} min-w-0 flex-1`} type="text" value={birdName} maxLength={24} onChange={(e) => setBirdName(e.target.value)} />
              <button type="submit" className={kb("g", "sm")} disabled={saving === "saving" || !birdName.trim() || birdName.trim() === hornbill}>Save name</button>
            </span>
          </form>
        )}
        {live && savedLine && <span role="status" className={NOTE}>{savedLine}</span>}
        <label className={FLD}><span>Google account</span><input className={INPUT} type="text" value={live?.email ?? GOOGLE_EMAIL} readOnly /><em className={NOTE}>You sign in with this account. It cannot be changed here.</em></label>
        <label className={FLD}><span>Intake</span><input className={INPUT} type="text" value={player.intake} readOnly /><em className={NOTE}>To change your intake, message the NextScholar team. Your progress stays with this course.</em></label>
        <label className={FLD}>
          <span>Selection test</span>
          <select className={`${FIELD} font-extrabold`} value={test} onChange={(e) => setTest(e.target.value)}>{SELECTION_TESTS.map((x) => <option key={x}>{x}</option>)}</select>
          <em className={NOTE}>Your study plan counts down to this.</em>
        </label>
      </div>

      <div className={card(live ? "left-[620px] top-[156px] h-[430px] w-[620px]" : "left-[620px] top-[156px] h-[618px] w-[620px]", { gap: "gap-[3px]" })}>
        <h2 className={h2()}>{live ? "Sound and motion" : "Game settings"}</h2>
        {SWITCHES.filter((s) => (!live || s.key === "sounds" || s.key === "buzz" || s.key === "celebrate") && (s.key !== "buzz" || buzzSupport !== "no-desktop")).map((s) => {
          /* QA T2-27: Lite mode means no music, so the Music switch is off and can't be turned on */
          const liteMusic = s.key === "music" && lite.lite;
          const leagueOff = s.key === "league" && access !== "on";
          const buzzOff = s.key === "buzz" && noBuzz;
          const on = liteMusic || buzzOff ? false : sw[s.key];
          return (
            <div key={s.key} className="flex items-center justify-between gap-[14px] rounded-[16px] border-2 border-[#efe4cc] bg-white px-3 py-[5px]">
              {s.key === "league" && !leagueOff && <Avatar id={league.avatar} size={30} />}
              <div className="flex min-w-0 flex-1 flex-col"><b className="text-[15px] text-ns-ink">{s.label}</b><span className={small("text-[13px]", "leading-[1.3]")}>{liteMusic ? "Off in Lite mode." : buzzOff ? buzzNote(buzzSupport) : leagueOff ? accessLine(access) : s.key === "league" ? `As ${league.nickname}. Others see only that and your points.` : subOf(s)}</span></div>
              {s.key === "league" && !leagueOff && <button type="button" className={kb("g", "sm", "flex-none")} onClick={() => setNaming(true)} aria-label="Change your league name">Change</button>}
              <button type="button" role="switch" aria-checked={on} aria-label={s.label} disabled={liteMusic || leagueOff || buzzOff} onClick={() => flip(s.key)}
                className={`relative h-[30px] w-[52px] flex-none cursor-pointer rounded-full border-[3px] border-ns-dark p-0 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40] disabled:cursor-not-allowed disabled:opacity-50 ${on ? "bg-[#2fb5a5]" : "bg-[#e8e3d6]"}`}>
                <i className={`absolute left-[2px] top-[2px] h-5 w-5 rounded-full border-2 border-ns-dark bg-white [transition:transform_.18s] motion-reduce:[transition:none] ${on ? "[transform:translateX(22px)]" : ""}`} />
              </button>
            </div>
          );
        })}
        <div className="flex items-center justify-between gap-[14px] rounded-[16px] border-2 border-[#efe4cc] bg-white px-3 py-[3px]">
          <div className="flex flex-col"><b className="text-[15px] leading-[1.25] text-ns-ink">Lite mode</b><span className={small("text-[13px]", "leading-[1.2]")}>{lite.state.auto && !lite.state.on ? "On by itself: your phone asks to save data or reduce motion. Less motion and no music." : "Less motion and no music. Turns on by itself if your phone asks to save data or reduce motion."}</span></div>
          <button type="button" role="switch" aria-checked={lite.lite} aria-label="Lite mode" onClick={() => lite.setOn(!lite.state.on)}
            className={`relative h-[30px] w-[52px] flex-none cursor-pointer rounded-full border-[3px] border-ns-dark p-0 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40] ${lite.lite ? "bg-[#2fb5a5]" : "bg-[#e8e3d6]"}`}>
            <i className={`absolute left-[2px] top-[2px] h-5 w-5 rounded-full border-2 border-ns-dark bg-white [transition:transform_.18s] motion-reduce:[transition:none] ${lite.lite ? "[transform:translateX(22px)]" : ""}`} />
          </button>
        </div>
        {live && <ParentCodeRow />}
        {live && <div className={`${REP} mt-auto`}>
          <div><b className="text-[15px] text-ns-ink">Try again</b><span className={small("text-[13px]", "block")}>See questions due today, coming back later and cleared.</span></div>
          <button className={kb("g")} type="button" onClick={() => act("review-list")}>Open</button>
        </div>}
        {!live && <div className={`${REP} mt-auto`}>
          <div><b className="text-[15px] text-ns-ink">Your parent and shared links</b><span className={small("text-[13px]", "block")}>{parentLinksLine(parentState)}</span></div>
          <button className={kb("g")} type="button" onClick={() => act("shared-links")}>Open</button>
        </div>}
        <div className={REP}>
          <div><b className="text-[15px] text-ns-ink">Your question reports</b><span className={small("text-[13px]", "block")}>{live ? "See what happened to each report." : `${QUESTION_REPORTS_SENT} sent. See what happened to each one.`}</span></div>
          <button className={kb("g")} type="button" onClick={() => act("question-reports")}>Open</button>
        </div>
      </div>

      {naming && <NameSheet onClose={() => setNaming(false)} />}
      {/* credits (GitHub picks trial, 28 Dec 2026): Hero Patterns artwork is CC BY 4.0, which asks for a visible credit */}
      <p data-credits className={compact ? "order-last m-0 text-[13px] text-[#4e6667]" : "absolute left-10 top-[780px] m-0 text-[13px] leading-[16px] text-[#4e6667]"}>
        Background patterns: Hero Patterns by Steve Schoger (<a className="underline underline-offset-2" href="https://heropatterns.com" target="_blank" rel="noopener noreferrer">heropatterns.com</a>),{" "}
        <a className="underline underline-offset-2" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>
      </p>
      <div className={card(live ? "left-[620px] top-[602px] h-[172px] w-[620px]" : `left-10 w-[560px] ${delOpen ? "top-[380px] z-[2] h-[394px]" : "top-[630px] h-[144px]"}`)}>
        <h2 className={h2()}>Leave</h2>
        <div>
          {live
            ? <form action="/auth/signout" method="post"><button className={kb("g")} type="submit">Sign out</button></form>
            : <button className={kb("g")} type="button" onClick={() => { setDelOpen(false); act("sign-out"); }}>Sign out</button>}
          {!live && <button className={kb("dz")} type="button" onClick={() => { setDelOpen(true); setDelText(""); }}>Delete account</button>}
        </div>
        {live && <p className={small()}>To delete your account and your work, ask your parent to email <a className="underline" href="mailto:nextscholar1@gmail.com">nextscholar1@gmail.com</a>.</p>}
        {delOpen && (
          <div className="flex flex-col gap-[6px] rounded-[12px] border-2 border-[#e8b7ae] bg-[#fff4f1] px-3 py-2">
            <b>Delete your account?</b>
            <span className={small()}>Removes your profile, answers and progress for good. This cannot be undone.</span>
            <label className={FLD}><span>Type DELETE to confirm</span><input className={INPUT} ref={delIn} type="text" autoComplete="off" value={delText} onChange={(e) => setDelText(e.target.value)} /></label>
            <div>
              <button className={kb("dz")} type="button" disabled={delText !== "DELETE"} onClick={() => { setDelOpen(false); act("delete-account"); }}>Delete for good</button>
              <button className={kb("g")} type="button" onClick={() => setDelOpen(false)}>Keep my account</button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

/** A one-time code the student gives a parent, who enters it on the parent page to link. The server keeps codes
 * only as hashes, so this device remembers the code it was shown and shows it again while it is still the live one. */
const CODE_KEY = "ns-parent-code";
type ParentCode = { code: string; expires_at: string };
type LinkedParent = { guardian_id: string; display_name: string | null; linked_at: string };
type LinkStatus = { code_expires_at: string | null; parents: LinkedParent[] };
const parentName = (parent: LinkedParent) => parent.display_name ?? "your parent";

const sameMoment = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) < 1000;
const until = (iso: string) => new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));

function keptCode(): ParentCode | null {
  try {
    const kept = JSON.parse(window.localStorage.getItem(CODE_KEY) ?? "null") as ParentCode | null;
    return kept && typeof kept.code === "string" && typeof kept.expires_at === "string" ? kept : null;
  } catch { return null; }
}

export function ParentCodeRow() {
  const [code, setCode] = useState<ParentCode | null>(null);
  // A live code this device can't show (made on another device, or before this change): only its end time is known.
  const [earlier, setEarlier] = useState<string | null>(null);
  const [parents, setParents] = useState<LinkedParent[]>([]);
  // Removing a parent asks once more first: they stop seeing progress at once.
  const [removing, setRemoving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);

  useEffect(() => {
    let gone = false;
    fetch("/api/v1/me/parent-link", { cache: "no-store", headers: { Accept: "application/json" } })
      .then((response) => (response.ok ? response.json() as Promise<LinkStatus> : null))
      .then((status) => {
        if (gone || !status) return;
        setParents(status.parents);
        const kept = keptCode();
        if (status.code_expires_at && kept && sameMoment(kept.expires_at, status.code_expires_at)) setCode(kept);
        else {
          if (kept) window.localStorage.removeItem(CODE_KEY);
          setEarlier(status.code_expires_at);
        }
      })
      .catch(() => {});
    return () => { gone = true; };
  }, []);

  const share = async () => {
    // A double tap made two live codes; only one request at a time.
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/v1/me/parent-link-code", { method: "POST", cache: "no-store", headers: { Accept: "application/json" } });
      if (!response.ok) throw new Error("No code right now. Try again in a moment.");
      const made = await response.json() as ParentCode;
      setCode(made);
      setEarlier(null);
      try { window.localStorage.setItem(CODE_KEY, JSON.stringify(made)); } catch { /* Private mode: shown until reload. */ }
    } catch (caught) { setError(caught instanceof Error ? caught.message : String(caught)); }
    finally { sending.current = false; setBusy(false); }
  };
  const remove = async (parent: LinkedParent) => {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/v1/me/parent-links/${encodeURIComponent(parent.guardian_id)}`,
        { method: "DELETE", cache: "no-store", headers: { Accept: "application/json" } });
      // 404: already removed (another device); either way they are no longer linked.
      if (!response.ok && response.status !== 404) throw new Error("Could not remove them right now. Try again in a moment.");
      setParents((current) => current.filter((item) => item.guardian_id !== parent.guardian_id));
      setRemoving(null);
    } catch (caught) { setError(caught instanceof Error ? caught.message : String(caught)); }
    finally { sending.current = false; setBusy(false); }
  };
  const linked = parents.length ? `Linked to ${parents.map(parentName).join(" and ")}. ` : "";
  const replaces = code || earlier ? " A new code ends the one you have now." : "";
  return (
    <>
    <div className={REP}>
      <div>
        <b className="text-[15px] text-ns-ink">Your parent</b>
        <span className={small("text-[13px]", "block")}>
          {error ?? (code
            ? <>{linked}Ask your parent to open <b>{window.location.origin}/parent</b> and enter <b className="tracking-wide">{code.code}</b>. It works once, until {until(code.expires_at)}.{replaces}</>
            : earlier
              ? <>{linked}You made a code earlier that works until {until(earlier)}.{replaces}</>
              : `${linked}Share a code so ${parents.length ? "another parent" : "your parent"} can see your progress.`)}
        </span>
      </div>
      <button className={kb("g")} type="button" disabled={busy} onClick={() => void share()}>{code || earlier ? "New code" : "Share a code"}</button>
    </div>
    {parents.map((parent) => (
      <div className={REP} key={parent.guardian_id}>
        <div>
          <b className="text-[15px] text-ns-ink">{parentName(parent)}</b>
          <span className={small("text-[13px]", "block")}>
            {removing === parent.guardian_id
              ? `Remove ${parentName(parent)}? They will stop seeing your progress straight away.`
              : `Linked ${until(parent.linked_at)}. Don't know them? Remove them.`}
          </span>
        </div>
        {removing === parent.guardian_id
          ? <span className="flex gap-2">
              <button className={kb("g")} type="button" disabled={busy} onClick={() => setRemoving(null)}>Keep</button>
              <button className={kb("dz")} type="button" disabled={busy} onClick={() => void remove(parent)}>Remove {parentName(parent)}</button>
            </span>
          : <button className={kb("g")} type="button" disabled={busy} onClick={() => setRemoving(parent.guardian_id)} aria-label={`Remove ${parentName(parent)}`}>Remove</button>}
      </div>
    ))}
    </>
  );
}
