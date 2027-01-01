"use client";

/* ------------------------------------------------------------------------------------------------
 * Phase 21: the one lock look and copy for the free plan, on student screens (game look, English only).
 * Students never see prices or payment. U-19: the "Yours to use now" list is the main message, then "Your parent can
 * turn this on." and a "Show my parent" button that sends the parent a link (no in-app purchase for children).
 *
 *   LockIcon      the padlock
 *   LockBadge     a small "Full plan" tag (lesson stops and buttons)
 *   LockedCard    a card in place of a locked thing (checkpoints, the full planner)
 *   LockSheet     the sheet any locked button opens (the app shell draws it from planStore.lock)
 *   SolutionsNote "3 of 5 worked solutions left this week, more on Monday" on the free plan
 * ---------------------------------------------------------------------------------------------- */
import { createContext, useContext, useRef } from "react";

import { FREE_FOR_YOU, LOCK_COPY, LOCK_NOTE, SHOW_PARENT, YOURS_NOW, solutionsLine, type LockReason } from "../billing/plan-rules";
import { planStore } from "../billing/plan-store";
import { studentStore } from "../student-store";
import { kb } from "./learn-keys";
import { Sheet } from "./sheet";
import { CheckIcon } from "./icons";

const TITLE_FONT = "li-title font-ns";

/** The signed-in parent's first name, for "Sent to Rahma". The app shell provides it from the family store (audit
 *  F-066, 2 Dec 2026: this shared component no longer reads screens/signup/signup-store itself). // NEW: from the
 *  family account API */
export const ParentNameContext = createContext<string | undefined>(undefined);

/** The preview's router, so "Show my parent" opens the "Ask your parent" page (screens/billing/child-pages.tsx), where
 *  the child sends a real link. The app shell provides it (24 Dec 2026). // NEW: /ask-parent in the app */
export const AskParentContext = createContext<((target: string) => void) | undefined>(undefined);

/** Opens "Ask your parent". Without a router (older shells) it says where to go; it never claims a message was sent. */
export function askParent(parentFirstName?: string, open?: (target: string) => void) {
  if (open) { open("ask-parent:locked"); return; }
  studentStore.toast(`Open "Ask your parent" to send ${parentFirstName ?? "your parent"} the link.`);
}

export function LockIcon({ size = 14, className = "" }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} aria-hidden="true" className={`flex-none ${className}`}>
      <rect x="2.5" y="7" width="11" height="8" rx="2" fill="currentColor" />
      <path d="M5 7V5a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

