"use client";

import { createContext, useContext, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { isCompact, useDevice } from "../lib/viewport";

/* ------------------------------------------------------------------------------------------------
 * Phase 19. The lesson, the practice paper and the checkpoint open on top of the island, inside the map's
 * 1280 x 800 stage. On a phone or tablet that stage is not the size of the screen, so these screens lift
 * themselves out of it: the children are drawn in a layer that covers the app's main area (the closest
 * `[data-li-app]` element, else the closest <main>, else the whole window). React context, state and events
 * stay the same (a portal). It sits under the app's own overlays (z-index 25; the preview's overlays are z-30), as the
 * map does on desktop. On desktop nothing changes: the children are drawn in place.
 * ---------------------------------------------------------------------------------------------- */

/** True while the screen that owns these layers is hidden (the map, when another page is showing). The layer keeps
 *  its state but is not shown (audit U-01: a lesson or checkpoint left open stayed on top of other pages on phone). */
export const LayerHiddenContext = createContext(false);

export function CompactLayer({ children, label }: { children: ReactNode; label?: string }) {
  const compact = isCompact(useDevice());
  const anchor = useRef<HTMLSpanElement>(null);
  const [host, setHost] = useState<HTMLElement | null>(null);
  const hidden = useContext(LayerHiddenContext);
  useLayoutEffect(() => { if (host) host.style.display = hidden ? "none" : ""; }, [host, hidden]);
  useLayoutEffect(() => {
    if (!compact) return;
    const at = anchor.current; if (!at) return;
    const app = at.closest<HTMLElement>("[data-li-app]") ?? at.closest<HTMLElement>("main");
    const el = document.createElement("div");
    el.setAttribute("data-li-learn", label ?? "learn");
    Object.assign(el.style, app
      ? { position: "absolute", inset: "0", zIndex: "25", overflow: "hidden", background: "#fffaf0" }
      : { position: "fixed", inset: "0", zIndex: "60", overflow: "hidden" });
    (app ?? document.body).appendChild(el);
    setHost(el);
    return () => { el.remove(); setHost(null); };
  }, [compact, label]);
  if (!compact) return <>{children}</>;
  return <><span ref={anchor} hidden />{host && createPortal(children, host)}</>;
}
