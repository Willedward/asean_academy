"use client";

/* "Why did I get it wrong?": four buttons after a miss. One tap answers, the same tap takes it back, and nothing waits for
 * it. Only shown once a question is marked, never while a mock or checkpoint is running. */
import { cx } from "../learn-ui";
import { REASON, REASONS, tapId, type Miss } from "./mistake-rules";
import { mistakeStore, useMistakes } from "./mistake-store";

export function MistakeTap({ miss, className }: { miss: Miss; className?: string }) {
  const { mine } = useMistakes(), now = mine.find((x) => tapId(x) === tapId(miss))?.reason;
  return (
    <div role="group" aria-label="Why did you get it wrong?" className={cx("flex flex-wrap items-center gap-2 text-[#0f3d40]", className)}>
      <span className="mr-1 text-[14px] font-bold">Why did you get it wrong?</span>
      {REASONS.map((r) => (
        <button key={r} type="button" aria-pressed={now === r} onClick={() => mistakeStore.tap(miss, r)}
          className={cx("min-h-11 cursor-pointer rounded-full border px-3.5 text-[14px] font-bold text-[#0f3d40] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40]", now === r ? "border-[#1b7f88] bg-[#e6f0ef]" : "border-[#d6d2c6] bg-white hover:border-[#1b7f88]")}>
          {REASON[r].tap}
        </button>
      ))}
    </div>
  );
}
