"use client";
/* ------------------------------------------------------------------------------------------------
 * Pieces shared by the live GAT screens (gat-test-live.tsx, gat-practice-live.tsx). Everything drawn here came from the
 * server. The preview's GAT makes puzzles and their answers in the browser: never import it here (gat-live.test.ts).
 * ---------------------------------------------------------------------------------------------- */
import type { ReactNode } from "react";

import { cx, usePaper, useCompact } from "../learn-ui";
import type { GatQuestionView } from "./gat-live-view";

export const CARD = "flex flex-col gap-2 rounded-[1.25rem] border border-[#e4e1d8] bg-white px-5 py-4";
export const SMALL = "m-0 text-[15px] font-semibold text-[#4e6667]";
export const H1 = "m-0 li-display text-[30px] leading-tight";
export const H2 = "m-0 text-[19px] font-extrabold";

export function Screen({ title, onBack, backLabel, right, children }: { title: string; onBack: () => void; backLabel: string; right?: ReactNode; children: ReactNode }) {
  const p = usePaper(), compact = useCompact();
  return (
    <div className={p.root} data-li-learn={compact || undefined}>
      <div className={p.q3}>
        <div className={p.top}>
          <button type="button" className={p.xbtn} aria-label={backLabel} onClick={onBack}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
          <h1 className={cx(p.topEye, "flex-1")}>{title}</h1>
          {right}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto box-border flex w-full max-w-[820px] flex-col gap-4 px-4 pb-10 pt-5">{children}</div>
        </div>
      </div>
    </div>
  );
}

/** Said on every screen of the test preview: these are made-up questions, not a GAT score. */
export const Synthetic = () => <p className="m-0 rounded-[12px] bg-[#fdf0d5] px-4 py-2 text-[14px] font-bold text-[#6b4a10]">Made-up test questions. This checks the software. It is not a real GAT score.</p>;

/** The question, its picture and one radio button per choice, with letters so a choice can be named out loud. Reading
 *  order: question, picture, choices. `mark` adds a word to a choice once practice has been marked. */
export function GatQuestionBody({ q, picked, locked, onPick, mark }: {
  q: GatQuestionView;
  picked: string | null;
  locked: boolean;
  onPick: (choice: string) => void;
  mark?: (choice: string) => { word: string; good: boolean } | null;
}) {
  const pictures = q.choices.some((c) => c.picture);
  return (
    <>
      <p className="m-0 whitespace-pre-line text-[22px] font-bold leading-[1.35]">{q.prompt}</p>
      {/* eslint-disable-next-line @next/next/no-img-element -- SVG through the signed-in asset route */}
      {q.picture && <img src={q.picture.src} alt={q.picture.alt} className="mx-auto block max-h-[46vh] w-full max-w-[440px] object-contain" />}
      <div className={pictures ? "grid grid-cols-[repeat(auto-fit,minmax(min(130px,45%),1fr))] gap-3" : "flex flex-col gap-3"}>
        {q.choices.map((c) => {
          const m = mark?.(c.key) ?? null;
          return (
            <label key={c.key} className={cx("flex min-h-[52px] min-w-0 cursor-pointer items-center gap-3 rounded-[12px] border-2 px-3 py-2 text-[18px] has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[#f2a93b]",
              m ? (m.good ? "border-[#17796f] bg-[#e5f2ee]" : "border-[#9a3a24] bg-[#fbeee9]") : picked === c.key ? "border-[#0f3d40] bg-[#e6f0ef]" : "border-[#e4e1d8]", locked && "cursor-default")}>
              {/* not disabled while an answer is being sent: that would drop the keyboard's place */}
              <input type="radio" className="h-5 w-5 flex-none accent-[#0f3d40]" name={`gat-${q.position}`} value={c.key} checked={picked === c.key} aria-disabled={locked || undefined} onChange={() => { if (!locked) onPick(c.key); }} />
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                <b>{c.key}</b>{" "}
                {/* eslint-disable-next-line @next/next/no-img-element -- as above */}
                {c.picture ? <img src={c.picture} alt={c.text} className="mx-auto block h-[84px] w-full max-w-[110px] object-contain" /> : c.text}
                {m && " "}
                {m && <span className={cx("block text-[14px] font-extrabold", m.good ? "text-[#0e5c54]" : "text-[#9a3a24]")}>{m.word}</span>}
              </span>
            </label>
          );
        })}
      </div>
    </>
  );
}
