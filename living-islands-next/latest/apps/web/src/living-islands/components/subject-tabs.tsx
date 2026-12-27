"use client";

import { useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";

import { useStill } from "../lib/viewport";
import { SUBJECTS } from "../sample-data";
import { SUBJECT_ORDER, type Subject } from "../types";

function SubjectIcon({ subject }: { subject: Subject }) {
  if (subject === "english")
    return (
      <svg viewBox="0 0 24 24" width={20} height={20} aria-hidden>
        <path d="M3 5 Q8 3 12 6 Q16 3 21 5 V19 Q16 17 12 20 Q8 17 3 19Z" fill="#fffaf0" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" />
        <path d="M12 6 V20" stroke="currentColor" strokeWidth={2} />
      </svg>
    );
  if (subject === "maths")
    return (
      <svg viewBox="0 0 24 24" width={20} height={20} aria-hidden>
        <path d="M3 20 L3 5 L18 20Z" fill="#fffaf0" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" />
        <path d="M7 16 L7 13 L10 16Z" fill="currentColor" />
      </svg>
    );
  return (
    <svg viewBox="0 0 24 24" width={20} height={20} aria-hidden>
      <g fill="currentColor">
        <rect x="3" y="3" width="5" height="5" /><rect x="10" y="3" width="5" height="5" opacity=".45" /><rect x="17" y="3" width="4" height="5" />
        <rect x="3" y="10" width="5" height="5" opacity=".45" /><rect x="10" y="10" width="5" height="5" /><rect x="17" y="10" width="4" height="5" opacity=".45" />
        <rect x="3" y="17" width="5" height="4" /><rect x="10" y="17" width="5" height="4" opacity=".45" />
      </g>
      <rect x="17" y="17" width="4" height="4" fill="none" stroke="currentColor" strokeWidth={1.6} strokeDasharray="2 1.5" />
    </svg>
  );
}

function Ring({ progress }: { progress: number }) {
  const L = 2 * Math.PI * 7;
  return (
    <svg viewBox="0 0 20 20" width={18} height={18} aria-label={`${Math.round(progress * 100)}% done`} className="text-[var(--accf)] group-aria-selected:text-[#fffaf0]">
      <circle cx="10" cy="10" r="7" fill="none" stroke="currentColor" strokeOpacity={0.25} strokeWidth={3} />
      <circle cx="10" cy="10" r="7" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeDasharray={`${(L * progress).toFixed(1)} ${L.toFixed(1)}`} transform="rotate(-90 10 10)" />
    </svg>
  );
}

/**
 * English | Maths | GAT tabs, top centre of the map. A coloured pill slides under the active tab.
 * The pill is re-measured whenever the tabs change size (fixes the prototype bug where it measured 0 wide
 * while the tabs were hidden for a brand-new student).
 * The slide is a FLIP: the pill is laid out at the new tab straight away, then a transform animates it from where it
 * was (220 ms ease-out), so no layout runs during the slide (perf P-12).
 */
export function SubjectTabs({
  current,
  progress,
  onPick,
  disabled,
  inline,
}: {
  current: Subject;
  progress: Record<Subject, number>;
  onPick: (s: Subject) => void;
  disabled?: boolean;
  /** Phone and tablet: a normal block (not pinned over the map), with 44 px tall buttons. */
  inline?: boolean;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const btns = useRef<Record<string, HTMLButtonElement | null>>({});
  const [pill, setPill] = useState<{ left: number; width: number } | null>(null);
  const [animate, setAnimate] = useState(false);
  const pillRef = useRef<HTMLSpanElement>(null);
  const prev = useRef<{ left: number; width: number } | null>(null);
  const still = useStill();

  /* FLIP: from the old place and width to the new one, with transform only */
  useLayoutEffect(() => {
    const was = prev.current, el = pillRef.current;
    prev.current = pill;
    if (!pill || !was || !el || !animate || still || (was.left === pill.left && was.width === pill.width)) return;
    el.getAnimations().forEach((a) => a.cancel());
    el.animate(
      [{ transform: `translateX(${was.left - pill.left}px) scaleX(${was.width / pill.width})` }, { transform: "none" }],
      { duration: 220, easing: "cubic-bezier(.215,.61,.355,1)" },
    );
  }, [pill, animate, still]);

  useLayoutEffect(() => {
    const measure = () => {
      const b = btns.current[current];
      if (b && b.offsetWidth) setPill({ left: b.offsetLeft, width: b.offsetWidth });
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (wrap.current) ro.observe(wrap.current);
    return () => ro.disconnect();
  }, [current]);

  /* A-20: a real tablist. Left and Right (and Home, End) move to the next subject and open it. */
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key) || disabled) return;
    e.preventDefault();
    const n = SUBJECT_ORDER.length, i = SUBJECT_ORDER.indexOf(current);
    const to = e.key === "Home" ? 0 : e.key === "End" ? n - 1 : (i + (e.key === "ArrowRight" ? 1 : -1) + n) % n;
    const s = SUBJECT_ORDER[to]!;
    setAnimate(true);
    onPick(s);
    btns.current[s]?.focus();
  };

  return (
    <>
    {/* A-12: the map screens have no visible title, so the page's h1 is here, named after the open subject.
        A-19: focus comes back to it when you leave an island (tabIndex -1, so Tab never stops on it). */}
    <h1 data-map-h1 tabIndex={-1} className="sr-only outline-none">{SUBJECTS[current].label} map</h1>
    <div
      ref={wrap}
      role="tablist"
      aria-label="Choose subject"
      onKeyDown={onKeyDown}
      className={inline
        /* look check 25 Dec (MAP-2): a Focus 1px line and a light shadow instead of the thick game border and lip */
        ? "relative flex w-full min-w-0 max-w-[460px] gap-0.5 rounded-[18px] border border-[#e4e1d8] bg-white p-1 shadow-[0_1px_3px_rgba(20,40,40,0.08)] isolate"
        : "absolute left-1/2 top-[22px] z-[8] flex -translate-x-1/2 gap-1 rounded-[18px] border border-[#e4e1d8] bg-white p-[5px] shadow-[0_2px_8px_rgba(20,40,40,0.10)] isolate"}
    >
      {pill && (
        <span
          ref={pillRef}
          aria-hidden
          className={`absolute -z-10 origin-left rounded-[13px] ${inline ? "bottom-1 top-1" : "bottom-[5px] top-[5px]"}`}
          style={{
            left: pill.left,
            width: pill.width,
            background: SUBJECTS[current].fill,
            transition: animate && !still ? "background-color .22s ease" : "none",
          }}
        />
      )}
      {SUBJECT_ORDER.map((s) => {
        const on = s === current;
        return (
          <button
            key={s}
            ref={(el) => { btns.current[s] = el; }}
            type="button"
            role="tab"
            aria-selected={on}
            tabIndex={on ? 0 : -1}
            disabled={disabled && !on}
            onClick={() => { setAnimate(true); onPick(s); }}
            style={{ ["--acc" as string]: SUBJECTS[s].accent, ["--accf" as string]: SUBJECTS[s].fill }}
            /* MAP-6: on phone the tabs may shrink (min-w-0), the label truncates and the ring stays inside the tab */
            className={`group inline-flex items-center rounded-[13px] ${inline ? "min-h-[44px] min-w-0 flex-auto justify-center gap-[5px] overflow-hidden px-1 text-[14px]" : "gap-[7px] px-3 py-[7px] text-[15px]"} font-bold transition-colors duration-300 ${
              on ? "text-[#fffaf0]" : "text-ns-ink hover:bg-[#f6f4ee]"
            } focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ns-ink ${pill ? "" : on ? "bg-[var(--accf)]" : ""}`}
          >
            <span className={`flex-none ${on ? "text-[#fffaf0]" : "text-ns-ink"}`}><SubjectIcon subject={s} /></span>
            <span className="min-w-0 truncate">{SUBJECTS[s].label}</span>
            <span className="flex flex-none"><Ring progress={progress[s]} /></span>
          </button>
        );
      })}
    </div>
    </>
  );
}
