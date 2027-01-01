"use client";

/* ------------------------------------------------------------------------------------------------
 * Keyboard handling for every full-screen layer, in one place (QA T1-05, T1-06, T4-23, 4 Nov 2026):
 *   - <LayerShell> wraps the open layer. When it opens, focus moves into it; Tab and Shift+Tab stay inside it (or
 *     inside a sheet open on top of it, such as Share with a parent). When it closes, focus goes back.
 *   - Text boxes inside a layer always show a focus ring (the word chest search had none).
 *   - The app shell makes what is behind the layer `inert` (the map, the pages), so Tab never reaches hidden buttons.
 *   - useEscapeBack(): Escape does the screen's own back step. A screen that already handles Escape keeps doing so;
 *     when nothing happened, the shell presses the top screen's own back or close button ("‹ GAT", "‹ World map",
 *     "×", "Leave the mock"), and if a layer has none, it closes the layer. In a running timed mock it asks first
 *     ("Leave the mock?"), so one key press doesn't throw the paper away.
 * ---------------------------------------------------------------------------------------------- */
import { useEffect, useLayoutEffect, useRef, type ReactNode, type RefObject } from "react";
import { GAME_PRESS, GOLD_BTN } from "../components/game-ui";

const FOCUSABLE = "a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex]:not([tabindex='-1']),[contenteditable='true']";

const shown = (el: Element) => {
  if (el.closest("[inert]")) return false;
  const r = (el as HTMLElement).getClientRects();
  if (!r.length) return false;
  const cs = getComputedStyle(el);
  return cs.visibility !== "hidden" && cs.display !== "none";
};

/** The part of the layer that keyboard focus should stay in: a sheet open on top of it (the last modal inside), or the layer. */
export function focusScope(root: HTMLElement): HTMLElement {
  const modals = [...root.querySelectorAll<HTMLElement>("[aria-modal='true'],[role='dialog'],[role='alertdialog']")].filter(shown);
  return modals[modals.length - 1] ?? root;
}
export function focusables(scope: HTMLElement): HTMLElement[] {
  return [...scope.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(shown);
}

/** Is this button really on top where it is drawn (not covered by another screen)? */
function onTop(el: HTMLElement): boolean {
  const r = el.getBoundingClientRect();
  if (!r.width || !r.height) return false;
  const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return !!hit && (hit === el || el.contains(hit));
}
const label = (b: HTMLElement) => `${b.getAttribute("aria-label") ?? ""} ${b.textContent ?? ""}`.replace(/\s+/g, " ").trim();
/** A screen's own way back: "‹ GAT", "‹ World map", "Back", "×" / "Close", "Leave". Not "‹ Level 1" on the map. */
const BACK = /^(‹|←|<)|^back\b|^go back\b/i;
const CLOSE = /^(×|✕|close|leave|exit|done)\b|^(×|✕)$/i;
export function backButton(scope: HTMLElement): HTMLElement | null {
  const all = [...scope.querySelectorAll<HTMLElement>("button:not([disabled]),a[href]")].filter((b) => shown(b) && onTop(b) && !/level \d/i.test(label(b)));
  return all.find((b) => BACK.test(label(b))) ?? all.find((b) => CLOSE.test(label(b))) ?? null;
}

/** A cheap fingerprint of what a screen shows, to tell whether a key press changed it. */
/* digits are left out, so a running clock does not count as a change */
const fingerprint = (el: HTMLElement) => { const t = (el.textContent ?? "").replace(/\d/g, ""); return `${el.querySelectorAll("*").length}|${t.length}|${t.slice(0, 400)}`; };

/**
 * Escape for the app box. `scope()` gives the element on top (the open layer, or the main area); `onNoBack` runs when
 * that screen has no back button of its own (the shell closes the layer). Keys pressed outside the app are ignored.
 */
export function useEscapeBack(app: RefObject<HTMLElement | null>, scope: () => HTMLElement | null, onNoBack: () => void, token: () => unknown, onTimedLeave?: (back: HTMLElement) => void) {
  const latest = useRef({ scope, onNoBack, token, onTimedLeave });
  latest.current = { scope, onNoBack, token, onTimedLeave };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || e.isComposing) return;
      const box = app.current, a = document.activeElement;
      if (!box || (a && a !== document.body && !box.contains(a))) return;
      const el = latest.current.scope();
      if (!el) return;
      const before = fingerprint(el), tok = latest.current.token();
      /* let the screen's own Escape handler run first (React has re-rendered by the next task) */
      window.setTimeout(() => {
        if (latest.current.token() !== tok || !el.isConnected || fingerprint(el) !== before) return;
        const top = focusScope(el), b = backButton(top);
        /* a timed mock that is running: ask first, so one key press doesn't throw the paper away */
        if (b && latest.current.onTimedLeave && top.querySelector("[aria-label='Time left']")) latest.current.onTimedLeave(b);
        else if (b) b.click();
        else latest.current.onNoBack();
      }, 0);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [app]);
}

