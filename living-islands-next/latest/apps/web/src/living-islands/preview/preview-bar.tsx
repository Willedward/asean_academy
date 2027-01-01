"use client";

/* The preview bar (10 Dec 2026, Alvaro: "all the buttons are all over the place so im confused"): every reviewer
 * control that sits around the app, in one sticky bar above the app frame, in this order:
 *   Jump to (the Demo menu, sorted into areas, with search) | View: Laptop, Tablet, Phone | Music, Sounds | Reset | Full screen | About
 * The last button's note shows under the bar. Not part of the app: nothing in the app frame changed. */
import { useEffect, useRef, useState, type ReactNode } from "react";

import { DemoPanel, ReviewerNotes, type DemoCommand } from "./demo-menu";
import type { Subject } from "../types";

export type Frame = "desktop" | "tablet" | "phone";
const FRAMES: { key: Frame; label: string; title: string }[] = [
  { key: "desktop", label: "Laptop", title: "Laptop layout (the 1280 x 800 stage scaled to fit)" },
  { key: "tablet", label: "Tablet", title: "Tablet frame, 820 x 1180" },
  { key: "phone", label: "Phone", title: "Phone frame, 390 x 844" },
];

const PILL = "inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-extrabold focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ns-ink";
const GHOST = `${PILL} border-2 border-ns-line bg-white text-ns-ink hover:border-ns-ink`;

function Label({ children }: { children: ReactNode }) {
  return <span className="text-[11px] font-black uppercase tracking-[0.08em] text-ns-muted max-[759px]:w-14">{children}</span>;
}

/** Closes a pop-up on Escape or a click outside `ref`. */
function useDismiss(open: boolean, close: () => void, ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    const down = (e: PointerEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) close(); };
    document.addEventListener("keydown", key); document.addEventListener("pointerdown", down);
    return () => { document.removeEventListener("keydown", key); document.removeEventListener("pointerdown", down); };
  }, [open, close, ref]);
}

