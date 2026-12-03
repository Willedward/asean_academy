"use client";
/* ------------------------------------------------------------------------------------------------
 * Me > League on the server's data (port slice 11, 3 Dec 2026). Shown only when the server says this learner has a
 * league; for real learners it does not exist yet (checklist step 6).
 * Off until the learner turns it on. Others see only a generated name and this week's XP. Leaving removes the entry;
 * XP and streak stay. The preview's league (divisions, cheers, points per answer) is league-screen.tsx.
 * ---------------------------------------------------------------------------------------------- */
import { useEffect, useRef, useState } from "react";

import { MONTHS } from "../../lib/dates";
import { PHEAD, h2, kb, pbadge, small, useCard } from "../pages/me/ui";
import type { LeagueView, LiveLeague } from "./league-view";

/** "2026-11-30" -> "30 November". */
export function weekOf(day: string): string {
  const m = /^\d{4}-(\d{2})-(\d{2})$/.exec(day);
  return m ? `${+m[2]!} ${MONTHS[+m[1]! - 1]}` : day;
}

export function LeagueLive({ league }: { league: LiveLeague }) {
  const card = useCard();
  const [view, setView] = useState<LeagueView | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const alive = useRef(true);

  /* one request at a time. After a failure the saved state is unknown (the answer may have been lost on the way
     back), so nothing is shown until it has been read again. */
  const run = async (work: () => Promise<LeagueView>, failed: string) => {
    setBusy(true); setError(null);
    try {
      const v = await work();
      if (alive.current) setView(v);
    } catch {
      if (alive.current) { setView(null); setError(failed); }
    } finally {
      if (alive.current) setBusy(false);
    }
  };
  const read = () => run(league.load, "We could not load the league.");
  useEffect(() => {
    alive.current = true;
    void read();
    return () => { alive.current = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- read once when the tab opens
  }, []);

  const status = <p role="status" className={small("text-[15px]")}>{busy ? "Loading the league" : ""}</p>;
  if (!view) return (
    <div className={card("left-10 top-[156px] w-[760px]")} data-league="loading">
      <h2 className={h2()}>League</h2>
      {status}
      {error && (
        <>
          <p role="alert" className={small("text-[15px]")}>{error} Check again to see what was saved.</p>
          <div><button type="button" className={kb("p")} disabled={busy} onClick={() => void read()}>Check again</button></div>
        </>
      )}
    </div>
  );

  const rows = view.table?.rows ?? [];
  return (
    <div className={card("left-10 top-[156px] max-h-[590px] w-[760px] overflow-y-auto")} data-league={view.optedIn ? "on" : "off"}>
      <div className={PHEAD}>
        <h2 className={h2()}>{view.title}</h2>
        {view.table && <span className={pbadge("soft")}>Week of {weekOf(view.table.weekStart)}</span>}
      </div>
      <p className={small("text-[15px]")}>Your XP: {view.weekXp} this week, {view.dayXp} of {view.dayCap} today. Only you see this.</p>
      {!view.eligible && <p className={small("text-[15px]")}>This account is not part of the league.</p>}
      {view.optedIn
        ? view.alias && <p className={small("text-[15px]")}>Others see you as <b>{view.alias}</b>, with the XP you earn after joining.</p>
        : view.eligible && <p className={small("text-[15px]")}>The league is off for you. If you join, others see a made-up name and the XP you earn after joining. They never see your real name.</p>}
      {view.table && (rows.length ? (
        <table className="w-full text-left text-[15px] text-ns-ink">
          <caption className="sr-only">This week&apos;s league</caption>
          <thead><tr className="text-[13px] text-[#4e6667]"><th scope="col" className="py-1">Place</th><th scope="col">Name</th><th scope="col" className="text-right">XP</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className={`border-t border-[#efe4cc] ${r.you ? "bg-[#fdf0d5] font-extrabold" : ""}`}>
                <td className="py-2 pl-1 tabular-nums">{r.rank}</td>
                <th scope="row" className="px-2 text-left font-[inherit] break-all">{r.alias}{r.you && " (you)"}</th>
                <td className="pr-1 text-right tabular-nums">{r.xp}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <p className={small("text-[15px]")}>Nobody has XP this week yet.</p>)}
      {view.table && <p className={small()}>A new week starts on Monday at midnight ({view.table.timezone}). Equal XP shares a place.</p>}
      {(view.eligible || view.optedIn) && (
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className={kb(view.optedIn ? "g" : "p")} disabled={busy}
            onClick={() => void run(() => league.setOptIn(!view.optedIn), "We could not confirm your choice.")}>
            {view.optedIn ? "Leave the league" : "Join the league"}
          </button>
          {view.optedIn && <span className={small()}>Leaving removes your name from the table. You keep your XP and streak.</span>}
        </div>
      )}
      {status}
    </div>
  );
}
