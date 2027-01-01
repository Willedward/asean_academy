"use client";

/* Small pieces the test-season screens share (student side, Calm look). The page itself is the live hour's
 * StudentShell, which already carries data-ui="study" data-calm on its root. */
import { useState, type ReactNode } from "react";

import { useCompact } from "../../components/compact";
import { BODY, FLOW_CARD } from "../live-hour/student-shell";
import { FOCUS, MUTED, h2, pbadge } from "../pages/me/ui";

export { BODY, FLOW_CARD, FOCUS, MUTED };
export const H2 = h2("text-[20px]!");
export const SMALL = `m-0 text-[14px] leading-[1.45] ${MUTED}`;
export const APPROX = pbadge("soft");
/** Two columns on the laptop stage, one on phone. */
export function Cols({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  const cc = useCompact();
  return <div className={`grid items-start ${cc ? "gap-4" : wide ? "grid-cols-[1.5fr_1fr] gap-5" : "grid-cols-2 gap-5"}`}>{children}</div>;
}
export function Card({ title, label, children, tone = "white" }: { title?: ReactNode; label?: string; children: ReactNode; tone?: "white" | "sea" }) {
  return (
    <section aria-label={label} className={`${FLOW_CARD} ${tone === "sea" ? "border-[#cfe3e0]! bg-[#e6f0ef]!" : ""}`}>
      {title && <h2 className={`m-0 ${H2}`}>{title}</h2>}
      {children}
    </section>
  );
}

/** A checklist the child can tick (kept on this page only). */
export function Checklist({ items, label }: { items: readonly (readonly [string, string])[]; label: string }) {
  const [on, setOn] = useState<boolean[]>(() => items.map(() => false));
  const done = on.filter(Boolean).length;
  return (
    <div className="flex flex-col gap-2">
      <ul className="m-0 flex list-none flex-col gap-2 p-0" aria-label={label}>
        {items.map(([t, s], i) => (
          <li key={t}>
            <label className={`flex min-h-12 cursor-pointer items-start gap-3 rounded-[12px] border px-3 py-2.5 ${on[i] ? "border-[#9fcdc6] bg-[#e6f0ef]" : "border-[#e4e1d8] bg-white"} has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[#0f3d40]`}>
              <input type="checkbox" className="mt-1 size-5 flex-none accent-[#1b7f88]" checked={!!on[i]} onChange={() => setOn((x) => x.map((v, j) => (j === i ? !v : v)))} />
              <span className="flex flex-col gap-0.5"><b className="text-[16px] font-semibold text-ns-ink">{t}</b><span className={SMALL}>{s}</span></span>
            </label>
          </li>
        ))}
      </ul>
      <p className={SMALL} role="status">{done === items.length ? "All done. Nice and calm." : `${done} of ${items.length} done`}</p>
    </div>
  );
}

/** A bar showing how much of a normal week this is. */
export function LoadBar({ load, label }: { load: number; label: string }) {
  const pct = Math.round(load * 100);
  return (
    <span className="block h-2 w-full overflow-hidden rounded-full bg-[#ece9e0]" role="img" aria-label={label}>
      <i className="block h-full rounded-full bg-[#1b7f88]" style={{ width: `${pct}%` }} />
    </span>
  );
}

/** One line in a list: a bold label and the text under it. */
export function Line({ t, s, right }: { t: ReactNode; s?: ReactNode; right?: ReactNode }) {
  return (
    <li className="flex items-start justify-between gap-3 border-t border-[#efece4] py-2.5 first:border-t-0 first:pt-0">
      <span className="flex min-w-0 flex-col gap-0.5"><b className="text-[16px] font-semibold text-ns-ink">{t}</b>{s && <span className={SMALL}>{s}</span>}</span>
      {right}
    </li>
  );
}
export function Lines({ children, label }: { children: ReactNode; label?: string }) {
  return <ul className="m-0 flex list-none flex-col p-0" aria-label={label}>{children}</ul>;
}
export function Stat({ n, t }: { n: ReactNode; t: string }) {
  return <div className="flex flex-col gap-0.5 rounded-[12px] bg-[#f6f4ee] px-4 py-3"><b className="text-[28px] font-bold leading-none tabular-nums text-[#0f3d40]">{n}</b><span className={SMALL}>{t}</span></div>;
}
