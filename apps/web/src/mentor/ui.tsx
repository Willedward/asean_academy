"use client";

/* The mentor app's building blocks, in the Focus look: white cards with a 1px line, Fraunces titles, Figtree text,
 * one gold button per screen, outline buttons for the rest, sentence case. Colours come from mentor.css. */
import {
  type ButtonHTMLAttributes, type InputHTMLAttributes, type KeyboardEvent, type ReactNode, type SelectHTMLAttributes,
  type TextareaHTMLAttributes, useId, useRef,
} from "react";

export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");

export function Card({ children, className, label, tone }: {
  children: ReactNode; className?: string; label?: string; tone?: "plain" | "gold" | "sea";
}) {
  return (
    <section aria-label={label} className={cx(
      "flex min-w-0 flex-col gap-3 rounded-2xl border p-4 sm:p-5",
      tone === "gold" ? "border-[var(--mt-gold-edge)] bg-[var(--mt-gold-soft)]"
        : tone === "sea" ? "border-[var(--mt-line)] bg-[var(--mt-sea)]"
          : "border-[var(--mt-line)] bg-[var(--mt-card)]",
      className)}>
      {children}
    </section>
  );
}

export function H1({ children, id }: { children: ReactNode; id?: string }) {
  return <h1 id={id} className="mt-title m-0 text-[28px] leading-[1.15] font-semibold sm:text-[34px]">{children}</h1>;
}
export function H2({ children, id }: { children: ReactNode; id?: string }) {
  return <h2 id={id} className="mt-title m-0 text-[20px] leading-tight font-semibold">{children}</h2>;
}
export function Muted({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cx("m-0 text-[14px] leading-[1.5] text-pretty text-[var(--mt-muted)]", className)}>{children}</p>;
}

type BtnKind = "gold" | "outline" | "quiet" | "danger";
export function Btn({ kind = "outline", className, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & {
  kind?: BtnKind;
}) {
  return (
    <button type="button" {...rest} className={cx(btnClass(kind), className)}>{children}</button>
  );
}
export function btnClass(kind: BtnKind = "outline") {
  return cx(
    "mt-press inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full px-5 text-[15px]",
    "font-semibold no-underline disabled:cursor-not-allowed disabled:opacity-100 disabled:border-[var(--mt-line)] disabled:bg-[var(--mt-sea)] disabled:text-[var(--mt-muted)]",
    kind === "gold" && "border border-[var(--mt-gold-edge)] bg-[var(--mt-gold)] text-[var(--mt-gold-ink)] hover:bg-[#f5b552]",
    kind === "outline" && "border border-[var(--mt-line-strong)] bg-[var(--mt-card)] text-[var(--mt-ink)] hover:border-[var(--mt-teal)]",
    kind === "quiet" && "min-h-10 border border-transparent bg-transparent px-2 text-[var(--mt-teal)] underline-offset-4 hover:underline",
    kind === "danger" && "border border-[var(--mt-coral)] bg-[var(--mt-card)] text-[var(--mt-coral)] hover:bg-[var(--mt-coral-soft)]",
  );
}

export function Chip({ children, tone = "plain" }: { children: ReactNode; tone?: "plain" | "teal" | "coral" | "gold" }) {
  return (
    <span className={cx(
      "inline-flex items-center gap-1 rounded-full border px-[10px] py-[3px] text-[13px] font-semibold whitespace-nowrap",
      tone === "teal" && "border-transparent bg-[var(--mt-teal-soft)] text-[var(--mt-teal)]",
      tone === "coral" && "border-transparent bg-[var(--mt-coral-soft)] text-[var(--mt-coral)]",
      tone === "gold" && "border-[var(--mt-gold-edge)] bg-[var(--mt-gold-soft)] text-[var(--mt-ink)]",
      tone === "plain" && "border-[var(--mt-line)] bg-[var(--mt-card)] text-[var(--mt-muted)]",
    )}>{children}</span>
  );
}

const fieldClass = cx(
  "box-border w-full rounded-xl border border-[var(--mt-field)] bg-[var(--mt-card)] px-3 py-[10px] text-[16px]",
  "text-[var(--mt-ink)] placeholder:text-[var(--mt-muted)]",
);

export function Field({ label, hint, children, count }: { label: string; hint?: string; children: ReactNode; count?: string }) {
  return (
    <label className="flex min-w-0 flex-col gap-[6px] text-[15px] font-semibold">
      <span className="flex items-baseline justify-between gap-2">{label}{count && <span className="mt-num text-[13px] font-medium text-[var(--mt-muted)]">{count}</span>}</span>
      {children}
      {hint && <span className="text-[13px] leading-[1.45] font-medium text-[var(--mt-muted)]">{hint}</span>}
    </label>
  );
}
export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cx(fieldClass, props.className)} />;
}
export function Area(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={cx(fieldClass, "min-h-[88px] leading-[1.5]", props.className)} />;
}
export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cx(fieldClass, "cursor-pointer", props.className)} />;
}

export function Check({ checked, onChange, children }: { checked: boolean; onChange: (on: boolean) => void; children: ReactNode }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 text-[15px] leading-[1.45]">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)}
        className="mt-[3px] h-5 w-5 flex-none cursor-pointer accent-[var(--mt-teal)]" />
      <span>{children}</span>
    </label>
  );
}

