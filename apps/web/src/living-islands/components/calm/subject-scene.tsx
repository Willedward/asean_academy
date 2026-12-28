"use client";

import type { ReactNode } from "react";

/* ------------------------------------------------------------------------------------------------
 * Subject scene (new design, item 1, 28 Dec 2026): a small drawn band at the top of a Maths, English or GAT page, in
 * that subject's own colour, so each subject feels like its own place. Colours come from the plan's subject dots
 * (screens/pages/plan/plan-rules.ts SUBJECT_COLOURS): maths sea teal, English harbour coral, GAT amber.
 *  - Maths: three islands joined by a dotted sea route, a small sail.
 *  - English: a harbour with a pier, a lighthouse and a boat with a book for a sail.
 *  - GAT: small islets shaped like a circle, a triangle and a square, with a 3 x 3 kite.
 * It is a picture only (aria-hidden): the page keeps its own h1. Thin lines, no shadows, no buttons, so the page's one
 * main button stays the only one. Light and dark: every colour is a CSS variable with a dark value. The only motion
 * is a slow sea drift, switched off by prefers-reduced-motion.
 * ---------------------------------------------------------------------------------------------- */

export type SceneSubject = "maths" | "english" | "gat";

const CSS = `
.ns-scene{--sky:#eef8f6;--sea:#cfeae5;--sea2:#b4dfd7;--land:#f6e3b4;--green:#a9d6a0;--ink:#0f3d40;--acc:#2fb5a5;--paper:#fffaf0}
.ns-scene[data-s=english]{--sky:#fdf1ea;--sea:#f7dccf;--sea2:#f0c7b5;--acc:#e07a5f}
.ns-scene[data-s=gat]{--sky:#fdf4e4;--sea:#f6e2bb;--sea2:#efd29a;--acc:#c87a1e}
:root[data-theme=dark] .ns-scene{--sky:#16302f;--sea:#1d3f3d;--sea2:#24504c;--land:#5c5236;--green:#3f6a4b;--ink:#cfe3e1;--paper:#21393a}
:root[data-theme=dark] .ns-scene[data-s=english]{--sky:#32231f;--sea:#43302a;--sea2:#553a31}
:root[data-theme=dark] .ns-scene[data-s=gat]{--sky:#30281a;--sea:#41361f;--sea2:#534424}
.ns-scene .wave{animation:ns-scene-drift 9s ease-in-out infinite alternate}
@keyframes ns-scene-drift{to{transform:translateX(-14px)}}
@media (prefers-reduced-motion:reduce){.ns-scene .wave{animation:none}}
`;

function Waves() {
  return (
    <g className="wave" fill="none" stroke="var(--ink)" strokeWidth="1.4" strokeLinecap="round" opacity=".35">
      <path d="M40 92 q8 -5 16 0 t16 0" /><path d="M250 104 q8 -5 16 0 t16 0" /><path d="M470 88 q8 -5 16 0 t16 0" />
    </g>
  );
}

function Island({ x, y, w, tree }: { x: number; y: number; w: number; tree?: boolean }) {
  return (
    <g>
      <ellipse cx={x} cy={y + 4} rx={w * 0.62} ry={w * 0.16} fill="var(--sea2)" />
      <ellipse cx={x} cy={y} rx={w * 0.5} ry={w * 0.17} fill="var(--land)" stroke="var(--ink)" strokeWidth="1.4" />
      <ellipse cx={x} cy={y - 3} rx={w * 0.32} ry={w * 0.09} fill="var(--green)" />
      {tree && <g stroke="var(--ink)" strokeWidth="1.4"><path d={`M${x} ${y - 4} v-16`} /><circle cx={x} cy={y - 24} r="7" fill="var(--green)" /></g>}
    </g>
  );
}