/** The wrapper around an open layer: focus goes in when it opens (keyed by `openKey`), Tab stays inside. When it
 *  closes, focus goes back to what had it, once the screen behind is no longer inert; if that button is gone (the Demo
 *  menu's pop-up), to the first button in `fallback()` (glitch check 25 Dec: focus used to drop to the page body). */
export function LayerShell({ openKey, className, children, fallback }: { openKey: string; className?: string; children: ReactNode; fallback?: () => HTMLElement | null }) {
  const fall = useRef(fallback);
  fall.current = fallback;
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    const prev = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    /* after the layer's own autofocus (an input, a button) has had its turn */
    const t = window.setTimeout(() => { if (!el.contains(document.activeElement)) el.focus({ preventScroll: true }); }, 30);
    return () => {
      window.clearTimeout(t);
      /* after this commit, so the screen behind has lost its inert */
      window.setTimeout(() => {
        const a = document.activeElement;
        if (a && a !== document.body && a.isConnected) return; /* something else already took focus */
        if (prev && prev.isConnected && !prev.closest("[inert]") && prev !== document.body) prev.focus({ preventScroll: true });
        if (prev && prev !== document.body && document.activeElement === prev) return;
        const scope = fall.current?.();
        if (scope) focusables(scope)[0]?.focus({ preventScroll: true });
      }, 0);
    };
  }, [openKey]);
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "Tab" || !ref.current) return;
    const scope = focusScope(ref.current), f = focusables(scope), a = document.activeElement as HTMLElement | null;
    if (!f.length) { e.preventDefault(); ref.current.focus({ preventScroll: true }); return; }
    const first = f[0]!, last = f[f.length - 1]!, inside = !!a && scope.contains(a) && a !== scope && f.includes(a);
    if (e.shiftKey && (!inside || a === first)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (!inside || a === last)) { e.preventDefault(); first.focus(); }
  };
  return (
    <div ref={ref} tabIndex={-1} data-li-layer onKeyDown={onKeyDown} className={`outline-none [&_input:focus-visible]:outline-3 [&_input:focus-visible]:outline-offset-2 [&_input:focus-visible]:outline-[#f2a93b] ${className ?? ""}`}>
      {children}
    </div>
  );
}

/** "Leave the mock?" after Escape in a running timed mock. Escape here means "keep going". A mock that saves its
 *  answers passes its own `text` and `leave` label ("Save and leave"). */
export function LeaveAsk({ onLeave, onStay, text = "The timer is still running. If you leave now, this paper isn't marked.", leave = "Leave" }: { onLeave: () => void; onStay: () => void; text?: string; leave?: string }) {
  const stay = useRef<HTMLButtonElement>(null);
  useEffect(() => { stay.current?.focus({ preventScroll: true }); }, []);
  return (
    <div className="absolute inset-0 z-[120] flex items-center justify-center bg-[rgba(10,42,44,.45)] p-4" role="alertdialog" aria-modal="true" aria-labelledby="li-leave-h"
      onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onStay(); } }}>
      <div className="flex w-full max-w-[420px] flex-col gap-3 rounded-[20px] border-[3px] border-b-[6px] border-ns-dark bg-[#fffaf0] px-6 py-5 font-ns text-ns-ink">
        <h2 id="li-leave-h" className="m-0 li-title font-ns text-[24px] font-bold">Leave the mock?</h2>
        <p className="m-0 text-[15px] font-bold text-[#4e6667]">{text}</p>
        <div className="flex flex-wrap gap-2.5">
          <button ref={stay} type="button" onClick={onStay} className={`min-h-11 cursor-pointer rounded-[16px] ${GOLD_BTN.md} px-5 text-[14px] font-black uppercase tracking-[0.04em] text-ns-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ns-ink ${GAME_PRESS}`}>Keep going</button>
          <button type="button" onClick={onLeave} className="min-h-11 cursor-pointer rounded-[16px] border-2 border-[#e2d5b8] bg-white px-5 text-[14px] font-black uppercase tracking-[0.04em] text-ns-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ns-ink">{leave}</button>
        </div>
      </div>
    </div>
  );
}
