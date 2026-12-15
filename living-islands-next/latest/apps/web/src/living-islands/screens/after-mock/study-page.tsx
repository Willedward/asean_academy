"use client";

/* The page around After your mock, Why I miss questions and Mock day: the same quiet top bar and centred column as the
 * mocks' results (learn-ui), one column on a phone. Content flows, so a long list never spills out of a fixed card. */
import { useEffect, useRef, type ReactNode } from "react";

import { CompactStyles } from "../../components/compact";
import { useDevice } from "../../lib/viewport";
import { cx, useCompact, usePaper } from "../learn-ui";

const XICON = <svg viewBox="0 0 24 24" aria-hidden><path d="M6 6 L18 18 M18 6 L6 18" stroke="#4e6667" strokeWidth={3} strokeLinecap="round" /></svg>;

export const S = {
  card: "flex min-w-0 flex-col gap-3 rounded-[16px] border border-[#e4e1d8] bg-white p-4 @min-[700px]:p-5",
  h1: "m-0 li-display text-[28px] leading-[1.12] text-balance text-[#0f3d40] @min-[700px]:text-[36px]",
  h2: "m-0 li-title font-ns text-[20px] font-bold leading-[1.25] text-[#0f3d40]",
  text: "m-0 max-w-[65ch] text-[16px] font-medium leading-[1.5] text-[#0f3d40]",
  small: "m-0 max-w-[65ch] text-[14px] font-medium leading-[1.45] text-[#4e6667]",
  row: "border-t border-[#e4e1d8] py-3 first:border-t-0",
  chip: "whitespace-nowrap rounded-full bg-[#f3f1ea] px-2.5 py-[3px] text-[13px] font-bold text-[#0f3d40]",
  ok: "whitespace-nowrap rounded-full bg-[#e6f0ef] px-2.5 py-[3px] text-[13px] font-bold text-[#17796f]",
};

export function StudyPage({ label, onClose, closeLabel = "Close", right, tabs, children, footer, at }: {
  label: string; onClose: () => void; closeLabel?: string;
  /** beside the title in the bar */
  right?: ReactNode;
  /** a row under the bar that stays while the page scrolls */
  tabs?: ReactNode;
  children: ReactNode; footer?: ReactNode;
  /** scroll back to the top when this changes */
  at?: string;
}) {
  const P = usePaper(), compact = useCompact(), device = useDevice(), box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.scrollTo({ top: 0 }); }, [at]);
  return (
    <div className={P.root} data-ui="study" data-li-learn={compact || undefined} data-compact={compact ? device : undefined} onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } }}>
      {compact && <CompactStyles />}
      <div className="flex h-full flex-col font-ns text-[16px] font-bold leading-[1.45]" role="dialog" aria-modal="true" aria-label={label}>
        <div className={cx(P.top, !compact && "h-[72px] flex-none")}>
          <button className={P.xbtn} type="button" aria-label={closeLabel} onClick={onClose}>{XICON}</button>
          <span className="min-w-0 flex-1 truncate text-[15px]">{label}</span>
          {right}
        </div>
        {tabs}
        <div ref={box} className="@container min-h-0 flex-1 overflow-y-auto">
          <div className={cx("mx-auto flex max-w-[1080px] flex-col", compact ? "gap-4 px-4 pb-8 pt-5" : "gap-5 px-[34px] pb-10 pt-7")}>{children}</div>
        </div>
        {footer}
      </div>
    </div>
  );
}