function Maths() {
  return (
    <>
      <path d="M150 84 C210 55 250 108 300 80 S410 55 455 78" fill="none" stroke="var(--acc)" strokeWidth="2" strokeDasharray="2 7" strokeLinecap="round" />
      <Island x={150} y={86} w={70} tree />
      <Island x={300} y={82} w={84} />
      <Island x={455} y={80} w={64} tree />
      {/* flag with a plus on the middle island */}
      <g stroke="var(--ink)" strokeWidth="1.4" strokeLinejoin="round"><path d="M300 76 v-30" /><path d="M300 46 h20 l-5 7 l5 7 h-20" fill="var(--acc)" /></g>
      <path d="M306 53 h6 M309 50 v6" stroke="var(--paper)" strokeWidth="1.6" strokeLinecap="round" />
      {/* a small sail */}
      <g stroke="var(--ink)" strokeWidth="1.4" strokeLinejoin="round"><path d="M368 100 h30 l-5 7 h-20z" fill="var(--paper)" /><path d="M383 100 v-26 l13 22 z" fill="var(--paper)" /></g>
    </>
  );
}

function English() {
  return (
    <>
      {/* pier */}
      <g stroke="var(--ink)" strokeWidth="1.4"><path d="M100 80 h120" /><path d="M115 80 v18 M150 80 v18 M185 80 v18 M215 80 v18" /></g>
      <rect x="100" y="74" width="120" height="6" rx="2" fill="var(--land)" stroke="var(--ink)" strokeWidth="1.4" />
      {/* lighthouse */}
      <Island x={460} y={88} w={80} />
      <g stroke="var(--ink)" strokeWidth="1.4" strokeLinejoin="round">
        <path d="M450 84 l4 -46 h12 l4 46z" fill="var(--paper)" />
        <path d="M452 66 h16 M454 52 h12" stroke="var(--acc)" strokeWidth="4" />
        <rect x="452" y="28" width="16" height="10" rx="2" fill="var(--acc)" />
        <path d="M449 28 h22 l-11 -8z" fill="var(--ink)" />
      </g>
      {/* boat with an open book for a sail */}
      <g stroke="var(--ink)" strokeWidth="1.4" strokeLinejoin="round">
        <path d="M290 96 h56 l-8 10 h-40z" fill="var(--paper)" />
        <path d="M318 96 v-40" />
        <path d="M318 58 q-14 -5 -26 0 v24 q12 -5 26 0z" fill="var(--paper)" />
        <path d="M318 58 q14 -5 26 0 v24 q-12 -5 -26 0z" fill="var(--paper)" />
        <path d="M297 66 h14 M297 72 h14 M325 66 h14 M325 72 h14" stroke="var(--acc)" strokeWidth="1.4" strokeLinecap="round" />
      </g>
    </>
  );
}

function Gat() {
  return (
    <>
      <Island x={150} y={88} w={70} />
      <circle cx="150" cy="70" r="12" fill="var(--paper)" stroke="var(--ink)" strokeWidth="1.4" />
      <path d="M150 58 a12 12 0 0 1 0 24z" fill="var(--acc)" />
      <Island x={250} y={92} w={70} />
      <path d="M250 60 l14 24 h-28z" fill="var(--paper)" stroke="var(--ink)" strokeWidth="1.4" strokeLinejoin="round" />
      <Island x={450} y={86} w={70} />
      <rect x="438" y="60" width="24" height="24" rx="3" fill="var(--paper)" stroke="var(--ink)" strokeWidth="1.4" />
      <rect x="450" y="60" width="12" height="12" fill="var(--acc)" />
      {/* a 3 x 3 kite on a string */}
      <path d="M352 50 C345 70 335 82 320 98" fill="none" stroke="var(--ink)" strokeWidth="1.2" strokeDasharray="3 4" />
      <g transform="translate(-40 0) rotate(12 400 36)" stroke="var(--ink)" strokeWidth="1.4">
        <rect x="384" y="20" width="33" height="33" rx="3" fill="var(--paper)" />
        <path d="M395 20 v33 M406 20 v33 M384 31 h33 M384 42 h33" strokeWidth="1" />
        <rect x="406" y="42" width="11" height="11" fill="var(--acc)" stroke="none" />
      </g>
    </>
  );
}

