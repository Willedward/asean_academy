import { createContext, Fragment, lazy, Suspense, useContext } from "react";

import type { ContentBlock } from "../content/types";
import { tidyBlocks } from "../lib/maths-text";

/* ------------------------------------------------------------------------------------------------
 * Lesson and question text: William's MathContent (KaTeX) for text and maths, inside a whitespace-pre-line box
 * like his lesson-content.tsx. Diagrams (asset_ref) are drawn here so the preview can show the snapshot's SVGs;
 * in the app the resolver points at /api/v1/content-assets/... (the same URL MathContent builds).
 * T4-03: text blocks with raw markup (LaTeX, ^ powers, <=, the broken "Ò") are tidied at display time (lib/maths-text.ts).
 * F-050 (2 Dec 2026): KaTeX (about 262 kB raw) loads only when a run really has maths. A run of plain text is drawn
 * here as text (exactly what MathContent draws for text blocks), and a run with maths shows its plain text and LaTeX
 * source while MathContent arrives. In Next.js the import() is its own chunk; in the one-file preview it is inline.
 * ---------------------------------------------------------------------------------------------- */

export type AssetResolver = (key: string) => { src: string; alt: string } | null;

const FIG = "mx-0 my-1.5 rounded-[16px] border-2 border-[#efe4cc] bg-white p-2";

export const AssetContext = createContext<AssetResolver>(() => null);

const MathContent = lazy(() => import("@/components/math-content").then((m) => ({ default: m.MathContent })));
const isMaths = (b: ContentBlock) => b.type === "inline_math" || b.type === "display_math";

/** Text and maths as plain text: the whole run when it has no maths, else the stand-in while KaTeX loads. */
function PlainRun({ blocks }: { blocks: ContentBlock[] }) {
  return <>{blocks.map((b, i) => (
    <Fragment key={i}>
      {b.type === "text" ? b.text : null}
      {b.type === "inline_math" ? <span className="inline-block">{b.latex}</span> : null}
      {b.type === "display_math" ? <span className="my-3 block overflow-x-auto py-1">{b.latex}</span> : null}
    </Fragment>
  ))}</>;
}

export function Blocks({ blocks, className }: { blocks: ContentBlock[] | undefined; className?: string }) {
  const asset = useContext(AssetContext);
  /* split at diagrams so each run of text and maths stays one MathContent */
  const runs: (ContentBlock[] | { key: string })[] = [];
  for (const b of tidyBlocks(blocks ?? [])) {
    if (b.type === "asset_ref") runs.push({ key: b.asset_key });
    else {
      const last = runs[runs.length - 1];
      if (Array.isArray(last)) last.push(b);
      else runs.push([b]);
    }
  }
  return (
    <div className={`li-blocks whitespace-pre-line ${className ?? ""}`}>
      {runs.map((r, i) => {
        if (Array.isArray(r)) return <Fragment key={i}>{r.some(isMaths) ? <Suspense fallback={<PlainRun blocks={r} />}><MathContent blocks={r} /></Suspense> : <PlainRun blocks={r} />}</Fragment>;
        const a = asset(r.key);
        return a
          ? <figure key={i} className={FIG}><img className="block h-auto max-h-[300px] w-full object-contain" alt={a.alt} src={a.src} /></figure>
          : <span key={i} className={`${FIG} block text-[13px] text-[#4e6667]`}>Diagram: {r.key}</span>;
      })}
    </div>
  );
}
