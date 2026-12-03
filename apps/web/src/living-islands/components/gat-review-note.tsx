"use client";

import { GAT_REVIEW_NOTE, GAT_UNDER_REVIEW } from "../lib/gat-curriculum-data";

/* ------------------------------------------------------------------------------------------------
 * The "GAT under review" note (G31, QA T3-01). Impeccable critique, 8 Nov 2026 (decided by Alvaro): it says it once,
 * calmly, as one info line on GAT home, and nowhere else. The old warning-style pill (`tag`) on top bars, cards and
 * other GAT screens now renders nothing; the prop stays so older callers still build.
 * Renders nothing once GAT_UNDER_REVIEW is turned off (lib/gat-curriculum.ts).
 * Audit F-066 (2 Dec 2026): lives in components/ because the map (components/map-places.tsx) shows it too;
 * screens/gat/gat-review-note.tsx re-exports it.
 * ---------------------------------------------------------------------------------------------- */

export function GatReviewNote({ tag, className = "" }: { tag?: boolean; className?: string }) {
  if (!GAT_UNDER_REVIEW || tag) return null;
  return (
    <p role="note" data-gat-review="" className={`m-0 flex max-w-[70ch] items-start gap-1.5 text-[14px] leading-snug font-bold text-[#3d5a57] ${className}`}>
      <svg viewBox="0 0 24 24" className="mt-[2px] h-4 w-4 flex-none text-[#1b7f88]" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" aria-hidden><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 7.5v.01" /></svg>
      <span>{GAT_REVIEW_NOTE}</span>
    </p>
  );
}
