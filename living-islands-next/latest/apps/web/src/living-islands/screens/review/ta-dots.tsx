import type { ReactNode } from "react";

/** The ladder dots (prototype taDots): one per step; all gold once cleared. `of` = 5, the spaced ladder that Try
 *  again and the Word chest share (T3-13); `st` is the step, 1 to 5, or 0 for a new word.
 *  `pop` is the row number on the review result: the filled dots pop in one row after another. */
export function TaDots({ st, all, pop, of = 5 }: { st: number; all?: boolean; pop?: number; of?: number }) {
  return (
    <span className="inline-flex flex-none gap-1" role="img" aria-label={all ? `All ${of} steps done` : st <= 0 ? "New word" : `Step ${Math.min(st, of)} of ${of}`}>
      {Array.from({ length: of }, (_, d) => d).map((d) => {
        const on = d < st;
        const tone = all ? "border-[#b9750f] bg-[#f2a93b]" : on ? "border-[#1b7f88] bg-[#2fb5a5]" : "border-[#e2d5b8] bg-[#f1e4c6]";
        const popIn = on && pop !== undefined;
        const anim = popIn ? " animate-[li-rvdotpop_.45s_cubic-bezier(.3,1.6,.5,1)_both] motion-reduce:animate-none" : "";
        const delay = popIn && pop < 5 ? { animationDelay: `${(0.2 + pop * 0.15).toFixed(2)}s` } : undefined;
        return <i key={d} className={`box-border size-3 rounded-full border-2 ${tone}${anim}`} style={delay} />;
      })}
    </span>
  );
}

/** The small "Similar question" pill (prototype .rvsim). */
export function RvSim({ children }: { children: ReactNode }) {
  return <span className="whitespace-nowrap rounded-full border-2 border-[#9bdccf] bg-[#e3f2f3] px-[9px] py-0.5 text-[11px] font-black text-ns-ink">{children}</span>;
}

/** Gold XP chips under a result (prototype .rcxpl): pairs of text and an optional bold amount. */
export function XpLine({ items }: { items: [string, string?][] }) {
  return (
    <div className="mx-0 mb-1 mt-1.5 flex flex-wrap gap-2">
      {items.map(([t, b], i) => (
        <span key={i} className="rounded-[10px] border-2 border-[#f2a93b] bg-[#fdebc8] px-2.5 py-[3px] text-[14px] font-extrabold text-ns-ink">{t}{b && <> <b className="font-black">{b}</b></>}</span>
      ))}
    </div>
  );
}
