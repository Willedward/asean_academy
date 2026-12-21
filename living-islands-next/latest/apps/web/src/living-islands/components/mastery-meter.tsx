/* The 5-step mastery meter (phase 18). One segment per level; the segments up
 * to the lesson's level light up in that level's colour. A small down arrow marks a skill that slipped back.
 * U-04: the word beside it is the shared Started / Learned / Mastered (levelWord). Rules in lib/mastery.ts. */
import { LEVELS, levelWord, nextHint, slipLine, type Mastery } from "../lib/mastery";
import { isCompact, useDevice } from "../lib/viewport";
import { dk } from "../lib/dark";

/** Lit colour per level (New is a quiet sand colour, Mastered is gold). */
export const LEVEL_COLOR = ["#c9bfa6", "#ff9f7a", "#9bdccf", "#2fb5a5", "#f2a93b"] as const;
const OFF = "#efe4cc";

const label = (m: Mastery) => `Skill: ${levelWord(m.level)} (step ${m.level + 1} of 5)${m.slipFrom !== undefined ? ", down one step" : ""}`;

/** HTML meter, for lists. `wide` adds the level name. */
export function MasteryMeter({ m, wide }: { m: Mastery; wide?: boolean }) {
  /* QA T1-10: on phone and tablet the arrow and the level name are at least 13 px */
  const compact = isCompact(useDevice());
  return (
    <span className="inline-flex flex-none items-center gap-1.5" role="img" aria-label={label(m)} title={`${label(m)}. ${slipLine(m) ?? nextHint(m)}`}>
      <span className="inline-flex gap-[2px]">
        {LEVELS.map((_, j) => <i key={j} className="block h-2 w-[9px] rounded-[4px] border border-ns-dark/25" style={{ background: j <= m.level ? LEVEL_COLOR[m.level] : dk(OFF, "#2a5658") }} />)}
      </span>
      {m.slipFrom !== undefined && <b className={`${compact ? "text-[15px]" : "text-[11px]"} font-black leading-none text-[#8a3418]`} aria-hidden>↓</b>}
      {wide && <span className={`whitespace-nowrap ${compact ? "text-[13px]" : "text-[11px]"} font-black text-[#4e6667]`}>{levelWord(m.level)}</span>}
    </span>
  );
}

/** SVG meter, centred on (x, y), for the island's lesson stops. */
export function MasteryMeterSvg({ x, y, m }: { x: number; y: number; m: Mastery }) {
  const w = 11, gap = 2, total = 5 * w + 4 * gap;
  return (
    <g transform={`translate(${x - total / 2} ${y})`} aria-hidden>
      <rect x={-4} y={-4} width={total + 8 + (m.slipFrom !== undefined ? 14 : 0)} height={15} rx={7} fill="#fffaf0" stroke="#0a2a2c" strokeWidth={2} />
      {LEVELS.map((_, j) => <rect key={j} x={j * (w + gap)} y={0} width={w} height={7} rx={2} fill={j <= m.level ? LEVEL_COLOR[m.level] : OFF} stroke="#0a2a2c" strokeOpacity={0.3} />)}
      {m.slipFrom !== undefined && <path d={`M${total + 6} -0.5 L ${total + 6} 6 M ${total + 3} 3.5 L ${total + 6} 7 L ${total + 9} 3.5`} stroke="#8a3418" strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" />}
    </g>
  );
}

/** The legend: the shared words with their colours (Started covers the first two lit steps). */
const LEGEND: { word: string; steps: number[] }[] = [
  { word: "Not started", steps: [0] }, { word: "Started", steps: [1, 2] }, { word: "Learned", steps: [3] }, { word: "Mastered", steps: [4] },
];
export function MasteryLegend({ className = "" }: { className?: string }) {
  const compact = isCompact(useDevice());
  return (
    <span className={`flex flex-wrap items-center gap-x-2.5 gap-y-1 ${compact ? "text-[13px]" : "text-[11px]"} font-extrabold text-[#4e6667] ${className}`} aria-label="Skill levels: Not started, Started, Learned, Mastered">
      {LEGEND.map((g) => (
        <span key={g.word} className="inline-flex items-center gap-1">
          <span className="inline-flex gap-[2px]">{g.steps.map((j) => <i key={j} className="block h-2 w-[9px] rounded-[4px] border border-ns-dark/25" style={{ background: LEVEL_COLOR[j] }} />)}</span>{g.word}
        </span>
      ))}
      <span className="inline-flex items-center gap-1"><b className={`${compact ? "text-[15px]" : ""} text-[#8a3418]`}>↓</b>slipped</span>
    </span>
  );
}