/** A drawn band in the subject's colour. `compact` for phones (shorter). */
export function SubjectScene({ subject, compact, className = "" }: { subject: SceneSubject; compact?: boolean; className?: string }) {
  return (
    <div aria-hidden="true" data-s={subject}
      className={`ns-scene relative w-full overflow-hidden rounded-[24px] border border-[#e4e1d8] ${compact ? "h-[84px]" : "h-[108px]"} ${className}`}
      style={{ background: "var(--sky)" }}>
      <style>{CSS}</style>
      <svg viewBox="0 12 600 108" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
        <rect x="0" y="80" width="600" height="40" fill="var(--sea)" />
        <path d="M0 80 q75 -8 150 0 t150 0 t150 0 t150 0 v6 h-600z" fill="var(--sea)" />
        <Waves />
        {subject === "maths" ? <Maths /> : subject === "english" ? <English /> : <Gat />}
      </svg>
    </div>
  );
}

/* ------------------------------------------------------------------------------------------------
 * Subject hero (bolder subjects round, 28 Dec 2026): the same drawings, now as a full-width scene at the top of the
 * page. Sky in the subject's colour fading into the page colour, a full-width sea along the bottom, and the drawing
 * standing on that sea. The page colours come from subject-colour.css (data-subj on the page root).
 *  - With children (the page's own title block): they sit on the sky; the drawing goes to the right on laptop
 *    (artClassName places it) and under the title on phone and tablet.
 *  - Without children: a plain band (Practise on laptop, where the title is placed on top of it).
 * Picture only (aria-hidden). Thin lines, no shadows, no buttons. The sea's small drift stops with reduced motion.
 * ---------------------------------------------------------------------------------------------- */

const HERO_VARS = `
.ns-hero{--sea:var(--s-sea);--sea2:var(--s-sea2);--acc:var(--s-acc);--land:#f6e3b4;--green:#a9d6a0;--ink:#0f3d40;--paper:#fffaf0}
:root[data-theme=dark] .ns-hero{--land:#5c5236;--green:#3f6a4b;--ink:#cfe3e1;--paper:#21393a}
`;

/** The drawing alone, cropped to its islands, standing on sea level (its bottom 28 of 96 units are under the sea). */
function HeroArt({ subject, className = "" }: { subject: SceneSubject; className?: string }) {
  return (
    <svg viewBox="90 12 430 96" aria-hidden="true" className={`block h-[96px] w-auto ${className}`}>
      <Waves />
      {subject === "maths" ? <Maths /> : subject === "english" ? <English /> : <Gat />}
    </svg>
  );
}

export function SubjectHero({ subject, compact, children, className = "", innerClassName = "", artClassName = "", seaHeight }: {
  subject: SceneSubject; compact?: boolean; children?: ReactNode; className?: string; innerClassName?: string; artClassName?: string; seaHeight?: number;
}) {
  const sea = seaHeight ?? (compact ? 25 : 28);
  const art = compact ? 84 : 96;
  return (
    <div data-hero={subject} className={`ns-hero relative isolate ${className}`}>
      <style>{HERO_VARS}</style>
      <div aria-hidden="true" className="ns-hero-sky pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="ns-hero-sea absolute inset-x-0 bottom-0" style={{ height: sea }} />
        {!compact && <HeroArt subject={subject} className={`absolute bottom-0 ${artClassName}`} />}
      </div>
      {children ? <div className={innerClassName}>{children}</div> : null}
      {compact && (
        <div aria-hidden="true" className="pointer-events-none flex justify-center" style={{ height: art }}>
          <HeroArt subject={subject} className="h-full!" />
        </div>
      )}
    </div>
  );
}
