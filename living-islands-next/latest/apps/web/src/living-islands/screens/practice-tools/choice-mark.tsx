"use client";

/* One selected look for the practice tools (look check 25 Dec 2026, LESB-9 and LESB-14): a picked option shows a radio
 * dot and a 2px teal border, a picked chip shows a tick, and right or wrong marks carry a tick or a cross, so nothing
 * relies on a faint tint or on colour alone. */
import { cx } from "../learn-ui";

const FOCUS = "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40]";

/** An option card (part, language, track). Same outer size picked or not: the 2px border eats 1px of padding. */
export const optionBox = (on: boolean, extra?: string) => cx(
  "flex min-h-11 cursor-pointer items-center gap-3 rounded-[12px] text-left",
  on ? "border-2 border-[#17796f] bg-[#e6f0ef] px-[15px] py-[11px]" : "border border-[#cfcabd] bg-white px-4 py-3",
  FOCUS, extra,
);

/** The radio dot at the start of an option card. */
export function RadioDot({ on }: { on: boolean }) {
  return (
    <span aria-hidden className={cx("grid size-5 flex-none place-items-center rounded-full border-2 bg-white", on ? "border-[#17796f]" : "border-[#7f9292]")}>
      {on && <i className="block size-2.5 rounded-full bg-[#17796f]" />}
    </span>
  );
}

export function Tick({ className = "size-4" }: { className?: string }) {
  return <svg viewBox="0 0 16 16" aria-hidden className={cx("flex-none", className)}><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}
export function Cross({ className = "size-4" }: { className?: string }) {
  return <svg viewBox="0 0 16 16" aria-hidden className={cx("flex-none", className)}><path d="M4.5 4.5l7 7M11.5 4.5l-7 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>;
}

/** A pill chip (minutes, days): picked is filled teal with a tick. */
export const chipBox = (on: boolean, extra?: string) => cx(
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full border-2 px-4 text-[15px] font-bold",
  on ? "border-[#17796f] bg-[#17796f] text-white" : "border-[#e4e1d8] bg-white text-[#0f3d40]",
  FOCUS, extra,
);

/** A score chip with its mark: all right (tick, teal), none right (cross, coral), part right (plain). */
export function ScoreChip({ got, max }: { got: number; max: number }) {
  const all = got === max, none = got === 0;
  const tone = all ? "bg-[#e6f0ef] text-[#17796f]" : none ? "bg-[#fbecea] text-[#a3291d]" : "bg-[#f3f1ea] text-[#0f3d40]";
  return (
    <span className={cx("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-[3px] text-[13px] font-bold", tone)}>
      {all ? <Tick className="size-3.5" /> : none ? <Cross className="size-3.5" /> : null}
      <span>{got} / {max}</span>
      <span className="sr-only">{all ? " Right" : none ? " Not right" : " Partly right"}</span>
    </span>
  );
}
