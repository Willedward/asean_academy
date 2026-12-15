"use client";

import type { ReactNode } from "react";

import { ChevronLeft } from "lucide-react";
import { tw } from "./ob-parts";

/* Pieces of the welcome questions (calm look): the top row, the answer cards, the tiny pattern. */

const TOPBTN = "inline-flex min-h-11 cursor-pointer items-center gap-0.5 rounded-[10px] border-0 bg-transparent px-1.5 text-[15px] font-extrabold text-[#4e6667] hover:text-ns-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ns-ink";

/** Back, the progress bar and Skip. Back and Skip keep their width when one is missing, so the bar doesn't jump. */
export function WelcomeTop({ k, of, onBack, onSkip }: { k: number; of: number; onBack?: () => void; onSkip?: () => void }) {
  return (
    <div className="-mt-2 grid grid-cols-[64px_1fr_64px] items-center gap-2">
      {onBack ? <button type="button" className={`${TOPBTN} -ml-1.5 justify-self-start`} onClick={onBack}><ChevronLeft size={18} aria-hidden />Back</button> : <span />}
      <div className="flex gap-1.5" role="img" aria-label={`Step ${k} of ${of}`}>
        {Array.from({ length: of }, (_, i) => <i key={i} className={`h-2 flex-1 rounded-full ${i < k ? "bg-[#2fb5a5]" : "bg-[#ece9df]"}`} />)}
      </div>
      {onSkip ? <button type="button" className={`${TOPBTN} -mr-1.5 justify-self-end`} onClick={onSkip}>Skip</button> : <span />}
    </div>
  );
}

export interface Choice<T extends string> { key: T; label: string; art?: ReactNode }
/** One question's answers as big cards. Native radio buttons, so arrow keys and screen readers work as usual. */
export function Choices<T extends string>({ legend, name, items, value, onPick, cols = 1 }: {
  legend: string; name: string; items: Choice<T>[]; value: T | undefined; onPick: (v: T) => void; cols?: 1 | 2 | 5;
}) {
  return (
    <fieldset className={`m-0 grid min-w-0 gap-2.5 border-0 p-0 ${cols === 5 ? "grid-cols-5 gap-2" : cols === 2 ? "grid-cols-2" : "grid-cols-1"}`}>
      <legend className="sr-only">{legend}</legend>
      {items.map((c) => (
        <label key={c.key}
          className={`relative flex min-h-[52px] min-w-0 cursor-pointer gap-2 rounded-[14px] border border-[#d6d2c6] bg-white px-4 py-3 text-[17px] font-extrabold text-ns-ink transition-[background-color,border-color,box-shadow] duration-150 hover:border-[#1b7f88] has-checked:border-[#1b7f88] has-checked:bg-[#e6f0ef] has-checked:shadow-[inset_0_0_0_1px_#1b7f88] has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ns-ink motion-reduce:transition-none ${
            cols === 1 ? "items-center" : "flex-col items-center justify-center text-center"}`}>
          <input type="radio" className="absolute inset-0 m-0 cursor-pointer appearance-none opacity-0" name={name} value={c.key} checked={value === c.key} onChange={() => onPick(c.key)} />
          {c.art}
          <span>{c.label}</span>
        </label>
      ))}
    </fieldset>
  );
}

/** A 3 by 3 grid with one picture missing: circles, squares and triangles, one of each in every row. */
export function TinyPattern({ size = 54 }: { size?: number }) {
  const shape = (s: number, x: number, y: number) =>
    s === 0 ? <circle cx={x} cy={y} r="4.6" /> : s === 1 ? <rect x={x - 4.2} y={y - 4.2} width="8.4" height="8.4" /> : <path d={`M${x} ${y - 5} L${x + 5} ${y + 4} L${x - 5} ${y + 4}Z`} />;
  return (
    <svg viewBox="0 0 54 54" width={size} height={size} aria-hidden fill="#1b7f88">
      <path d="M1 1H53V53H1Z M18.3 1V53 M35.7 1V53 M1 18.3H53 M1 35.7H53" fill="#fff" stroke="#9aa9a7" strokeWidth="1.4" />
      {[0, 1, 2, 1, 2, 0, 2, 0].map((s, i) => <g key={i}>{shape(s, 9.7 + (i % 3) * 17.4, 9.7 + Math.floor(i / 3) * 17.4)}</g>)}
      <text x="44.5" y="49.5" textAnchor="middle" fontSize="14" fontWeight="800" fill="#8a5a10">?</text>
    </svg>
  );
}
/** The small sample on a subject card, all the same height. */
export const Sample = ({ children }: { children: ReactNode }) => <span aria-hidden className="flex h-[54px] items-center justify-center text-[17px] font-bold text-[#4e6667]">{children}</span>;

export function Title({ children, help }: { children: ReactNode; help?: ReactNode }) {
  return <div className="flex flex-col gap-1.5"><h1 id="obTitle" tabIndex={-1} className={`${tw.h1} outline-none`}>{children}</h1>{help && <p className={tw.small}>{help}</p>}</div>;
}
