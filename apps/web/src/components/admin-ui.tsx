import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/* The overview's pieces for the administrator pages, in the app look: white cards with a
   hairline and Fraunces numbers (ported 25 Dec 2026 from the 4 Dec calm admin trial). */

const DISPLAY = "[font-family:var(--font-display,Fraunces),Georgia,serif] font-semibold tracking-[-0.02em] tabular-nums";

/** The big tiles at the top of the overview: one number, what it is out of, and a thin bar. */
export function HeadlineTile({
  label,
  value,
  note,
  percentage,
  tone = "plain",
  children,
}: {
  label: string;
  value: ReactNode;
  note: string;
  percentage?: number;
  tone?: "plain" | "sea" | "dark";
  children?: ReactNode;
}) {
  const dark = tone === "dark";
  return (
    <section
      aria-label={label}
      className={cn(
        "flex flex-col gap-2 rounded-3xl border p-6",
        tone === "plain" && "border-ns-line bg-ns-raised",
        tone === "sea" && "border-ns-brand-soft bg-ns-brand-soft",
        dark && "border-ns-ink bg-ns-ink text-white",
      )}
    >
      <h2 className="m-0 text-[15px] font-semibold">{label}</h2>
      <p className={cn(DISPLAY, "m-0 text-[44px] leading-[48px]")}>{value}</p>
      {percentage === undefined ? null : (
        <div
          aria-hidden="true"
          className="h-1.5 overflow-hidden rounded-full bg-ns-line"
        >
          <div
            className="h-full rounded-full bg-ns-success"
            style={{ width: `${Math.max(0, Math.min(100, percentage))}%` }}
          />
        </div>
      )}
      <p
        className={cn(
          "m-0 text-sm",
          dark ? "text-ns-on-dark-muted" : "text-ns-muted",
        )}
      >
        {note}
      </p>
      {children}
    </section>
  );
}

/** A titled card of label and number rows. */
export function StatGroup({
  title,
  rows,
}: {
  title: string;
  rows: { label: string; value: ReactNode }[];
}) {
  return (
    <section className="rounded-2xl border border-ns-line bg-ns-raised p-5">
      <h2 className="m-0 text-[17px] font-bold">{title}</h2>
      <dl className="m-0 mt-2">
        {rows.map((row) => (
          <div
            className="flex items-baseline justify-between gap-4 border-t border-ns-line py-2.5 first:border-t-0 last:pb-0"
            key={row.label}
          >
            <dt className="text-sm text-ns-muted first-letter:uppercase">
              {row.label}
            </dt>
            <dd className="m-0 text-[17px] font-bold tabular-nums">
              {row.value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
