import type { Stage } from "../art/hornbill-art";
import type { RegionHud, UpNext } from "../types";
import { GOLD_BTN } from "./game-ui";
import { lockFor } from "../billing/plan-rules";
import { usePlanKind } from "../billing/plan-store";
import { LockIcon } from "./plan-lock";
import { HornbillPortrait } from "./hornbills";
import { ThinBar, WeekIslands, useWeek } from "./calm-app/calm-ui";

/** Calm islands (Dec 2026): the map's HUD cards are white with 20px corners and a thin ink outline (the map drawing
 *  keeps its comic outlines; the cards step back from it), and one soft shadow because they float over the map.
 *  Before: cream, a 3px dark outline and a 6px bottom edge (git tag lin-before-behance-redesign-2026-12-01). */
const card =
  "absolute z-[5] flex flex-col gap-1.5 rounded-[1.25rem] border-[1.5px] border-[#0f3d40]/70 bg-white px-[18px] py-3.5 shadow-[0_12px_32px_rgba(15,61,64,.12)]";
/** Titles: Fraunces for the region (a page title), Figtree for the next step (a card title). */
const DISPLAY_T: React.CSSProperties = { fontFamily: "var(--font-display, Fraunces, Georgia, serif)", fontWeight: 560, letterSpacing: "-0.02em" };
const UI_FONT = "[font-family:var(--font-figtree,Figtree),system-ui,sans-serif]";

/** Fade states used during a subject switch: hidden while clouds cover the map, then one soft fade-in. */
export type CardFade = "shown" | "hidden" | "fading-in";

function fadeStyle(fade: CardFade): React.CSSProperties {
  if (fade === "hidden") return { opacity: 0, transform: "translateY(6px)", transition: "opacity .25s ease" };
  if (fade === "fading-in") return { opacity: 1, transform: "none", transition: "opacity .7s ease .05s, transform .7s cubic-bezier(.2,.8,.2,1) .05s" };
  return { opacity: 1, transform: "none" };
}

/** The card's meta line, under its heading (critique 8 Nov 2026: no kicker above a heading). */
const meta = "text-[13px] font-bold text-[#4e6667]";

/** F-060 (2 Dec 2026): the card buttons keep the gold game look (outline and lip) but read in sentence case, Figtree
 *  800 ("Continue ›", not "CONTINUE"), like the phone map. Only buttons drawn on the map itself stay uppercase. */
export function KbButton({ children, ghost, small, disabled, onClick }: { children: React.ReactNode; ghost?: boolean; small?: boolean; disabled?: boolean; onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`self-start disabled:cursor-not-allowed disabled:opacity-50 rounded-[16px] ${small ? "px-3.5 py-[7px] text-[13px]" : "px-[18px] py-[9px] text-sm"} font-extrabold text-ns-ink focus-visible:outline-[3px] focus-visible:outline-offset-[3px] focus-visible:outline-ns-ink transition-transform duration-100 active:not-disabled:translate-y-[2px] active:not-disabled:border-b-2 motion-reduce:transition-none motion-reduce:active:not-disabled:translate-y-0 ${
        ghost ? "border-[1.5px] border-b-[3px] border-[#d6d2c6] bg-white" : GOLD_BTN.md
      }`}
    >
      {children}
    </button>
  );
}

/** A quiet text link (critique 8 Nov 2026): the gold Continue is the only button that shouts on the map. */
/** A HUD action: on the free plan, a part it does not include (English, mocks, GAT) carries a padlock, and the tap
 *  opens the "full course" sheet (the shell's planGate). */
export function PlanQuickLink({ label, target, onAction }: { label: string; target: string; onAction?: (target: string) => void }) {
  const locked = lockFor(usePlanKind(), target) !== null;
  return (
    <QuickLink onClick={() => onAction?.(target)}>
      {label}
      {locked && <>{" "}<LockIcon size={12} className="ml-1 text-[#5c3d07]" /><span className="sr-only">(full course)</span></>}
    </QuickLink>
  );
}

