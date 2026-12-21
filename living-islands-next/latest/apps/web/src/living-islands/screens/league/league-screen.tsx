"use client";

/* ------------------------------------------------------------------------------------------------
 * Phase 22: Me > League (the rail's "League" on laptop; under Me on phone and tablet). Game look, English only.
 *   - your division, days left in the week, a line about where you are
 *   - the ranked group of about 20 (you highlighted), the move-up zone and the calm "Keep going" zone
 *   - league points today against the daily cap
 *   - tap a row: only the nickname, avatar, division and this week's points, plus preset cheers to send
 *   - cheers received, your league name (nickname and avatar from safe lists), "How the league works"
 *   - the end-of-week card (moved up, stayed, building up), with confetti only when Celebrations is on
 *   - off states: the parent turned it off, under 13 waiting for the parent, or "Show me in the league" off
 * Rules: league-rules.ts. State: league-store.ts. Sample group: league-data.ts.
 * ---------------------------------------------------------------------------------------------- */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Bird, Cat, Fish, Flame, Hammer, Hand, PartyPopper, Rabbit, Shell, Snail, Sparkles, Sprout, Squirrel, Star, Turtle, X } from "lucide-react";

import { CHEERS, CHEERS_PER_DAY, cheerById, type Cheer } from "../../lib/cheers";
import { useCompact } from "../../components/compact";
import { FOCUS, PHEAD, h2, kb, pbadge, small, useCard } from "../pages/me/ui";
import { useCelebrations } from "../misc/celebrate-store";
import {
  AVATARS, AVATAR_COLOUR, DAILY_CAP, POINTS_PER_CORRECT, POINTS_PER_LEVEL_UP, ZONE_LABEL, accessLine, avatarOf, capLine, capNote, cheersLeft,
  divisionName, divisionStep, gapToNextZone, nextDivision, nicknameChoices, publicCard, rankLabel, resultCopy,
  nameArt, showsMe, weekLabel, youLine, zoneLine, zoneSizes, zonesLine, type AvatarId, type WeekResult,
} from "./league-rules";
import { FINAL_FACTOR, FINAL_YOU, SAMPLE_GROUP, groupRows, newWeekGroup, type Row } from "./league-data";
import { dayKey, leagueStore, leagueToday, useLeague, useLeagueAccess, youToday, youWeek } from "./league-store";

/* ---------------- small parts ---------------- */

const AVATAR_ICON = { Bird, Fish, Turtle, Rabbit, Squirrel, Cat, Snail, Shell } as const;
const CHEER_ICON = { Sparkles, Flame, Hammer, Hand, PartyPopper, Star } as const;

/** A league avatar. With `name` the picture matches the nickname (a hornbill for "Bold Hornbill", initials when there
 *  is no drawing of that animal) on the student's colour; without it, the chosen avatar's own animal (older callers). */
export function Avatar({ id, size = 28, name }: { id: AvatarId | string; size?: number; name?: string }) {
  const a = avatarOf(id), art = name ? nameArt(name) : { icon: a.icon };
  const Icon = "icon" in art ? AVATAR_ICON[art.icon] : null;
  return (
    <span aria-hidden className="li-own flex flex-none items-center justify-center rounded-full border-2 border-ns-dark li-title font-ns font-bold text-[#0f3d40]" style={{ width: size, height: size, background: a.bg, fontSize: Math.round(size * 0.4) }}>
      {Icon ? <Icon size={Math.round(size * 0.58)} strokeWidth={2.2} /> : "initials" in art ? art.initials : null}
    </span>
  );
}
function CheerIcon({ c, size = 18 }: { c: Cheer; size?: number }) { const I = CHEER_ICON[c.icon]; return <I size={size} aria-hidden className="flex-none text-[#b9750f]" />; }

/** The sample week's final table, for the end-of-week card (Dimas 4th when he moves up, in the Keep going zone when he builds up). */
function finalRows(r: WeekResult, d: number, me: { nickname: string; avatar: AvatarId; cheers?: number }): Row[] {
  return groupRows(SAMPLE_GROUP.map((o) => ({ ...o, points: Math.round(o.points * FINAL_FACTOR) })), r === "stayed" ? 420 : FINAL_YOU[r], d, me);
}