/** Tabs with the standard keys: arrows, Home and End, one tab stop. */
export function Tabs<K extends string>({ tabs, value, onChange, label }: {
  tabs: [K, string, number?][]; value: K; onChange: (k: K) => void; label: string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const key = (e: KeyboardEvent, i: number) => {
    const n = tabs.length;
    const next = e.key === "ArrowRight" ? (i + 1) % n : e.key === "ArrowLeft" ? (i - 1 + n) % n
      : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
    if (next < 0) return;
    e.preventDefault();
    onChange(tabs[next]![0]);
    refs.current[next]?.focus();
  };
  return (
    <div role="tablist" aria-label={label} className="flex gap-1 overflow-x-auto border-b border-[var(--mt-line)]">
      {tabs.map(([k, text, count], i) => (
        <button key={k} id={`tab-${k}`} aria-controls="mt-tabpanel" ref={(el) => { refs.current[i] = el; }} type="button" role="tab" aria-selected={value === k}
          tabIndex={value === k ? 0 : -1} onClick={() => onChange(k)} onKeyDown={(e) => key(e, i)}
          className={cx("-mb-px min-h-11 cursor-pointer border-b-2 bg-transparent px-3 text-[15px] font-semibold whitespace-nowrap",
            value === k ? "border-[var(--mt-teal)] text-[var(--mt-ink)]" : "border-transparent text-[var(--mt-muted)] hover:text-[var(--mt-ink)]")}>
          {text}{count !== undefined && <span className="mt-num ml-1 text-[13px] text-[var(--mt-muted)]">{count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Notice({ tone = "plain", children }: { tone?: "plain" | "error" | "good"; children: ReactNode }) {
  return (
    <div role={tone === "error" ? "alert" : "status"} className={cx(
      "rounded-xl border px-4 py-3 text-[15px] leading-[1.45]",
      tone === "error" && "border-[var(--mt-coral)] bg-[var(--mt-coral-soft)] text-[var(--mt-ink)]",
      tone === "good" && "border-transparent bg-[var(--mt-teal-soft)] text-[var(--mt-ink)]",
      tone === "plain" && "border-[var(--mt-line)] bg-[var(--mt-sea)] text-[var(--mt-ink)]",
    )}>{children}</div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-2 rounded-2xl border border-dashed border-[var(--mt-line-strong)] p-5">
      <b className="text-[16px]">{title}</b>
      {children && <span className="text-[14px] leading-[1.5] text-[var(--mt-muted)]">{children}</span>}
    </div>
  );
}

export function Row({ children, onClick, label }: { children: ReactNode; onClick?: () => void; label?: string }) {
  const cls = "flex w-full min-w-0 items-center gap-3 rounded-xl border border-[var(--mt-line)] bg-[var(--mt-card)] px-3 py-3 text-left text-[var(--mt-ink)]";
  if (!onClick) return <div className={cls}>{children}</div>;
  return (
    <button type="button" data-label={label} onClick={onClick}
      className={cx(cls, "mt-press cursor-pointer hover:border-[var(--mt-teal)]")}>
      {children}
      <Icon name="chevron" className="ml-auto flex-none text-[var(--mt-muted)]" />
    </button>
  );
}

/** A first-letter circle, for the child and for mentors without a photo. */
export function Avatar({ name, size = 40, photo }: { name: string; size?: number; photo?: string | null }) {
  if (photo) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={photo} alt="" width={size} height={size} className="flex-none rounded-full object-cover outline outline-1 -outline-offset-1 outline-[color-mix(in_srgb,var(--mt-ink)_12%,transparent)]" />;
  }
  return (
    <span aria-hidden="true" style={{ width: size, height: size, fontSize: size * 0.42 }}
      className="mt-title inline-flex flex-none items-center justify-center rounded-full bg-[var(--mt-teal-soft)] font-semibold text-[var(--mt-teal)]">
      {(name.trim()[0] ?? "?").toUpperCase()}
    </span>
  );
}

const PATHS: Record<string, string> = {
  today: "M4 11.5 12 5l8 6.5V20a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z",
  sessions: "M7 3v3M17 3v3M4 9h16M5 6h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1z",
  students: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14c2 .7 3 2.8 3 6",
  times: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  live: "M4 7h11a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1zM16 10.5l5-3v9l-5-3",
  pay: "M3 7h18v10H3zM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM6 10v.01M18 14v.01",
  profile: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4.4 3.6-8 8-8s8 3.6 8 8",
  help: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17v.01",
  chevron: "M9 6l6 6-6 6",
  back: "M15 6l-6 6 6 6",
  check: "M5 12.5l4.5 4.5L19 7.5",
  link: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
  shield: "M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6z",
  plus: "M12 5v14M5 12h14",
  close: "M6 6l12 12M18 6 6 18",
};
export function Icon({ name, className, size = 20 }: { name: keyof typeof PATHS | string; className?: string; size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d={PATHS[name] ?? ""} />
    </svg>
  );
}

export function BackLink({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick}
      className="inline-flex min-h-10 cursor-pointer items-center gap-1 self-start border-0 bg-transparent p-0 text-[15px] font-semibold text-[var(--mt-teal)]">
      <Icon name="back" size={18} />{children}
    </button>
  );
}

/** A label above a value, for small facts like "Weakest topic". */
export function Fact({ label, value, sub }: { label: string; value: ReactNode; sub?: string }) {
  const id = useId();
  return (
    <div role="group" className="flex min-h-[92px] min-w-0 flex-col gap-1 rounded-xl border border-[var(--mt-line)] bg-[var(--mt-card)] p-3" aria-labelledby={id}>
      <span id={id} className="text-[13px] font-semibold text-[var(--mt-muted)]">{label}</span>
      <span className="mt-num text-[20px] leading-tight font-semibold">{value}</span>
      {sub && <span className="text-[13px] text-[var(--mt-muted)]">{sub}</span>}
    </div>
  );
}
