"use client";

import { useMemo, useRef, useState } from "react";

import { SPOT_COUNT, SPOT_LABELS, SPOT_WHY, spotPuzzle, type SpotLabel } from "../../lib/gat-curriculum";
import { playSfx } from "../../lib/sfx";
import type { Act } from "./gat-question";
import { H2, MUTED, P, PUZ_T, SMALL, fb, kb, useGat, word } from "./gat-ui";
import { Puzzle } from "./puzzle";

/* ------------------------------------------------------------------------------------------------
 * Spot the pattern (4 Dec 2026): 15 grids, one tap each. Name the pattern, don't solve it. A recent winner said the
 * whole game is knowing the patterns on sight, and short "which structure is it?" sets are how perceptual learning
 * studies train that (design/gat-research-2026-12/01). No timer on screen: the time is only shown at the end, because
 * right comes before fast. 1 XP a right answer.
 * ---------------------------------------------------------------------------------------------- */

export function GatSpot({ seed, act, onXp }: { seed: number; act: Act; onXp: (xp: number) => void }) {
  const { SPLIT, PUZ, SIDE, ACT, compact } = useGat();
  const [n, setN] = useState(0);
  const [picks, setPicks] = useState<SpotLabel[]>([]);
  const [missed, setMissed] = useState<SpotLabel[]>([]);
  const t0 = useRef(Date.now()), secs = useRef<number[]>([]);
  const cur = useMemo(() => (n < SPOT_COUNT ? spotPuzzle(n, seed) : null), [n, seed]);
  const got = picks[n];
  const pick = (l: SpotLabel) => {
    if (!cur || got) return;
    secs.current.push((Date.now() - t0.current) / 1000);
    setPicks([...picks, l]);
    const ok = l === cur.label;
    playSfx(ok ? "right" : "wrong");
    if (ok) onXp(1); else if (!missed.includes(cur.label)) setMissed([...missed, cur.label]);
  };
  const next = () => { setN(n + 1); t0.current = Date.now(); };

  if (!cur) {
    const right = picks.filter((l, i) => spotPuzzle(i, seed).label === l).length, avg = secs.current.reduce((a, b) => a + b, 0) / Math.max(1, secs.current.length);
    return (
      <div className={compact ? "flex flex-col gap-3 p-3" : "absolute inset-0 flex items-center justify-center"}>
        <div className={`${PUZ} ${compact ? "" : "w-[620px]"} !items-start`}>
          <h2 className={H2}>{right} of {SPOT_COUNT} patterns spotted</h2>
          <p className={P}>About {Math.round(avg)} seconds each. {right >= SPOT_COUNT - 2 ? "You know these on sight. Try the speed set next." : "Get them right first, speed follows."}</p>
          {missed.length ? <p className={P}><b>Look again at:</b> {missed.map((l) => `${l} (${SPOT_WHY[l].replace(/\.$/, "").toLowerCase()})`).join("; ")}.</p> : null}
          <div className="flex flex-wrap gap-2">
            <button className={kb("g")} type="button" onClick={() => act("home")}>GAT home</button>
            <button className={kb("g")} type="button" onClick={() => act("spot")}>15 more</button>
            <button className={kb()} type="button" onClick={() => act("drill", undefined, "speed")}>Speed set</button>
          </div>
        </div>
      </div>
    );
  }
  const ok = got === cur.label;
  /* on a phone it goes above the patterns, so it is on screen when you tap */
  const said = got ? <div className={fb(ok)} role="status"><h3>{ok ? "Yes." : `It's "${cur.label}".`}</h3><p>{SPOT_WHY[cur.label]}</p></div> : <p className={SMALL}>Look along the top row, then row 2. What kind of change is it?</p>;
  return (
    <div className={SPLIT}>
      <div className={PUZ}><span className={PUZ_T}>Don&apos;t solve it. Which pattern is it?</span><Puzzle q={cur.q} reveal={!!got} /></div>
      <div className={SIDE}>
        <div className="flex items-center gap-3"><h2 className={H2}>Spot the pattern</h2><span className="flex-1" /><span className={`text-[15px] font-extrabold tabular-nums ${MUTED}`}>{n + 1} of {SPOT_COUNT}</span></div>
        {compact && got ? said : null}
        <div className={compact ? "grid grid-cols-1 gap-2 @min-[480px]:grid-cols-2" : "flex flex-col gap-2"} role="group" aria-label="Patterns">
          {SPOT_LABELS.map((l) => <button key={l} type="button" aria-pressed={got === l} className={word(got && l === cur.label ? "right" : got === l ? "wrong" : "")} onClick={() => pick(l)}>{l}</button>)}
        </div>
        {compact ? null : said}
        <div className={ACT}><span className="flex-1" /><button className={kb("p", "md", "disabled:opacity-45")} type="button" disabled={!got} onClick={next}>{n < SPOT_COUNT - 1 ? "Next" : "See how you did"}</button></div>
      </div>
    </div>
  );
}
