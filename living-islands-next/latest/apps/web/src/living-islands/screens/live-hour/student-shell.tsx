"use client";

/* A full student page opened over the app (live hour, interview practice): the laptop stage, or the phone column.
 * Cards inside flow in a grid, so a long card scrolls the page instead of being cut off. */
import { useEffect, useRef, type ReactNode } from "react";

import { PAGE_TITLE } from "../../components/calm/calm";
import { CompactPage, useCompact } from "../../components/compact";
import { GAME_BACK } from "../../components/game-ui";
import { StageLayer } from "../misc/stage-layer";

export function StudentShell({ title, intro, backLabel, onBack, pageKey, children }: {
  title: string; intro?: ReactNode; backLabel: string; onBack: () => void;
  /** Changes when the page inside changes, so the new one starts at the top. */
  pageKey: string; children: ReactNode;
}) {
  const compact = useCompact();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.scrollTo({ top: 0 }); }, [pageKey]);
  const esc = (e: React.KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); onBack(); } };
  if (compact) return (
    <StageLayer layer="pageL" label={title}>
      <div className="contents" onKeyDown={esc} data-ui="study" data-calm>
        <CompactPage key={pageKey} title={title} intro={intro} onBack={onBack} backLabel={backLabel}>{children}</CompactPage>
      </div>
    </StageLayer>
  );
  return (
    <StageLayer layer="pageL" label={title}>
      <div ref={box} className="absolute inset-0 overflow-y-auto px-10 pt-6 pb-8" onKeyDown={esc} data-ui="study" data-calm>
        <button type="button" className={GAME_BACK} onClick={onBack}>‹ {backLabel}</button>
        <header className="mt-4 mb-5 flex flex-col gap-1">
          <h1 className={`${PAGE_TITLE} text-[36px]!`}>{title}</h1>
          {intro && <p className="m-0 max-w-[68ch] text-[16px] font-medium leading-[1.45] text-ns-ink">{intro}</p>}
        </header>
        {children}
      </div>
    </StageLayer>
  );
}

/** A white card in the flow (the same look as the Me page's cards). */
export const FLOW_CARD = "box-border flex min-w-0 flex-col gap-3 rounded-[16px] border border-[#e4e1d8] bg-white px-5 py-4";
export const FIELD = "box-border w-full rounded-[12px] border border-[#7f9292] bg-white px-3 py-2 text-[16px] font-medium leading-[1.45] text-ns-ink placeholder:text-[#617576] focus-visible:outline-3 focus-visible:outline-offset-1 focus-visible:outline-ns-ink";
export const BODY = "m-0 text-[16px] font-medium leading-[1.5] text-ns-ink";