const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;

/** A sheet over the League: in place on laptop (inside the scaled page), lifted over the app's main area on phone and
 *  tablet (a bottom sheet). Escape and the shade close it. */
function Sheet({ label, onClose, children, dark, wide }: { label: string; onClose: () => void; children: ReactNode; dark?: boolean; wide?: boolean }) {
  const compact = useCompact();
  const anchor = useRef<HTMLSpanElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [host, setHost] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (!compact) return;
    const app = anchor.current?.closest<HTMLElement>("[data-li-app]");
    if (!app) return;
    const el = document.createElement("div");
    Object.assign(el.style, { position: "absolute", inset: "0", zIndex: "40" });
    app.appendChild(el); setHost(el);
    return () => { el.remove(); setHost(null); };
  }, [compact]);
  useEffect(() => { const t = window.setTimeout(() => box.current?.querySelector<HTMLElement>("button")?.focus({ preventScroll: true }), 0); return () => window.clearTimeout(t); }, [host]);
  const keys = (e: React.KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onClose(); } };
  const tone = dark ? "border-ns-dark bg-[#0f3d40] text-[#fffaf0]" : "border-ns-dark bg-[#fffaf0] text-ns-ink";
  const inner = (
    <div className={`absolute inset-0 z-[8] flex bg-ns-dark/45 ${compact ? "items-end" : "items-center justify-center"}`} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }} onKeyDown={keys}>
      <div ref={box} role="dialog" aria-modal="true" aria-label={label}
        className={`relative flex flex-col gap-3 overflow-y-auto border-[3px] border-b-[6px] font-ns font-bold ${tone} ${compact ? "max-h-[88%] w-full rounded-t-[24px] px-4 pt-4 pb-6" : `max-h-[700px] ${wide ? "w-[600px]" : "w-[460px]"} rounded-[24px] px-6 py-5`}`}
        data-compact={compact ? "phone" : undefined}>
        <button type="button" aria-label="Close" onClick={onClose} className={`absolute top-2 right-2 flex size-11 cursor-pointer items-center justify-center rounded-full ${dark ? "text-[#fffaf0] hover:bg-white/10" : "text-ns-ink hover:bg-black/5"} ${FOCUS}`}><X size={22} aria-hidden /></button>
        {children}
      </div>
    </div>
  );
  if (!compact) return inner;
  return <><span ref={anchor} hidden />{host && createPortal(inner, host)}</>;
}

/* ---------------- the tab ---------------- */