export function QuickLink({ children, onClick }: { children: React.ReactNode; onClick?: () => void }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex cursor-pointer items-center rounded-md text-[13px] font-extrabold text-[#1b7f88] underline decoration-2 underline-offset-[3px] hover:text-ns-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ns-ink">
      {children}
    </button>
  );
}

/** "After this: Review (5) · Today's 5", quiet links under Continue (they replace the old Today strip and chips). */
export function AfterThis({ items, onAction }: { items?: UpNext["after"]; onAction?: (target: string) => void }) {
  if (!items?.length) return null;
  return (
    <p className="m-0 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] font-bold text-ns-muted">
      <span>After this:</span>
      {items.map((a, i) => (
        <span key={a.target} className="inline-flex items-center gap-2">
          {i > 0 && <span aria-hidden>·</span>}
          <PlanQuickLink label={a.label} target={a.target} onAction={onAction} />
        </span>
      ))}
    </p>
  );
}

/** Top left: where you are in this region. */
export function JourneyCard({ hud, fade, onAction }: { hud: RegionHud; fade: CardFade; onAction?: (target: string) => void }) {
  /* Calm islands: this week's practice days as 7 small islands (today not done yet while on the map) */
  const week = useWeek(false);
  return (
    <section aria-label={hud.title} className={`${card} ${UI_FONT} left-6 top-[22px] w-[330px]`} style={fadeStyle(fade)}>
      <h2 className="m-0 text-[26px] leading-[1.1] text-ns-ink" style={DISPLAY_T}>{hud.title}</h2>
      <span className={meta}>{hud.eyebrow}</span>
      <ThinBar value={hud.progress} label={`${hud.title}: ${Math.round(hud.progress * 100)}% done`} className="mt-1" />
      <span className="text-[13px] font-semibold text-[#4e6667]">{hud.line}</span>
      <WeekIslands days={week} compact className="mt-1 border-t border-[#e4e1d8] pt-2" />
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {hud.actions.map((a) => (
          <PlanQuickLink key={a.label} label={a.label} target={a.target} onAction={onAction} />
        ))}
      </div>
    </section>
  );
}

function TodayRing({ done, total }: { done: number; total: number }) {
  const L = 2 * Math.PI * 15;
  return (
    <svg viewBox="0 0 40 40" width={34} height={34} aria-hidden>
      <circle cx="20" cy="20" r="15" fill="none" stroke="#e4e1d8" strokeWidth={5} />
      <circle cx="20" cy="20" r="15" fill="none" stroke="#17796f" strokeWidth={5} strokeLinecap="round" strokeDasharray={`${((L * done) / Math.max(1, total)).toFixed(1)} ${L.toFixed(1)}`} transform="rotate(-90 20 20)" />
    </svg>
  );
}

/** Top right: the next thing to do in this region. The one gold Continue sits here, beside the hornbill. */
export function UpNextCard({ next, fade, stage, onAction }: { next: UpNext; fade: CardFade; stage?: Stage; onAction?: (target: string) => void }) {
  return (
    <section aria-label="Up next" data-tour="up-next" className={`${card} ${UI_FONT} right-6 top-[22px] w-[348px]`} style={fadeStyle(fade)}>
      <h3 className="m-0 text-[20px] font-extrabold leading-[1.2] tracking-[-0.01em] text-ns-ink [text-wrap:balance]">{next.title}</h3>
      <span className={meta}>{next.eyebrow}</span>
      <span className="line-clamp-2 text-[13px] font-semibold text-[#4e6667]">{next.detail}</span>
      {next.today && (
        <div className="flex items-center gap-2.5 text-[13px] font-extrabold text-ns-ink">
          <TodayRing done={next.today.done} total={next.today.total} />
          {next.today.label}
        </div>
      )}
      <div className="mt-1 flex flex-wrap items-center gap-2.5">
        {stage !== undefined && <HornbillPortrait stage={stage} size={40} mood="happy" className="flex-none" />}
        <KbButton onClick={() => onAction?.(next.primary.target)}>{next.primary.label} ›</KbButton>
        {next.secondary && <KbButton ghost onClick={() => onAction?.(next.secondary!.target)}>{next.secondary.label}</KbButton>}
      </div>
      <AfterThis items={next.after} onAction={onAction} />
    </section>
  );
}