export function PreviewBar({ subject, level, music, sounds, note, run, frame, setFrame, layout, onFull }: {
  subject: Subject; level: number; music: boolean; sounds: boolean; note?: string; run: (c: DemoCommand) => void;
  frame: Frame; setFrame: (f: Frame) => void;
  /** e.g. "desktop" or "phone, Lite mode": shown in About */
  layout: string;
  onFull: () => void;
}) {
  const [open, setOpen] = useState<null | "jump" | "about" | "more">(null);
  const barRef = useRef<HTMLDivElement>(null);
  const close = useRef(() => setOpen(null)).current;
  useDismiss(open !== null, close, barRef);
  const toggle = (k: "jump" | "about" | "more") => setOpen((o) => (o === k ? null : k));

  return (
    <div ref={barRef} data-preview-bar className="sticky top-0 z-[150] -mx-1 rounded-b-[18px] bg-[#efe9dc]/95 px-1 pb-2 pt-2 backdrop-blur font-ns">
      <div className="relative flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[18px] border border-ns-line bg-[#fffaf0] px-3 py-2 shadow-[0_2px_10px_rgba(10,42,44,.06)]" role="toolbar" aria-label="Preview controls (not part of the app)">
        {/* 1. where to go */}
        <button type="button" aria-expanded={open === "jump"} aria-controls="li-jump" onClick={() => toggle("jump")}
          className={`${PILL} bg-ns-ink text-white hover:bg-ns-dark`}>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h10" /></svg>
          Jump to a screen
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true" className={open === "jump" ? "rotate-180" : ""}><path d="m6 9 6 6 6-6" /></svg>
        </button>

        {/* phones: the rest folds into More (on wider screens the wrapper below is display: contents) */}
        <button type="button" aria-expanded={open === "more"} onClick={() => toggle("more")} className={`${GHOST} ml-auto min-[760px]:hidden`}>
          More
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true" className={open === "more" ? "rotate-180" : ""}><path d="m6 9 6 6 6-6" /></svg>
        </button>
        <div className={`min-[760px]:contents ${open === "more" ? "max-[759px]:absolute max-[759px]:inset-x-0 max-[759px]:top-[calc(100%+6px)] max-[759px]:z-10 max-[759px]:flex max-[759px]:flex-col max-[759px]:items-start max-[759px]:gap-3 max-[759px]:rounded-[18px] max-[759px]:border max-[759px]:border-ns-line max-[759px]:bg-[#fbfaf7] max-[759px]:p-3 max-[759px]:shadow-[0_12px_40px_rgba(10,42,44,.18)]" : "max-[759px]:hidden"}`}>
        {/* 2. device view */}
        <div className="flex items-center gap-1.5" role="group" aria-label="View as">
          <Label>View</Label>
          <div className="flex rounded-full border-2 border-ns-line bg-white p-0.5">
            {FRAMES.map((f) => (
              <button key={f.key} type="button" title={f.title} aria-pressed={frame === f.key} onClick={() => setFrame(f.key)}
                className="h-8 rounded-full px-3 text-[13px] font-extrabold text-ns-ink focus-visible:outline-[3px] focus-visible:outline-offset-1 focus-visible:outline-ns-ink aria-pressed:bg-ns-ink aria-pressed:text-white">
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* 3. sound */}
        <div className="flex items-center gap-1.5" role="group" aria-label="Sound">
          <Label>Sound</Label>
          <button type="button" aria-pressed={music} onClick={() => run({ kind: "music", on: !music })} className={`${GHOST} aria-pressed:border-[#c87a1e] aria-pressed:bg-[#fbe7c4]`}>
            Music {music ? "on" : "off"}
          </button>
          <button type="button" aria-pressed={sounds} onClick={() => run({ kind: "sounds", on: !sounds })} className={`${GHOST} aria-pressed:border-[#c87a1e] aria-pressed:bg-[#fbe7c4]`}>
            Sounds {sounds ? "on" : "off"}
          </button>
        </div>

        {/* 4. page-wide actions, pushed right */}
        <div className="flex items-center gap-1.5 min-[760px]:ml-auto">
          <button type="button" title="Reload the page with the sample student (clears every change)" onClick={() => window.location.reload()} className={GHOST}>Reset</button>
          <button type="button" title="The app fills the window, like the real product" onClick={onFull} className={GHOST}>Full screen</button>
          <button type="button" aria-expanded={open === "about"} aria-controls="li-about" onClick={() => toggle("about")} className={GHOST}>About</button>
        </div>
        </div>

        {open === "jump" && (
          <div id="li-jump" role="dialog" aria-label="Jump to a screen"
            className="absolute inset-x-0 top-[calc(100%+6px)] z-10 max-h-[min(72dvh,640px)] overflow-y-auto rounded-[18px] border border-ns-line bg-[#fbfaf7] p-3 shadow-[0_12px_40px_rgba(10,42,44,.18)]">
            <DemoPanel subject={subject} level={level} run={(c) => { run(c); setOpen(null); }} />
          </div>
        )}
        {open === "about" && (
          <div id="li-about" role="dialog" aria-label="About this preview"
            className="absolute right-0 top-[calc(100%+6px)] z-10 max-h-[min(72dvh,640px)] w-[min(560px,100%)] overflow-y-auto rounded-[18px] border border-ns-line bg-[#fbfaf7] p-4 text-[13px] leading-[1.5] text-ns-ink shadow-[0_12px_40px_rgba(10,42,44,.18)]">
            <h3 className="m-0 mb-1 font-display text-[18px] font-semibold">About this preview</h3>
            <p className="m-0 mb-2">Living Islands, rebuilt in William&apos;s format (Next.js, React 19, TypeScript, Tailwind) with sample data and the repo&apos;s real content: the map and home screen, lessons, practice, mocks, review, the parent&apos;s view, sign-up, tutoring and more.</p>
            <ul className="m-0 mb-3 list-disc pl-5">
              <li><b>Jump to a screen</b> opens any screen or state, sorted by area. You can search too.</li>
              <li><b>View</b> shows the app as on a laptop, tablet or phone. Layout in use: {layout}.</li>
              <li><b>Reset</b> goes back to the sample student. <b>Full screen</b> shows the final product view.</li>
              <li>Everything inside the dark frame is the app itself.</li>
            </ul>
            <ReviewerNotes />
          </div>
        )}
      </div>
      <p role="status" className="m-0 min-h-[18px] px-3 pt-1 text-[12px] font-bold text-ns-muted">{note}</p>
    </div>
  );
}