export function LeagueTab({ act }: { act: (target: string) => void }) {
  const s = useLeague();
  const access = useLeagueAccess();
  const card = useCard(), cc = useCompact();
  const [person, setPerson] = useState<Row | null>(null);
  const [how, setHow] = useState(false);
  const [naming, setNaming] = useState(false);

  const howBtn = <button type="button" className={kb("g", "md", "self-start")} onClick={() => setHow(true)}>How the league works</button>;
  const sheets = (
    <>
      {how && <HowSheet division={s.division} onClose={() => setHow(false)} />}
      {naming && <NameSheet onClose={() => setNaming(false)} />}
    </>
  );

  /* off: the parent's switch, or under 13 before the parent turns it on */
  if (access !== "on") {
    return (
      <>
        <div className={card("left-10 top-[156px] h-[300px] w-[760px]")} data-league="off">
          <div className="flex items-center gap-3"><span className="flex size-12 flex-none items-center justify-center rounded-full border-2 border-ns-dark bg-[#e8e3d6]"><Sprout size={26} aria-hidden /></span><h2 className={h2()}>{accessLine(access)}</h2></div>
          <p className={small("text-[15px]")}>{access === "parent-off" ? "Your lessons, XP and badges all work as normal. Only the weekly league is switched off." : "For students under 13, a parent turns the league on first. Your lessons, XP and badges all work as normal."}</p>
          {access === "waiting" && <div><button type="button" className={kb("p")} onClick={() => act("league:ask-parent")}>Ask my parent</button></div>}
          <p className={small()}>In the league, others only see a nickname, an avatar, the division and the week's points.</p>
          {howBtn}
        </div>
        {sheets}
      </>
    );
  }
  /* the student hid themselves */
  if (!showsMe(access, s.showMe)) {
    return (
      <>
        <div className={card("left-10 top-[156px] h-[300px] w-[760px]")} data-league="hidden">
          <h2 className={h2()}>You're not showing in the league</h2>
          <p className={small("text-[15px]")}>"Show me in the league" is off, so nobody sees you and you don't collect league points. Your XP and badges carry on.</p>
          <div><button type="button" className={kb("p")} onClick={() => leagueStore.setShowMe(true)}>Show me in the league</button></div>
          {howBtn}
        </div>
        {sheets}
      </>
    );
  }

  const today = leagueToday(s);
  const others = s.week === "sample" ? SAMPLE_GROUP : newWeekGroup(s.division);
  const sentTo = (id: string) => s.sent.filter((x) => x.to === id).length;
  const me = { nickname: s.nickname, avatar: s.avatar, cheers: s.received.length };
  /* behind the end-of-week card: the week's final table */
  const rows = s.ended ? finalRows(s.ended, s.division, me) : groupRows(others.map((o) => ({ ...o, cheers: o.cheers + sentTo(o.id) })), youWeek(s), s.division, me);
  const you = rows.find((r) => r.you)!;
  const gap = gapToNextZone(rows, you, s.division);
  const tdy = youToday(s);
  const left = cheersLeft(s.sent, dayKey(today));

  /* 8 Nov 2026: the week's dates, not a countdown (on a phone under the division, so the name has room) */
  const weekChip = s.ended ? "Week done" : `Week of ${weekLabel(today)}`;
  const head = (
    <>
      <div className={PHEAD}>
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-12 flex-none items-center justify-center rounded-[16px] border-2 border-ns-dark bg-ns-mint-strong li-title font-ns text-[22px] font-bold text-white">{s.division + 1}</span>
          <div className="flex min-w-0 flex-col">
            <h2 className={h2(cc ? "text-[22px]" : "text-[24px]")}>{divisionName(s.division)} league</h2>
            <span className={small()}>{divisionStep(s.division)}</span>
            {cc && <span className={`${pbadge("soft")} mt-1 self-start`}>{weekChip}</span>}
          </div>
        </div>
        {!cc && <span className={pbadge("soft")}>{weekChip}</span>}
      </div>
      <p className="text-[14px] font-extrabold text-[#1b5f63]" data-league="you-line">{youLine(you.zone, you.rank, s.division, gap)}</p>
    </>
  );
  const todayBox = (
    <div className="flex flex-col gap-[6px]" data-league="today">
      <div className="flex items-baseline justify-between gap-2"><b className="text-[15px] text-ns-ink">League points today</b><b className="whitespace-nowrap li-title font-ns text-[20px] font-bold text-ns-ink tabular-nums">{capLine(tdy)}</b></div>
      <span className="block h-[12px] overflow-hidden rounded-full border-2 border-ns-dark bg-[#f1e4c6]"><i className="block h-full rounded-full bg-[#2fb5a5] [transition:width_.4s] motion-reduce:[transition:none]" style={{ width: `${Math.min(100, Math.round((tdy / DAILY_CAP) * 100))}%` }} /></span>
      <span className={small()}>{capNote(tdy)}</span>
      <span className={small("text-[13px]")}>{POINTS_PER_CORRECT} for each right answer, {POINTS_PER_LEVEL_UP} when a skill goes up a level.</span>
    </div>
  );
  const list = <RankList rows={rows} division={s.division} onPick={setPerson} scroll={!cc} />;
  const cheers = (
    <>
      <div className={PHEAD}><h2 className={h2(cc ? "text-[22px]" : "text-[20px]")}>Cheers received</h2><span className={pbadge("soft")}>{s.received.length}</span></div>
      {s.received.length ? (
        <ul className="flex flex-col gap-[6px]">
          {s.received.map((r) => { const c = cheerById(r.cheer); return (
            <li key={`${r.from}-${r.when}-${r.cheer}`} className="flex items-center gap-2 rounded-[12px] border-2 border-[#efe4cc] bg-white px-2 py-[5px] text-[14px] text-ns-ink">
              <Avatar id={r.avatar} name={r.from} size={26} /><span className="min-w-0 flex-1"><b>{r.from}</b> <span className="text-[#4e6667]">· {r.when}</span><span className="flex items-center gap-1">{c && <CheerIcon c={c} size={15} />}{c?.text}</span></span>
            </li>); })}
        </ul>
      ) : <p className={small()}>No cheers yet this week. They show up here.</p>}
      <p className={small()}>Tap anyone in your group to send a cheer. {left} of {CHEERS_PER_DAY} left today.</p>
    </>
  );
  const name = (
    <>
      <div className="flex items-center gap-3"><Avatar id={s.avatar} name={s.nickname} size={40} /><div className="flex min-w-0 flex-1 flex-col"><span className={small("text-[12px]")}>Your league name</span><b className="text-[16px] text-ns-ink">{s.nickname}</b></div><button type="button" className={kb("g", "md", "px-3!")} onClick={() => setNaming(true)}>Change</button></div>
      {howBtn}
    </>
  );

  const results = s.ended ? <ResultsCard result={s.ended} from={s.division} /> : null;

  if (cc) return (
    <>
      {results}
      <div className={card("")}>{head}{todayBox}</div>
      <div className={card("", { gap: "gap-2" })}>{list}</div>
      <div className={card("")}>{cheers}</div>
      <div className={card("")}>{name}</div>
      {person && <PersonSheet row={person} division={s.division} onClose={() => setPerson(null)} />}
      {sheets}
    </>
  );
  return (
    <>
      <div className={card("left-10 top-[156px] h-[618px] w-[760px]", { gap: "gap-2" })}>{head}{list}</div>
      <div className={card("left-[820px] top-[156px] h-[178px] w-[420px]")}>{todayBox}</div>
      <div className={card("left-[820px] top-[350px] h-[262px] w-[420px]", { gap: "gap-2" })}>{cheers}</div>
      <div className={card("left-[820px] top-[628px] h-[146px] w-[420px]")}>{name}</div>
      {person && <PersonSheet row={person} division={s.division} onClose={() => setPerson(null)} />}
      {results && <div className="absolute inset-0 z-[7] flex items-center justify-center bg-ns-dark/45">{results}</div>}
      {sheets}
    </>
  );
}