export function LockBadge({ className = "", label = "Full plan" }: { className?: string; label?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border-2 border-ns-dark bg-[#fdebc8] px-2 py-[2px] text-[12px] font-black text-[#5c3d07] ${className}`}>
      <LockIcon size={11} />{label}
    </span>
  );
}

/** A card in place of something locked. `small` for the island pop-up. */
export function LockedCard({ reason, small, className = "" }: { reason: LockReason; small?: boolean; className?: string }) {
  const c = LOCK_COPY[reason];
  const parent = useContext(ParentNameContext), open = useContext(AskParentContext);
  return (
    <div role="note" aria-label={`${c.title}: part of the full plan`} className={`flex flex-col gap-1.5 rounded-[16px] border-2 border-dashed border-[#c99a3c] bg-[#fff7e6] ${small ? "px-3 py-2" : "px-4 py-3"} ${className}`}>
      <span className="flex items-center gap-1.5 text-[13px] font-black text-[#5c3d07]"><LockIcon size={13} />{c.title}</span>
      {!small && <span className="text-[14px] leading-snug text-[#4e6667]">{c.line}</span>}
      <span className="text-[14px] font-bold leading-snug text-[#4e6667]">{LOCK_NOTE}</span>
      <button type="button" onClick={() => askParent(parent, open)}
        className="min-h-[40px] self-start cursor-pointer rounded-[12px] border-2 border-b-4 border-ns-dark bg-white px-3 py-1 text-[13px] font-black text-ns-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ns-ink in-[[data-compact]]:min-h-11 transition-transform duration-100 active:not-disabled:translate-y-[2px] active:not-disabled:border-b-2 motion-reduce:transition-none motion-reduce:active:not-disabled:translate-y-0">
        {SHOW_PARENT.en}
      </button>
    </div>
  );
}

/** One tappable line for a locked row in a list (opens the sheet). */
export function LockLine({ reason }: { reason: LockReason }) {
  return (
    <button type="button" onClick={() => planStore.showLock(reason)}
      className="flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-[12px] border-2 border-dashed border-[#c99a3c] bg-[#fff7e6] px-3 py-1.5 text-left text-[14px] font-extrabold leading-snug text-ns-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ns-ink">
      <LockIcon size={14} className="text-[#5c3d07]" />{LOCK_NOTE}
    </button>
  );
}

/** The sheet a locked button opens (drawn once by the app shell, over everything). */
export function LockSheet({ reason, compact, onClose }: { reason: LockReason; compact: boolean; onClose: () => void }) {
  const c = LOCK_COPY[reason];
  const ok = useRef<HTMLButtonElement>(null);
  const parent = useContext(ParentNameContext), open = useContext(AskParentContext);
  /* Sheet: focus starts on OK, Tab stays in the sheet, the app behind is inert, focus goes back to the locked button */
  return (
    <Sheet backdropClassName={`absolute inset-0 z-[120] flex bg-ns-dark/45 ${compact ? "items-end" : "items-center justify-center"}`} onClose={onClose} initialFocus={ok}
      label={`${c.title}: part of the full plan`} dialogProps={{ "data-li-lock": reason, "data-ui": "study", "data-calm": "" }}
      className={`flex flex-col gap-3 bg-white text-ns-ink shadow-[0_12px_32px_rgb(15_61_64/0.10)] ${compact ? "w-full rounded-t-[24px] px-4 pt-4 pb-[max(16px,env(safe-area-inset-bottom))]" : "w-[440px] rounded-[24px] px-6 py-5"}`}>
        <div className="flex items-center gap-3">
          <span className="flex size-12 flex-none items-center justify-center rounded-full bg-[#fdf0d5] text-ns-ink"><LockIcon size={22} /></span>
          <h2 className={`m-0 ${TITLE_FONT} text-[24px] font-semibold leading-tight`}>{c.title}</h2>
        </div>
        <p className="m-0 text-[15px] leading-snug text-[#4e6667]">{c.line}</p>
        <div className="rounded-[16px] bg-[#e6f0ef] px-3 py-2.5">
          <b className={`${TITLE_FONT} text-[18px] font-semibold leading-tight text-ns-ink`}>{YOURS_NOW.en}</b>
          <ul className="m-0 mt-1 flex list-none flex-col gap-0.5 p-0 text-[15px]">
            {FREE_FOR_YOU.map((f) => <li key={f} className="flex items-start gap-1.5"><span className="text-[#1b7f88]" aria-hidden="true"><CheckIcon /></span>{f}</li>)}
          </ul>
        </div>
        <p className="m-0 text-[15px] font-bold leading-snug text-[#4e6667]">{LOCK_NOTE}</p>
        <div className={`flex gap-2 ${compact ? "flex-col" : "flex-wrap"}`}>
          <button ref={ok} type="button" onClick={onClose}
            className={kb("", false, "min-h-12 flex-1")}>
            OK
          </button>
          <button type="button" onClick={() => { onClose(); askParent(parent, open); }}
            className={kb("g", false, "min-h-12 flex-1")}>
            {SHOW_PARENT.en}
          </button>
        </div>
    </Sheet>
  );
}

/** "3 of 5 worked solutions left this week, more on Monday" (nothing on the full plan). */
export function SolutionsNote({ left, className = "" }: { left: number; className?: string }) {
  const line = solutionsLine(left);
  if (!line) return null;
  return <span role="status" className={`inline-flex items-center gap-1 text-[13px] font-extrabold ${left > 0 ? "text-[#4e6667]" : "text-[#8a3418]"} ${className}`}>{line}</span>;
}

/** The AI tutor button's label on the free plan. */
export function TutorLockLabel() {
  return <><LockIcon size={13} />AI tutor</>;
}

/** Open the lock sheet (for buttons that are drawn but locked). */
export const showLock = (r: LockReason) => planStore.showLock(r);
