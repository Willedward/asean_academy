"use client";

/* ------------------------------------------------------------------------------------------------
 * The Group page (phase 22, approved by Alvaro on 4 Nov 2026): invite-code study groups of 3 to 6 friends.
 * Opens from the rail's Group item on laptop and the Group tab on phone and tablet. Student look, English only.
 *   none      Make a group (pick a name, get a code to share on WhatsApp) or Join with a code.
 *   waiting   "Waiting for your parent to approve" (the code to share, if you made the group; Cancel).
 *   member    the bridge quest (fills plank by plank), friends with what they added this week and a Cheer button,
 *             cheers you got, the finished-bridge celebration, and the code to invite more friends.
 *   how       "How groups work".
 * Inside the group a friend is a first name and a hornbill, nothing else. Cheers are presets only (lib/cheers.ts).
 * Rules: group-rules.ts. State: group-store.ts. Targets it sends: none (everything happens on this page).
 * ---------------------------------------------------------------------------------------------- */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Flame, Hammer, Hand, PartyPopper, Sparkles, Star, type LucideIcon } from "lucide-react";

import { standingHornbillMarkup, type Stage } from "../../art/hornbill-art";
import { HornbillPortrait } from "../../components/hornbills";
import { PageFrame } from "../../components/page-frame";
import { Sheet } from "../../components/sheet";
import { CompactPage, C_SMALL, cBtn, useCompact } from "../../components/compact";
import { CHEERS, CHEERS_PER_DAY, cheerById, type Cheer } from "../../lib/cheers";
import { SAMPLE_TODAY_DATE, useFirstName } from "../../student-store";
import { familyStore } from "../signup/signup-store";
import { eye, h2, kb, MUTED, pbadge, small, useCard } from "../pages/me/ui";
import type { PageProps } from "../pages/types";
import { BridgeArt, BridgeConfetti } from "./bridge-art";
import {
  CHEER_LIMIT_TEXT, CODE_ERROR_TEXT, CORRECT_PER_PLANK, DAILY_PLANK_CAP, GROUP_NAMES, MAX_MEMBERS, MIN_MEMBERS, PLANKS_PER_LESSON,
  PLANKS_PER_TRY_AGAIN, REWARD_XP, approved, canCheer, cheersLeftToday, contributionLine, dayLabel, inviteLine, questState, resetLine,
  type Group, type GroupMember,
} from "./group-rules";
import { ME } from "./group-data";
import { groupStore, myGroup, myStatus, useGroup } from "./group-store";
import { GAME_BACK } from "../../components/game-ui";

const ICONS: Record<Cheer["icon"], LucideIcon> = { Sparkles, Flame, Hammer, Hand, PartyPopper, Star };
const TODAY = SAMPLE_TODAY_DATE;

type View = "home" | "join" | "create" | "how";

function Avatar({ stage, size = 44 }: { stage: number; size?: number }) {
  return (
    <svg viewBox="40 20 140 140" width={size} height={size} className="flex-none rounded-full border-[3px] border-[#2fb5a5] bg-[#eaf6f3]" aria-hidden>
      <g dangerouslySetInnerHTML={{ __html: standingHornbillMarkup(Math.max(0, Math.min(4, stage)) as Stage, "happy") }} />
    </svg>
  );
}

/** A page card in the column (laptop and phone). */
function C({ children, className = "", label }: { children: ReactNode; className?: string; label?: string }) {
  const card = useCard();
  return <section aria-label={label} className={`${card("", { position: "relative" })} ${className}`}>{children}</section>;
}

/** A member's planks as a short piece of bridge deck: wooden slats side by side, like the bridge picture (critique
 *  8 Nov 2026: the old rounded bars read as "0000000"). Up to 10 drawn, then "+n". */
function PlankTally({ n }: { n: number }) {
  const shown = Math.min(n, 10), W = 11, H = 14;
  if (!shown) return null;
  return (
    <span aria-hidden className="inline-flex items-center gap-1">
      <svg width={shown * W + 2} height={H + 2} viewBox={`-1 -1 ${shown * W + 2} ${H + 2}`} className="block flex-none">
        {Array.from({ length: shown }, (_, i) => (
          <g key={i}>
            <rect x={i * W + 0.5} y={i % 2 ? 1 : 0} width={W - 1} height={H - 1} rx={1.5} fill={i % 2 ? "#c8873a" : "#d6964a"} stroke="#0a2a2c" strokeWidth={1.5} />
            <circle cx={i * W + W / 2} cy={(i % 2 ? 1 : 0) + 3.5} r={1.1} fill="#0a2a2c" />
            <circle cx={i * W + W / 2} cy={(i % 2 ? 1 : 0) + H - 4.5} r={1.1} fill="#0a2a2c" />
          </g>
        ))}
      </svg>
      {n > shown && <b className="text-[13px] text-[#4e6667]">+{n - shown}</b>}
    </span>
  );
}

