"use client";

/* ------------------------------------------------------------------------------------------------
 * The prototype's celebration card (v24 celebrate / celeInner, the #celeL layer), in Tailwind.
 * CeleLayer is the dimmed layer with the dark card, the slowly turning rays and the falling confetti; the small parts
 * below are the pieces each celebration puts inside the card. Keyframes: celebrate-anim.css (li-cele-*).
 * Reduced motion: no pop, no confetti, rays and birds stand still (as in the prototype).
 * The Settings "Celebrations" switch (G30, misc/celebrate-store.ts) does the same when it is off: the card still says
 * what happened, without confetti, the pop or the turning rays.
 * ---------------------------------------------------------------------------------------------- */
import { useEffect, useRef, type ReactNode } from "react";

import { hbcBody, hbcFit, hbcShadow, type Stage } from "../../art/hornbill-art";
import { medalMarkup } from "../pages/me/icons";
import type { MedalIcon, Tier } from "../pages/me/data";
import { OUTFIT_ART } from "./outfit-art";
import { useCelebrations } from "../misc/celebrate-store";
import { GOLD_BTN } from "../../components/game-ui";
import { playSfx, type SfxName } from "../../lib/sfx";

/** The sound each card plays when it opens (prototype celebrate hook: unit and level -> "level"). */
const CELE_SOUND: Record<string, SfxName> = { level: "level", unit: "level", streak: "streak", badge: "badge" };

const r1 = (v: number) => Math.round(v * 10) / 10;
const FONT_HEAD = "font-[Fredoka,sans-serif] font-semibold";

/* 12 light rays behind the card, the same geometry as the prototype */
const RAYS = Array.from({ length: 12 }, (_, i) => {
  const a = (i * Math.PI) / 6;
  return `M0 0 L ${r1(Math.cos(a - 0.12) * 220)} ${r1(Math.sin(a - 0.12) * 220)} L ${r1(Math.cos(a + 0.12) * 220)} ${r1(Math.sin(a + 0.12) * 220)}Z`;
});
const CONFETTI_COLOURS = ["#f2a93b", "#1b7f88", "#ff9f7a", "#9bdccf", "#fffaf0"];

/** The dimmed layer, the card and the confetti. Escape calls onClose; the first button gets focus. */
export function CeleLayer({ kind, z = "z-[50]", onClose, children }: {
  /** Prototype "c-" + kind on the card (level, streak, badge, unit); kept as data-kind. */
  kind: string;
  /** Tailwind z-index class for the layer. */
  z?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const party = useCelebrations();
  /* the card's sound, once per opening (the ref keeps a Strict Mode re-run quiet). The Sounds switch decides, not
     the Celebrations switch or reduced motion. */
  const sounded = useRef(false);
  useEffect(() => {
    try { box.current?.querySelector("button")?.focus(); } catch { /* focus is a nicety */ }
    if (!sounded.current) { sounded.current = true; playSfx(CELE_SOUND[kind] ?? "level"); }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per opening
  }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);

  return (
    <div className={`absolute inset-0 ${z} flex items-center justify-center bg-[rgba(10,42,44,.55)] font-ns text-[16px] leading-[1.55] font-bold text-[#0f3d40]`}>
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-label="Celebration"
        data-kind={kind}
        data-celebrate={party ? "on" : "off"}
        className={`relative flex min-h-[560px] w-[620px] ${party ? "animate-[li-cele-pop_.45s_cubic-bezier(.2,.9,.3,1.3)]" : ""} flex-col items-center gap-2.5 overflow-hidden rounded-[32px] border-[3px] border-b-[8px] border-ns-dark bg-[#0f3d40] px-8 py-7 text-center text-[#fffaf0] motion-reduce:animate-none [&>*]:relative`}
      >
        <svg className="pointer-events-none absolute! top-[190px] left-1/2 -mt-[450px] -ml-[450px] h-[900px] w-[900px]" viewBox="-200 -200 400 400" aria-hidden="true">
          <g className={`origin-center ${party ? "animate-[li-cele-spin_9s_linear_infinite]" : ""} [transform-box:fill-box] motion-reduce:animate-none`}>
            {RAYS.map((d) => <path key={d} d={d} fill="#ffffff" opacity=".07" />)}
          </g>
        </svg>
        {/* T4-08: the confetti falls inside the card, behind the words and buttons, so it never covers them */}
        {party && <div className="pointer-events-none absolute! inset-0 overflow-hidden motion-reduce:hidden" aria-hidden="true" data-confetti="">
          {Array.from({ length: 22 }, (_, i) => (
            <i
              key={i}
              className="absolute top-[-20px] h-[14px] w-[10px] animate-[li-cele-fall_2.4s_ease-in_forwards] rounded-[4px] border-2 border-ns-dark"
              style={{ left: `${5 + ((i * 41) % 90)}%`, animationDelay: `${r1((i % 7) * 0.12)}s`, background: CONFETTI_COLOURS[i % 5] }}
            />
          ))}
        </div>}
        {children}
      </div>
    </div>
  );
}

/** Small orange heading at the top of the card. */
export function CeleEye({ children }: { children: ReactNode }) {
  return <span className="text-[13px] font-black tracking-[.12em] text-[#f2a93b] uppercase">{children}</span>;
}

/** The 210px picture area; medal pictures are drawn 170px square. */
export function CeleHero({ medal, children }: { medal?: boolean; children: ReactNode }) {
  return <div className={`flex h-[210px] items-center justify-center ${medal ? "[&_svg]:h-[170px] [&_svg]:w-[170px]" : ""}`}>{children}</div>;
}

export function CeleTitle({ children }: { children: ReactNode }) {
  return <h1 className={`m-0 ${FONT_HEAD} text-[44px] leading-[1.05] text-balance text-[#fffaf0]`}>{children}</h1>;
}

export function CeleSub({ children }: { children: ReactNode }) {
  return <p className="m-0 max-w-[44ch] text-[16px] text-[#cfe7e3]">{children}</p>;
}

/** The framed box: a small label over one bold line ("Unlocked", "You earned", "Bonus"). */
export function CeleUnlock({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-[16px] border-2 border-white/18 bg-white/8 px-4 py-2">
      <span className="text-[13px] font-black tracking-[.1em] text-[#9bdccf] uppercase">{label}</span>
      <b className="text-[16px]">{children}</b>
    </div>
  );
}

export function CeleBar({ pct }: { pct: number }) {
  return (
    <div className="h-3 w-[70%] overflow-hidden rounded-full bg-white/15">
      <i className="block h-full rounded-full bg-[#2fb5a5]" style={{ width: `${pct}%` }} />
    </div>
  );
}

export function CeleNote({ children }: { children: ReactNode }) {
  return <p className="m-0 text-[13px] text-[#9bb8b4]">{children}</p>;
}

/** Seven lit days, Monday to Sunday. */
export function CeleWeek() {
  return (
    <div className="flex gap-2">
      {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
        <span key={i} className="flex flex-col items-center gap-[3px] text-[13px] font-black text-[#cfe7e3]">
          <i className="h-[30px] w-[30px] rounded-full border-[3px] border-ns-dark bg-[#f2a93b]" />{d}
        </span>
      ))}
    </div>
  );
}