/* ---------------- the ranked list ---------------- */

function RankList({ rows, division, onPick, scroll }: { rows: Row[]; division: number; onPick: (r: Row) => void; scroll: boolean }) {
  const ref = useRef<HTMLOListElement>(null);
  const z = zoneSizes(rows.length, division);
  /* the list opens with you in view */
  useEffect(() => {
    const el = ref.current, me = el?.querySelector<HTMLElement>("[data-you]");
    if (scroll && el && me) el.scrollTop = Math.max(0, me.offsetTop - el.offsetTop - el.clientHeight * 0.7);
  }, [scroll]);
  const label = (key: string, text: string, tone: string, icon: ReactNode, line: string) => (
    <li key={key} data-zone-label={key} className={`flex flex-wrap items-center gap-x-2 px-1 pt-[6px] pb-[2px] text-[12px] font-black uppercase tracking-[.06em] ${tone}`}>
      {icon}<span className="whitespace-nowrap">{text}</span><span className={`font-bold normal-case tracking-normal text-[#4e6667] ${scroll ? "min-w-0 flex-1 truncate" : "basis-full"}`}>{scroll ? "· " : ""}{line}</span>
    </li>
  );
  return (
    <ol ref={ref} aria-label="Your group this week" className={`flex flex-col gap-[4px] ${scroll ? "min-h-0 flex-1 overflow-y-auto pr-1 [scrollbar-width:thin]" : ""}`}>
      {rows.flatMap((r) => {
        const out: ReactNode[] = [];
        if (r.rank === 1 && z.up) out.push(label("up", ZONE_LABEL.up!, "text-[#1b7f88]", <Sparkles size={14} aria-hidden />, zoneLine("up", division)));
        if (r.rank === z.up + 1 && z.up) out.push(label("stay", "Staying", "text-[#4e6667]", null, zoneLine("stay", division)));
        if (r.rank === rows.length - z.down + 1 && z.down) out.push(label("keep", ZONE_LABEL["keep-going"]!, "text-[#7a6a3c]", <Sprout size={14} aria-hidden />, "every right answer moves you up the list"));
        const tone = r.you ? "border-[#f2a93b] bg-[#fdebc8]" : r.zone === "up" ? "border-[#cfe9e3] bg-[#f1faf7]" : r.zone === "keep-going" ? "border-[#efe4cc] bg-[#fbf6ea]" : "border-[#efe4cc] bg-white";
        const rk = rankLabel(r.rank, r.zone);
        out.push(
          <li key={r.id} data-you={r.you ? "" : undefined} data-zone={r.zone}>
            <button type="button" onClick={() => onPick(r)} aria-label={`${r.nickname}${r.you ? ", you" : ""}, ${r.points} points this week`}
              className={`flex w-full cursor-pointer items-center gap-3 rounded-[12px] border-2 px-3 text-left text-[14px] text-ns-ink hover:brightness-[.98] ${FOCUS} ${tone} ${scroll ? "py-[3px]" : "min-h-11 py-1"}`}>
              <span className="flex w-[24px] flex-none justify-center font-black">{rk ?? <Sprout size={16} aria-hidden className="text-[#7a6a3c]" />}</span>
              <Avatar id={r.avatar} name={r.nickname} size={scroll ? 26 : 30} />
              <span className="min-w-0 flex-1 truncate font-extrabold">{r.nickname}{r.you ? " (you)" : ""}</span>
              <b className="flex-none tabular-nums">{r.points} pts</b>
            </button>
          </li>,
        );
        return out;
      })}
    </ol>
  );
}

