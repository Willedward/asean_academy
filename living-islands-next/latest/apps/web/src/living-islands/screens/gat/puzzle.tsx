"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

import { isCompact, useDevice } from "../../lib/viewport";
import { describePuzzle } from "../../lib/gat-describe";
import { cellSVG, patchSVG, pictureSVG, texturePatchSVG, textureSVG, type Cell, type Question } from "../../lib/gatgen";

/* ------------------------------------------------------------------------------------------------
 * Drawing a GAT puzzle (prototype patmod.js ptPuzzle / ptOptSVG). The generator draws SVG strings;
 * Svg turns one into a real <svg> element. Styled with Tailwind (no pages.css).
 * ---------------------------------------------------------------------------------------------- */

const SVG_RE = /^<svg([^>]*)>([\s\S]*)<\/svg>$/;
const attr = (s: string, name: string) => new RegExp(`${name}="([^"]*)"`).exec(s)?.[1];

/** Renders an SVG string from the generator as an inline <svg>. */
export function Svg({ markup, className }: { markup: string; className?: string }) {
  const m = SVG_RE.exec(markup);
  if (!m) return null;
  const head = m[1] ?? "";
  return <svg className={className ? `li-fig ${className}` : "li-fig"} viewBox={attr(head, "viewBox")} width={attr(head, "width")} height={attr(head, "height")} aria-hidden dangerouslySetInnerHTML={{ __html: m[2] ?? "" }} />;
}

const HL_PIC = "rounded outline-4 outline-offset-2 outline-[#f2a93b]";

/** Phase 19: on phone and tablet the puzzle (drawn at a fixed size, up to 400 to 560 px) is scaled down to fit the
 *  width it has (CSS zoom, so the layout shrinks with it). Never scaled up. */
export function FitWidth({ children }: { children: ReactNode }) {
  const outer = useRef<HTMLDivElement>(null), inner = useRef<HTMLDivElement>(null);
  const [z, setZ] = useState(1);
  useLayoutEffect(() => {
    const o = outer.current, i = inner.current; if (!o || !i) return;
    const fit = () => { const w = i.scrollWidth; setZ(w ? Math.min(1, o.clientWidth / w) : 1); };
    fit();
    const ro = new ResizeObserver(fit); ro.observe(o); ro.observe(i);
    return () => ro.disconnect();
  }, []);
  return <div ref={outer} className="flex w-full justify-center overflow-hidden"><div ref={inner} className="w-max" style={{ zoom: z }}>{children}</div></div>;
}

/** The grid (or woven picture, pattern or row) with the gap. hlRows: rows to highlight (hint 2, Show me); reveal: draw the answer in the gap. */
export function Puzzle(props: { q: Question; hlRows?: number[]; hl?: boolean; reveal?: boolean }) {
  const compact = isCompact(useDevice());
  const art = compact ? <FitWidth><PuzzleArt {...props} /></FitWidth> : <PuzzleArt {...props} />;
  const label = describePuzzle(props.q, props.reveal);
  /* 8 Nov 2026: on a phone the wrapper takes the card's width (not the drawing's), so FitWidth can scale a row of 5
   * or 6 down to fit instead of spilling past the card and clipping the "?" cell */
  return label ? <div role="img" aria-label={label} className={compact ? "w-full min-w-0" : undefined}>{art}</div> : art;
}

function PuzzleArt({ q, hlRows = [], hl = false, reveal = false }: { q: Question; hlRows?: number[]; hl?: boolean; reveal?: boolean }) {
  if (q.type === "odd") {
    return (
      <div className={`box-border flex min-h-[180px] w-[400px] items-center justify-center rounded-2xl border-2 border-dashed p-5 text-center ${hl ? "border-[#f2a93b] bg-[#fff6dc]" : "border-[#9aa9a7] bg-[#fffdf6]"}`}>
        <p className="m-0 font-ns text-[22px] leading-[1.4] font-bold text-[#24403d]">{q.options.length - 1} of these pictures share something.<br />One does not. Which is the odd one out?</p>
      </div>
    );
  }
  if (q.type === "texture") return <div className="relative"><Svg className={hl ? HL_PIC : undefined} markup={textureSVG(q, 400, reveal)} /></div>;
  if (q.type === "picture" || !q.cells) {
    const pic = pictureSVG(q, 400);
    return <div className="relative"><Svg className={hl ? HL_PIC : undefined} markup={reveal ? pic.replace(/<rect x="152"[^>]*\/><text[^<]*<\/text>/, "") : pic} /></div>;
  }
  const cells = q.cells, rows = cells.length, cols = cells[0]!.length;
  const cs = rows === 2 ? 180 : cols > 3 ? Math.floor(396 / cols) - 2 : 128; // a row of 5 or 6 fits the 400px puzzle panel
  const [gr, gc] = q.gap ?? [rows - 1, cols - 1];
  const box = "relative flex items-center justify-center transition-[background,box-shadow] duration-200";
  return (
    <div className="grid border-2 border-[#9aa9a7] bg-[#9aa9a7]" style={{ gridTemplateColumns: `repeat(${cols},${cs}px)`, gridAutoRows: `${cs}px`, gap: 2 }}>
      {cells.flatMap((row, r) => row.map((c, k) => {
        const isGap = r === gr && k === gc, lit = (hlRows.includes(r) || (rows === 1 && hl)) && !isGap;
        if (isGap) {
          return (
            <div key={`${r}-${k}`} className={`${box} ${reveal ? "bg-[#e1f5ec] shadow-[inset_0_0_0_3px_#2fb5a5]" : "bg-[#fffdf6] shadow-[inset_0_0_0_3px_#f2a93b]"}`}>
              {reveal ? <Svg markup={cellSVG(q.answerCell, cs - 14)} /> : <span className="li-title font-ns text-[44px] font-bold text-[#c87a1e]">?</span>}
            </div>
          );
        }
        return <div key={`${r}-${k}`} className={`${box} ${lit ? "animate-[li-pthl_1.1s_ease-in-out_infinite] bg-[#fff6dc] shadow-[inset_0_0_0_3px_#f2a93b]" : "bg-white"}`}><Svg markup={cellSVG(c, cs - 14)} /></div>;
      }))}
    </div>
  );
}

/** One choice. */
export function OptionPic({ q, o, size }: { q: Question; o: Cell; size: number }) {
  return <Svg markup={q.type === "picture" ? patchSVG(q, o, size) : q.type === "texture" ? texturePatchSVG(o, size) : cellSVG(o, size)} />;
}