export function CeleStats({ items }: { items: [string, string][] }) {
  return (
    <div className="flex gap-3">
      {items.map(([big, small]) => (
        <div key={small} className="flex flex-col rounded-[16px] bg-white/8 px-4 py-2">
          <b className={`${FONT_HEAD} text-[26px]`}>{big}</b>
          <span className="text-[13px] text-[#cfe7e3]">{small}</span>
        </div>
      ))}
    </div>
  );
}

export function CeleRow({ children }: { children: ReactNode }) {
  return <div className="flex justify-center gap-2.5">{children}</div>;
}

/** The prototype's chunky .kb button; ghost = the outlined second button (.kb.g inside the card). */
export function CeleButton({ ghost, onClick, children }: { ghost?: boolean; onClick: () => void; children: ReactNode }) {
  const look = ghost
    ? "border-2 border-b-[5px] border-white/35 bg-transparent text-[#fffaf0]"
    : GOLD_BTN.md;
  return (
    <button
      type="button"
      onClick={onClick}
      className={`cursor-pointer rounded-[16px] px-5 py-[11px] text-[14px] font-black tracking-[.04em] uppercase ${look} focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-[#0f3d40] active:translate-y-[3px] active:border-b-2`}
    >
      {children}
    </button>
  );
}

/** The prototype's bigBird(outfit, size): the standing hornbill for a stage, bobbing, with an outfit on. */
export function CeleBird({ stage, outfit, size }: { stage: Stage; outfit?: string; size: number }) {
  const party = useCelebrations();
  const wear = outfit ? OUTFIT_ART[outfit] : undefined;
  const html = hbcShadow(stage) + '<g class="li-cele-bob">' + hbcBody(stage, "happy") + (wear ? hbcFit(stage, wear) : "") + "</g>";
  return (
    <svg viewBox="0 0 200 210" width={size} height={r1(size * 1.05)} aria-hidden="true"
      className={party ? "[&_.li-cele-bob]:animate-[li-cele-bob_2.6s_ease-in-out_infinite] motion-reduce:[&_.li-cele-bob]:animate-none" : undefined}
      dangerouslySetInnerHTML={{ __html: html }} />
  );
}

/** The prototype's flameSvg(true, size): the lit streak flame, flickering. */
export function CeleFlame({ size }: { size: number }) {
  return (
    <svg viewBox="-30 -36 60 72" width={size} height={r1(size * 1.2)} aria-hidden="true">
      <g className="origin-[50%_100%] animate-[li-cele-flicker_1.6s_ease-in-out_infinite] [transform-box:fill-box] motion-reduce:animate-none">
        <path d="M0 -32 C 16 -14 22 -2 20 10 C 18 26 8 34 0 34 C -13 34 -22 24 -20 10 C -18 0 -10 -4 -8 -16 C -3 -8 1 -6 3 -4 C 6 -14 3 -24 0 -32Z" fill="#f2a93b" stroke="#0a2a2c" strokeWidth="3.5" strokeLinejoin="round" />
        <path d="M0 2 C 7 10 9 16 8 22 C 6 30 -6 30 -8 22 C -9 16 -4 12 0 2Z" fill="#ffd98a" />
      </g>
    </svg>
  );
}

/** An earned medal (prototype medal(icon, tier, true)). */
export function CeleMedal({ icon, tier }: { icon: MedalIcon; tier: Tier }) {
  return <span className="contents" dangerouslySetInnerHTML={{ __html: medalMarkup(icon, tier, true) }} />;
}