export function GroupPage(props: PageProps & { tab?: string }) {
  const gs = useGroup();
  const cc = useCompact();
  const [view, setView] = useState<View>(props.tab === "join" || props.tab === "create" || props.tab === "how" ? props.tab : "home");
  useEffect(() => { if (props.tab === "join" || props.tab === "create" || props.tab === "how" || props.tab === "home") setView(props.tab); }, [props.tab]);
  /* the student's hornbill in the group follows their growth stage */
  useEffect(() => { groupStore.setStage(props.stage); }, [props.stage]);
  const [say, setSay] = useState<string | null>(null);
  useEffect(() => { if (!say) return; const t = setTimeout(() => setSay(null), 3200); return () => clearTimeout(t); }, [say]);
  const [cheerFor, setCheerFor] = useState<GroupMember | null>(null);
  const [leaving, setLeaving] = useState(false);

  const g = myGroup(gs);
  const status = myStatus(gs);
  const first = useFirstName();
  const parent = familyStore.get().parent?.name.split(" ")[0];
  const parentWord = parent ? `your parent (${parent})` : "your parent";

  /* ---------- pieces ---------- */
  const btnP = (extra = "") => (cc ? cBtn("", false, extra) : kb("p", "md", extra));
  const btnS = (extra = "") => (cc ? cBtn("s", false, extra) : kb("s", "md", extra));
  const btnG = (extra = "") => (cc ? cBtn("g", false, extra) : kb("g", "md", extra));
  const link = `cursor-pointer self-start border-0 bg-transparent p-0 text-[15px] font-extrabold text-[#1b7f88] underline underline-offset-2 focus-visible:outline-3 focus-visible:outline-[#0f3d40]`;

  const shareCode = (grp: Group) => {
    const text = `Join my NextScholar study group "${grp.name}"! Open Group in the app and type the code ${grp.code}.`;
    return (
      <div className="flex flex-col gap-2">
        <span className={eye("text-[13px] text-[#4e6667]")}>Your group code</span>
        <div className="flex flex-wrap items-center gap-3">
          <b className="rounded-[16px] border-[3px] border-dashed border-ns-dark bg-white px-4 py-2 font-mono text-[28px] font-black tracking-[.12em] text-ns-ink" aria-label={`Code ${grp.code.split("").join(" ")}`}>{grp.code}</b>
          <a className={btnS("no-underline")} href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">Share on WhatsApp</a>
          <button type="button" className={btnG()} onClick={() => { try { void navigator.clipboard?.writeText(grp.code); } catch { /* no clipboard */ } setSay(`Copied ${grp.code}. Send it to your friends.`); }}>Copy code</button>
        </div>
        <p className={small("text-[14px]")}>Send it only to friends you know. Each friend's parent says yes before they're in.</p>
      </div>
    );
  };

  const news = gs.news && (
    <div role="status" className="rounded-[16px] border-2 border-[#f2d49b] bg-[#fff7e6] px-4 py-3 text-[15px] text-ns-ink">
      {gs.news.kind === "declined" ? <>Your parent said not this time for <b>{gs.news.group}</b>. That's OK. You can talk about it together, or make your own group.</> : <>Your parent took you out of <b>{gs.news.group}</b>. You can talk about it together.</>}
      <button type="button" className={`${link} ml-2`} onClick={() => groupStore.clearNews()}>OK</button>
    </div>
  );

  /* ---------- views ---------- */
  let title = "Study group", intro: ReactNode = "Learn with 3 to 6 friends. Build a bridge together every week.", body: ReactNode, back: (() => void) | undefined;

  if (view === "how") {
    title = "How groups work"; intro = undefined; back = () => setView("home");
    body = <HowItWorks />;
  } else if (view === "join") {
    title = "Join a group"; intro = "Type the code your friend sent you."; back = () => setView("home");
    body = <JoinForm btnP={btnP} onJoined={() => setView("home")} disabled={status !== "none"} />;
  } else if (view === "create") {
    title = "Make a group"; intro = "Pick a name. You'll get a code to share with friends."; back = () => setView("home");
    body = <CreateForm btnP={btnP} btnG={btnG} onMade={() => setView("home")} disabled={status !== "none"} />;
  } else if (status === "none" || !g) {
    body = (
      <>
        {news}
        <div className={cc ? "contents" : "grid grid-cols-2 items-start gap-4"}>
        <C label="Start a group" className="items-start">
          <div className="flex items-center gap-4">
            <HornbillPortrait stage={props.stage} size={cc ? 56 : 96} mood="happy" className="flex-none" />
            <div className="flex flex-col gap-1">
              <h2 className={h2()}>Study with your friends</h2>
              <p className={small("text-[15px]")}>Each week your group builds a bridge. Every lesson, practice paper and review session adds planks.</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <button type="button" className={btnP()} onClick={() => setView("create")}>Make a group</button>
            <button type="button" className={btnS()} onClick={() => setView("join")}>Join with a code</button>
          </div>
          <button type="button" className={link} onClick={() => setView("how")}>How groups work</button>
        </C>
        <C label="What your group builds">
          <h2 className={h2()}>What your group builds</h2>
          <BridgeArt planks={14} target={30} members={[props.stage, 2, 1]} finished={false} label="A bridge three friends are building, 14 of 30 planks" />
          <p className={small("text-[14px]")}>A new bridge every Monday. Finish it together and everyone gets +{REWARD_XP} XP.</p>
        </C>
        </div>
      </>
    );
  } else if (status === "waiting") {
    const made = g.members[0]?.id === ME;
    body = (
      <>
        <C label="Waiting for your parent" className="items-start">
          <div className="flex items-center gap-4">
            <HornbillPortrait stage={props.stage} size={cc ? 56 : 90} className="flex-none" />
            <div className="flex flex-col gap-1">
              <span className={`${pbadge("soft")} self-start`}>Waiting</span>
              <h2 className={h2()}>Waiting for your parent to approve</h2>
              <p className={small("text-[15px]")}>We asked {parentWord} on their parent dashboard. Once they say yes, you're in <b className="text-ns-ink">{g.name}</b>.</p>
            </div>
          </div>
          {!made && <p className={small("text-[15px]")}>Friends in {g.name}: {approved(g).map((m) => m.nickname).join(", ") || "none yet"}.</p>}
          <button type="button" className={link} onClick={() => { groupStore.remove("student"); setSay("Request cancelled."); }}>Cancel my request</button>
        </C>
        {made && <C label="Invite friends">{shareCode(g)}</C>}
      </>
    );
  } else {
    const q = questState(g);
    const members = approved(g);
    const got = g.cheers.filter((c) => c.to === ME).slice().reverse();
    const left = cheersLeftToday(g, ME, TODAY);
    const finished = q.finished;
    const bridge = (
      <C label="This week's bridge" className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className={h2()}>{finished ? "You built this week's bridge together!" : "This week: build the bridge"}</h2>
          {q.started && <span className={pbadge(finished ? "ok" : "soft")}>{q.planks} of {q.target} planks</span>}
        </div>
        <div className="relative">
          <BridgeArt planks={q.planks} target={q.target} members={members.map((m) => m.stage)} finished={finished} started={q.started}
            fresh={gs.lastAdded.added} freshKey={gs.lastAdded.n}
            label={q.started ? `A bridge with ${q.planks} of ${q.target} planks${finished ? ", finished" : ""}` : "A bridge waiting for 3 friends"} />
          {finished && <BridgeConfetti key={gs.finishedN} />}
        </div>
        {finished ? (
          <div role="status" className="flex flex-wrap items-center gap-2 rounded-[16px] border-2 border-[#bfe8d8] bg-[#effaf6] px-4 py-3 text-[15px] text-ns-ink">
            <PartyPopper size={22} aria-hidden className="text-[#1b7f88]" />
            <span><b>+{REWARD_XP} XP for everyone.</b> {resetLine(TODAY)}</span>
          </div>
        ) : q.started ? (
          <p className={small("text-[14px]")}>{CORRECT_PER_PLANK} right answers make 1 plank. A finished lesson or practice paper adds {PLANKS_PER_LESSON}, a review session {PLANKS_PER_TRY_AGAIN}. Up to {DAILY_PLANK_CAP} planks each a day. {resetLine(TODAY)}</p>
        ) : (
          <p className="m-0 text-[16px] font-extrabold text-ns-ink">{inviteLine(q.needMore)}</p>
        )}
      </C>
    );
    const friends = (
      <C label="Your group">
        <div className="flex items-center justify-between gap-2">
          <h2 className={h2()}>{g.name}</h2>
          <span className={pbadge("soft")}>{members.length} of {MAX_MEMBERS}</span>
        </div>
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {members.map((m) => {
            const you = m.id === ME;
            const ok = !you && canCheer(g, ME, m.id, TODAY) === "ok";
            return (
              <li key={m.id} className="flex flex-wrap items-center gap-3 rounded-[16px] border-2 border-[#efe4cc] bg-white px-3 py-2">
                <Avatar stage={m.stage} />
                <div className="flex min-w-[120px] flex-1 flex-col gap-1">
                  <b className="text-[16px] text-ns-ink">{you ? `${m.nickname} (you)` : m.nickname}</b>
                  {q.started && <span className="flex flex-wrap items-center gap-2 text-[13px] text-[#4e6667]"><PlankTally n={m.planks} />{contributionLine(m.planks, you)}</span>}
                </div>
                {!you && (
                  <button type="button" className={cc ? cBtn("g", false, "min-h-11 px-4 text-[15px]") : kb("g", "sm", "!text-[13px]")} disabled={!ok}
                    onClick={() => setCheerFor(m)} aria-label={`Cheer ${m.nickname}`}>
                    <Sparkles size={15} aria-hidden className="mr-1 inline align-[-2px]" />Cheer
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        {g.members.some((m) => m.status === "waiting") && <p className={small("text-[14px]")}>{g.members.filter((m) => m.status === "waiting").length} more waiting for their parent to say yes.</p>}
        <p className={small("text-[14px]")}>{left > 0 ? `${left} of ${CHEERS_PER_DAY} cheers left today.` : "No cheers left today. More tomorrow!"}</p>
      </C>
    );
    const cheers = (
      <C label="Cheers for you">
        <h2 className={h2("text-[20px]")}>Cheers for you</h2>
        {got.length === 0 ? <p className={small("text-[15px]")}>No cheers yet this week. Send one to a friend!</p> : (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {got.slice(0, 5).map((c) => {
              const ch = cheerById(c.cheer), Icon = ch ? ICONS[ch.icon] : Sparkles;
              const from = g.members.find((m) => m.id === c.from)?.nickname ?? "A friend";
              return (
                <li key={`${c.from}-${c.day}-${c.cheer}`} className="flex items-center gap-3 rounded-[12px] bg-white px-3 py-2">
                  <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full border-2 border-ns-dark bg-[#ffd36b]"><Icon size={18} aria-hidden /></span>
                  <span className="flex-1 text-[15px] text-ns-ink"><b>{from}</b>: {ch?.text}</span>
                  <span className="text-[13px] text-[#4e6667]">{dayLabel(c.day, TODAY)}</span>
                </li>
              );
            })}
          </ul>
        )}
      </C>
    );
    const invite = members.length < MAX_MEMBERS ? <C label="Invite friends">{shareCode(g)}</C> : null;
    body = (
      <>
        {cc ? <>{bridge}{friends}{cheers}{invite}</> : (
          <div className="grid grid-cols-[1.3fr_1fr] items-start gap-4">
            <div className="flex min-w-0 flex-col gap-4">{bridge}{invite}</div>
            <div className="flex min-w-0 flex-col gap-4">{friends}{cheers}</div>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-4">
          <button type="button" className={link} onClick={() => setView("how")}>How groups work</button>
          {!leaving ? <button type="button" className={`${link} text-[#a3291d]!`} onClick={() => setLeaving(true)}>Leave group</button> : (
            <span role="alert" className="flex flex-wrap items-center gap-3 text-[15px] text-ns-ink">
              Leave {g.name}? Your planks stay on the bridge.
              <button type="button" className={btnG()} onClick={() => { setLeaving(false); groupStore.remove("student"); setSay(`You left ${g.name}.`); }}>Yes, leave</button>
              <button type="button" className={link} onClick={() => setLeaving(false)}>Stay</button>
            </span>
          )}
        </div>
      </>
    );
  }

  const say_ = say && <div role="status" className={`pointer-events-none absolute z-50 rounded-[16px] bg-[#0f3d40] px-4 py-2 text-center text-[15px] font-black text-[#fffaf0] ${cc ? "inset-x-3 bottom-3" : "bottom-6 left-1/2 -translate-x-1/2"}`}>{say}</div>;
  const sheet = cheerFor && g && (
    <CheerPicker friend={cheerFor} compact={cc} onClose={() => setCheerFor(null)}
      onPick={(id) => {
        const r = groupStore.cheer(cheerFor.id, id);
        setCheerFor(null);
        setSay(r === "ok" ? `Sent "${cheerById(id)?.text}" to ${cheerFor.nickname}.` : CHEER_LIMIT_TEXT[r]);
      }} />
  );

  if (cc) return (
    <PageFrame layer="pageL" label="Group" ui="world">
      <CompactPage title={title} intro={intro} onBack={back} backLabel="Back to Group" overlay={<>{sheet}{say_}</>}>
        {body}
      </CompactPage>
    </PageFrame>
  );
  return (
    <PageFrame layer="pageL" label="Group" ui="world">
      <div className="absolute inset-0 overflow-y-auto">
        <div className="mx-auto flex w-[1200px] flex-col gap-4 py-7">
          {back && <button type="button" className={GAME_BACK} onClick={back}>‹ Back to Group</button>}
          <div className="flex flex-col gap-1">
            <h1 className="li-display !text-[40px] leading-[1.1] text-ns-ink">{title}{status === "member" && view === "home" && g ? <span className={`ml-3 text-[22px] ${MUTED}`}>Hello, {first}</span> : null}</h1>
            {intro && <p className={`m-0 max-w-[60ch] text-[16px] ${MUTED}`}>{intro}</p>}
          </div>
          {body}
        </div>
      </div>
      {sheet}
      {say_}
    </PageFrame>
  );
}

function CheerPicker({ friend, compact, onPick, onClose }: { friend: GroupMember; compact: boolean; onPick: (id: string) => void; onClose: () => void }) {
  const first = useRef<HTMLButtonElement>(null);
  return (
    <Sheet label={`Cheer ${friend.nickname}`} onClose={onClose} initialFocus={first} backdropClassName={`absolute inset-0 z-40 flex ${compact ? "items-end" : "items-center"} justify-center bg-ns-dark/40`}
      className={`box-border flex w-full flex-col gap-3 border-[3px] border-ns-dark bg-[#fffaf0] p-4 ${compact ? "max-w-[720px] rounded-t-[24px] border-b-0 pb-5" : "max-w-[520px] rounded-[20px] border-b-[6px]"}`}>
        <div className="flex items-center gap-3">
          <Avatar stage={friend.stage} size={40} />
          <h2 className="m-0 li-title font-ns text-[22px] font-bold text-ns-ink">Cheer {friend.nickname}</h2>
        </div>
        <p className={`${C_SMALL} m-0`}>Pick a cheer. {friend.nickname} sees it in the group.</p>
        <div className="grid grid-cols-2 gap-2">
          {CHEERS.map((c, i) => {
            const Icon = ICONS[c.icon];
            return (
              <button key={c.id} ref={i === 0 ? first : undefined} type="button" onClick={() => onPick(c.id)}
                className="flex min-h-12 cursor-pointer items-center gap-2 rounded-[16px] border-2 border-b-4 transition-transform duration-100 active:not-disabled:translate-y-[2px] active:not-disabled:border-b-2 motion-reduce:transition-none motion-reduce:active:not-disabled:translate-y-0 border-[#e2d5b8] bg-white px-3 py-2 text-left text-[15px] font-extrabold text-ns-ink hover:bg-[#fdebc8] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ns-ink">
                <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full border-2 border-ns-dark bg-[#ffd36b]"><Icon size={16} aria-hidden /></span>{c.text}
              </button>
            );
          })}
        </div>
        <button type="button" onClick={onClose} className={cBtn("g", true)}>Not now</button>
    </Sheet>
  );
}

function JoinForm({ btnP, onJoined, disabled }: { btnP: (x?: string) => string; onJoined: () => void; disabled: boolean }) {
  const [code, setCode] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const submit = () => {
    const r = groupStore.join(code);
    if (r.ok) { onJoined(); return; }
    setErr(CODE_ERROR_TEXT[r.error]);
  };
  return (
    <C label="Join with a code" className="items-start">
      {disabled && <p className={small("text-[15px]")}>{CODE_ERROR_TEXT.already}</p>}
      <label className="flex w-full max-w-[420px] flex-col gap-1 text-[15px] font-extrabold text-ns-ink">
        Group code
        <input value={code} onChange={(e) => { setCode(e.target.value.toUpperCase()); setErr(null); }} onKeyDown={(e) => { if (e.key === "Enter") submit(); }}
          placeholder="K7P-4QX" maxLength={9} autoCapitalize="characters" autoCorrect="off" autoComplete="off" spellCheck={false} disabled={disabled}
          aria-invalid={!!err} aria-describedby={err ? "li-group-err" : undefined}
          className="min-h-12 rounded-[16px] border-[3px] border-ns-dark bg-white px-4 font-mono text-[24px] font-black tracking-[.12em] text-ns-ink outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#1b7f88]" />
      </label>
      {err && <p id="li-group-err" role="alert" className="m-0 text-[15px] font-extrabold text-[#a3291d]">{err}</p>}
      <button type="button" className={btnP()} onClick={submit} disabled={disabled}>Ask to join</button>
      <p className={small("text-[14px]")}>Your parent says yes on their dashboard before you're in.</p>
    </C>
  );
}

function CreateForm({ btnP, btnG, onMade, disabled }: { btnP: (x?: string) => string; btnG: (x?: string) => string; onMade: () => void; disabled: boolean }) {
  const [pick, setPick] = useState(0);
  return (
    <C label="Make a group" className="items-start">
      {disabled && <p className={small("text-[15px]")}>{CODE_ERROR_TEXT.already}</p>}
      <span className={eye("text-[13px] text-[#4e6667]")}>Group name</span>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Group name">
        {GROUP_NAMES.map((n, i) => (
          <button key={n} type="button" role="radio" aria-checked={pick === i} onClick={() => setPick(i)} disabled={disabled}
            className={`min-h-11 cursor-pointer rounded-[16px] border-2 border-b-4 transition-transform duration-100 active:not-disabled:translate-y-[2px] active:not-disabled:border-b-2 motion-reduce:transition-none motion-reduce:active:not-disabled:translate-y-0 px-4 py-2 text-[15px] font-extrabold text-ns-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40] ${pick === i ? "border-[#f2a93b] bg-[#fdebc8]" : "border-[#e2d5b8] bg-white"}`}>{n}</button>
        ))}
      </div>
      <p className={small("text-[14px]")}>A group is {MIN_MEMBERS} to {MAX_MEMBERS} friends. You'll get a code to share, and your parent says yes first.</p>
      <div className="flex flex-wrap gap-3">
        <button type="button" className={btnP()} disabled={disabled} onClick={() => { if (groupStore.create(pick)) onMade(); }}>Make my group</button>
        <button type="button" className={btnG()} onClick={onMade}>Cancel</button>
      </div>
    </C>
  );
}

function HowItWorks() {
  const rows: [string, string][] = [
    ["A group is 3 to 6 friends", "Friends or classmates you know. You can be in one group at a time."],
    ["Join with a code", "Share your group's code, for example on WhatsApp. Each friend's parent says yes on their dashboard before they're in."],
    ["Build a bridge every week", `${CORRECT_PER_PLANK} right answers make 1 plank. A finished lesson or practice paper adds ${PLANKS_PER_LESSON}, and a review session adds ${PLANKS_PER_TRY_AGAIN}. English and GAT count too.`],
    ["Everyone gets a turn", `You can add up to ${DAILY_PLANK_CAP} planks a day, so nobody has to carry the group.`],
    ["Finish it together", `When the bridge is finished, everyone gets +${REWARD_XP} XP. A new bridge starts every Monday.`],
    ["Cheers, no chat", `Pick a cheer to send a friend. There's no typing, and up to ${CHEERS_PER_DAY} cheers a day.`],
    ["Only your first name", "Your group sees your first name and your hornbill. Nothing else."],
    ["Your parent can see it", "Your parent sees the group, the bridge and the cheers, and can take you out of the group."],
  ];
  return (
    <C label="How groups work">
      <ol className="m-0 flex list-none flex-col gap-3 p-0">
        {rows.map(([t, d], i) => (
          <li key={t} className="flex items-start gap-3">
            <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full border-2 border-ns-dark bg-[#f2a93b] text-[15px] font-black text-ns-ink">{i + 1}</span>
            <div className="flex flex-col"><b className="text-[16px] text-ns-ink">{t}</b><span className="text-[15px] text-[#4e6667]">{d}</span></div>
          </li>
        ))}
      </ol>
    </C>
  );
}