/* ---------------- tapping someone ---------------- */

function PersonSheet({ row, division, onClose }: { row: Row; division: number; onClose: () => void }) {
  const s = useLeague();
  const card = publicCard(row, division);
  const [msg, setMsg] = useState<string | null>(null);
  const day = dayKey(leagueToday(s));
  const sentNow = s.sent.find((x) => x.to === row.id && x.day === day);
  const left = cheersLeft(s.sent, day);
  const send = (c: Cheer) => {
    const r = leagueStore.cheer(row.id, c.id);
    setMsg(r === "ok" ? `Sent "${c.text}" to ${card.nickname}.` : r === "limit" ? `That's all ${CHEERS_PER_DAY} cheers for today. More tomorrow.` : r === "already" ? `You've cheered ${card.nickname} today already.` : null);
  };
  return (
    <Sheet label={card.nickname} onClose={onClose}>
      <div className="flex items-center gap-3 pr-10">
        <Avatar id={card.avatar} name={card.nickname} size={56} />
        <div className="flex min-w-0 flex-col"><b className="li-title font-ns text-[22px] font-bold leading-tight">{card.nickname}{row.you ? " (you)" : ""}</b><span className={small("text-[14px]")}>{card.division} league</span></div>
      </div>
      <dl className="grid grid-cols-2 gap-2" data-league="public-card">
        <div className="rounded-[12px] border-2 border-[#efe4cc] bg-white px-3 py-2"><dt className={small("text-[12px]")}>This week</dt><dd className="text-[18px] font-black tabular-nums">{card.points} points</dd></div>
        <div className="rounded-[12px] border-2 border-[#efe4cc] bg-white px-3 py-2"><dt className={small("text-[12px]")}>Division</dt><dd className="text-[18px] font-black">{card.division}</dd></div>
      </dl>
      {row.you ? <p className={small("text-[14px]")}>This is how others see you: only your league name, avatar, division and this week's points.</p> : (
        <>
          <b className="text-[15px]">Send a cheer</b>
          <div className="grid grid-cols-2 gap-2">
            {CHEERS.map((c) => (
              <button key={c.id} type="button" disabled={!!sentNow || left === 0} aria-pressed={sentNow?.cheer === c.id}
                onClick={() => send(c)}
                className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-[12px] border-2 px-3 py-2 text-left text-[14px] font-extrabold text-ns-ink disabled:cursor-not-allowed ${sentNow?.cheer === c.id ? "border-[#2fb5a5] bg-[#e3f5f0]" : "border-[#e2d5b8] bg-white hover:border-[#f2a93b] disabled:opacity-55"} ${FOCUS}`}>
                <CheerIcon c={c} />{c.text}
              </button>
            ))}
          </div>
          <p role="status" className="min-h-5 text-[14px] font-extrabold text-[#1b5f63]">{msg ?? (sentNow ? `You cheered ${card.nickname} today.` : `${left} of ${CHEERS_PER_DAY} cheers left today. One a day to each person.`)}</p>
          <p className={small()}>Cheers are the only messages in the league. Nobody can type to you, and your parent can see them.</p>
        </>
      )}
    </Sheet>
  );
}

/* ---------------- end of the week ---------------- */

function ResultsCard({ result, from }: { result: WeekResult; from: number }) {
  const party = useCelebrations() && result === "promoted";
  const cc = useCompact();
  const copy = resultCopy(result, from);
  const to = nextDivision(from, result);
  /* where you finished (only said when you moved up or stayed) */
  const s = useLeague();
  const you = finalRows(result, from, { nickname: s.nickname, avatar: s.avatar }).find((r) => r.you)!;
  const dark = result === "promoted";
  return (
    <div role="dialog" aria-modal={cc ? undefined : true} aria-label="Your week" data-league-result={result} data-celebrate={party ? "on" : "off"}
      className={`relative flex flex-col items-center gap-2 overflow-hidden rounded-[24px] border-[3px] border-b-[6px] border-ns-dark px-6 py-5 text-center ${dark ? "bg-[#0f3d40] text-[#fffaf0]" : "bg-[#fffaf0] text-ns-ink"} ${cc ? "w-full" : "w-[540px]"} ${party ? "animate-[li-cele-pop_.45s_cubic-bezier(.2,.9,.3,1.3)] motion-reduce:animate-none" : ""}`}>
      {party && <div className="pointer-events-none absolute inset-0 overflow-hidden motion-reduce:hidden" aria-hidden data-confetti="">
        {Array.from({ length: 18 }, (_, i) => <i key={i} className="absolute top-[-20px] h-[12px] w-[9px] animate-[li-cele-fall_2.4s_ease-in_forwards] rounded-[4px] border-2 border-ns-dark" style={{ left: `${5 + ((i * 41) % 90)}%`, animationDelay: `${(i % 6) * 0.12}s`, background: ["#f2a93b", "#1b7f88", "#ff9f7a", "#9bdccf", "#fffaf0"][i % 5] }} />)}
      </div>}
      <h2 className={`relative li-title font-ns text-[28px] font-bold leading-tight ${dark ? "text-[#fffaf0]" : "text-ns-ink"}`}>{copy.title}</h2>
      <span className={`relative text-[14px] font-extrabold ${dark ? "text-[#f2a93b]" : "text-[#4e6667]"}`}>{copy.eyebrow} · week of {weekLabel(leagueToday(leagueStore.get()))}</span>
      <div className="relative flex items-center gap-2 text-[15px] font-black">
        <span className={`rounded-[10px] border-2 border-ns-dark px-2 py-[2px] ${dark ? "bg-[#1b5f63]" : "bg-[#f2e6c9]"}`}>{divisionName(from)}</span>
        {to !== from && <><span aria-hidden>→</span><span className={`rounded-[10px] border-2 border-ns-dark px-2 py-[2px] text-ns-ink ${dark ? "bg-[#f2a93b]" : "bg-[#f2e6c9]"}`}>{divisionName(to)}</span></>}
      </div>
      <p className={`relative text-[16px] font-extrabold ${dark ? "text-[#fffaf0]" : "text-ns-ink"}`}>{result !== "building-up" ? `You finished ${ordinal(you.rank)} in your group. ` : ""}{copy.line}</p>
      <p className={`relative text-[14px] ${dark ? "text-[#cfe6e2]" : "text-[#4e6667]"}`}>{copy.note}</p>
      <button type="button" className={`${kb("p")} relative mt-1`} onClick={() => leagueStore.startNewWeek()}>Start the new week</button>
    </div>
  );
}

/* ---------------- how it works ---------------- */

function HowSheet({ division, onClose }: { division: number; onClose: () => void }) {
  const items = [
    "Each week (Monday to Sunday) you're in a group of about 20 students who study about as much as you.",
    `You earn league points for right answers (${POINTS_PER_CORRECT} each) and when a skill goes up a level (${POINTS_PER_LEVEL_UP}). Time spent doesn't count.`,
    `Up to ${DAILY_CAP} points count each day, so a little every day works best.`,
    zonesLine(division),
    `There are 10 divisions, from ${divisionName(0)} up to ${divisionName(9)}.`,
    "Others only see your league name, avatar, division and this week's points. Never your real name or a photo.",
    `Cheers are the only messages, and they're all preset. You can send ${CHEERS_PER_DAY} a day.`,
    "You can hide yourself in Settings, and your parent can turn the league off.",
  ];
  return (
    <Sheet label="How the league works" onClose={onClose} wide>
      <h2 className={h2("text-[24px]")}>How the league works</h2>
      <ul className="flex list-disc flex-col gap-2 pl-5 text-[15px] leading-[1.4] text-ns-ink">{items.map((t) => <li key={t}>{t}</li>)}</ul>
      <button type="button" className={kb("p", "md", "self-start")} onClick={onClose}>Got it</button>
    </Sheet>
  );
}

/* ---------------- your league name (also opened from Settings) ---------------- */

export function NameSheet({ onClose }: { onClose: () => void }) {
  const s = useLeague();
  const [round, setRound] = useState(0);
  const choices = [s.nickname, ...nicknameChoices(round).filter((n) => n !== s.nickname)].slice(0, 5);
  const [nick, setNick] = useState(s.nickname);
  const [av, setAv] = useState<AvatarId>(s.avatar);
  return (
    <Sheet label="Your league name" onClose={onClose}>
      <h2 className={h2("text-[24px]")}>Your league name</h2>
      <p className={small("text-[14px]")}>Names come from a list, so nobody uses a real name. Pick one you like.</p>
      <div role="radiogroup" aria-label="League name" className="flex flex-col gap-[6px]">
        {choices.map((n) => (
          <button key={n} type="button" role="radio" aria-checked={nick === n} onClick={() => setNick(n)}
            className={`min-h-11 cursor-pointer rounded-[12px] border-2 px-3 text-left text-[15px] font-extrabold text-ns-ink ${nick === n ? "border-[#f2a93b] bg-[#fdebc8]" : "border-[#e2d5b8] bg-white"} ${FOCUS}`}>{n}</button>
        ))}
      </div>
      <button type="button" className={kb("g", "md", "self-start")} onClick={() => setRound((r) => r + 1)}>Show me other names</button>
      {/* 8 Nov 2026: the picture follows the name you pick, so here you choose its colour */}
      <b className="text-[15px]">Colour</b>
      <div role="radiogroup" aria-label="Avatar colour" className="flex flex-wrap gap-2">
        {AVATARS.map((a) => (
          <button key={a.id} type="button" role="radio" aria-checked={av === a.id} aria-label={AVATAR_COLOUR[a.id]} onClick={() => setAv(a.id)}
            className={`flex size-12 cursor-pointer items-center justify-center rounded-full border-[3px] ${av === a.id ? "border-[#f2a93b]" : "border-transparent"} ${FOCUS}`}><Avatar id={a.id} name={nick} size={40} /></button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={kb("p")} onClick={() => { leagueStore.setName(nick, av); onClose(); }}>Save</button>
        <button type="button" className={kb("g")} onClick={onClose}>Cancel</button>
      </div>
    </Sheet>
  );
}
