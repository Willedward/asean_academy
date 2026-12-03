"use client";

/* ------------------------------------------------------------------------------------------------
 * One modal sheet for every pop-up card (audit A-08, A-09, 5 Nov 2026).
 *   <Sheet>      a backdrop plus a role="dialog" box that:
 *                  - sets aria-modal,
 *                  - moves focus in (the `initialFocus` control, else the first control, else the box),
 *                  - keeps Tab and Shift+Tab inside,
 *                  - closes on Escape (only the sheet on top) and on a tap on the backdrop,
 *                  - makes everything behind it `inert` while it is open (up to the app box),
 *                  - gives focus back to whatever had it before (the button that opened it) when it closes.
 *   useModal()   the same behaviour for a dialog box that is drawn some other way.
 * Mount it to open it, unmount it to close it.
 * ---------------------------------------------------------------------------------------------- */
import { useEffect, useRef, type HTMLAttributes, type KeyboardEvent, type ReactNode, type RefObject } from "react";

const FOCUSABLE = "a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex]:not([tabindex='-1']),[contenteditable='true']";

const visible = (el: HTMLElement) => !el.closest("[inert]") && el.getClientRects().length > 0;
function focusablesIn(box: HTMLElement): HTMLElement[] {
  return [...box.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(visible);
}

/** Sets `inert` on everything beside `el` and its ancestors, up to the app box (or the page). Returns the undo. */
function inertOutside(el: HTMLElement): () => void {
  const stop = el.closest("[data-li-app]")?.parentElement ?? document.body;
  const set: HTMLElement[] = [];
  let node: HTMLElement = el;
  while (node !== stop && node.parentElement) {
    for (const sib of node.parentElement.children) {
      if (sib === node || !(sib instanceof HTMLElement) || sib.inert || sib.tagName === "SCRIPT" || sib.tagName === "STYLE") continue;
      sib.inert = true;
      set.push(sib);
    }
    node = node.parentElement;
  }
  return () => { for (const s of set) s.inert = false; };
}

/** Open sheets, the newest last: only the top one answers Escape. */
const open: HTMLElement[] = [];

/**
 * Modal behaviour for a dialog box: focus in, Escape, inert background, focus back on close.
 * `ref` is the role="dialog" element; `inertFrom` is the element whose surroundings go inert (default: the dialog).
 * Tab is kept inside by `trapTab` (pass it to the dialog's onKeyDown).
 */
export function useModal(ref: RefObject<HTMLElement | null>, onClose: () => void, opts: { initialFocus?: RefObject<HTMLElement | null>; inertFrom?: RefObject<HTMLElement | null> } = {}) {
  const close = useRef(onClose);
  close.current = onClose;
  const prev = useRef<HTMLElement | null>(null);
  const { initialFocus, inertFrom } = opts;

  useEffect(() => {
    const box = ref.current;
    if (!box) return;
    /* set once, so a second effect run (React strict mode) does not record the sheet itself */
    if (!prev.current && document.activeElement instanceof HTMLElement && !box.contains(document.activeElement)) prev.current = document.activeElement;
    open.push(box);
    const undo = inertOutside(inertFrom?.current ?? box);
    const target = initialFocus?.current ?? focusablesIn(box)[0] ?? box;
    target.focus({ preventScroll: true });
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape" || e.isComposing || open[open.length - 1] !== box) return;
      e.preventDefault();
      e.stopPropagation();
      close.current();
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      const i = open.lastIndexOf(box);
      if (i > -1) open.splice(i, 1);
      undo();
      const back = prev.current;
      if (back && back.isConnected && !back.closest("[inert]") && (!document.activeElement || document.activeElement === document.body || box.contains(document.activeElement) || !document.activeElement.isConnected)) {
        back.focus({ preventScroll: true });
      }
    };
  }, [ref, initialFocus, inertFrom]);

  const trapTab = (e: KeyboardEvent<HTMLElement>) => {
    const box = ref.current;
    if (e.key !== "Tab" || !box) return;
    const f = focusablesIn(box), a = document.activeElement as HTMLElement | null;
    e.stopPropagation();
    if (!f.length) { e.preventDefault(); box.focus({ preventScroll: true }); return; }
    const first = f[0]!, last = f[f.length - 1]!, inside = !!a && f.includes(a);
    if (e.shiftKey && (!inside || a === first)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (!inside || a === last)) { e.preventDefault(); first.focus(); }
  };
  return { trapTab };
}

type DataAttrs = { [k: `data-${string}`]: string | boolean | undefined };

/** A modal sheet: the backdrop (`backdropClassName`) and the dialog box (`className`). */
export function Sheet({ label, labelledBy, onClose, className, backdropClassName, initialFocus, dialogProps, children }: {
  /** The dialog's name (or use `labelledBy`). */
  label?: string;
  labelledBy?: string;
  onClose: () => void;
  className?: string;
  backdropClassName: string;
  /** The control to focus first. Default: the first control in the sheet. */
  initialFocus?: RefObject<HTMLElement | null>;
  dialogProps?: Omit<HTMLAttributes<HTMLDivElement>, "role" | "className" | "children"> & DataAttrs;
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null), back = useRef<HTMLDivElement>(null);
  const { trapTab } = useModal(box, onClose, { initialFocus, inertFrom: back });
  return (
    <div ref={back} className={backdropClassName} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={box} role="dialog" aria-modal="true" aria-label={label} aria-labelledby={labelledBy} tabIndex={-1} {...dialogProps}
        className={`outline-none ${className ?? ""}`} onKeyDown={(e) => { dialogProps?.onKeyDown?.(e); trapTab(e); }}>
        {children}
      </div>
    </div>
  );
}
