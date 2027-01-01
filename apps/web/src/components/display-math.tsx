"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

import { focusRing } from "@/beta-kit/components/ui";
import { cn } from "@/lib/utils";

/**
 * Smallest scale used to fit a display equation into its column. At phone width a
 * scrolling equation looked complete when it was cut off mid-line ("4 × 3 = 1" for
 * "4 × 3 = 12 cm²"), so a line that is only somewhat too wide is shrunk to fit.
 * Wider lines keep the keyboard scroll stop.
 */
export const MIN_DISPLAY_MATH_SCALE = 0.7;

/**
 * A soft fade on the right edge of maths that scrolls sideways, so a phone user can see the line goes on. It
 * is a mask, not a colour, so it works on light and dark cards, and it lifts once the line is scrolled to its end.
 */
export const SCROLL_HINT =
  "[mask-image:linear-gradient(to_right,#000_calc(100%-1.5rem),transparent)]";

/** Whether a sideways-scrolling line still has more to its right (for SCROLL_HINT). */
function useMoreToRight(ref: RefObject<HTMLElement | null>, overflows: boolean) {
  const [more, setMore] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element || !overflows) {
      setMore(false);
      return;
    }
    const update = () =>
      setMore(
        element.scrollLeft + element.clientWidth < element.scrollWidth - 1,
      );
    update();
    element.addEventListener("scroll", update, { passive: true });
    return () => element.removeEventListener("scroll", update);
  }, [ref, overflows]);
  return more;
}

/** Display equation; a line wider than its column is shrunk, or scrolls when far too wide. */
export function DisplayMath({ markup }: { markup: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [overflows, setOverflows] = useState(false);
  const more = useMoreToRight(ref, overflows);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => {
      element.style.fontSize = "";
      const natural = element.scrollWidth;
      const available = element.clientWidth;
      if (natural <= available + 1) {
        setOverflows(false);
        return;
      }
      // KaTeX sizes almost everything in em, so the line width roughly follows the
      // font size; a few fixed-width parts need a second or third pass.
      let scale = 1;
      let width = natural;
      for (let pass = 0; pass < 3 && width > available + 1; pass++) {
        scale = Math.floor(scale * (available / width) * 100) / 100;
        if (scale < MIN_DISPLAY_MATH_SCALE) break;
        element.style.fontSize = `${scale}em`;
        width = element.scrollWidth;
      }
      if (scale < MIN_DISPLAY_MATH_SCALE) element.style.fontSize = "";
      setOverflows(element.scrollWidth > element.clientWidth + 1);
    };
    measure();
    // KaTeX's web fonts can arrive after the first measurement and widen the line
    // without resizing its box, which the observer below would not notice.
    let active = true;
    void document.fonts?.ready.then(() => {
      if (active) measure();
    });
    if (typeof ResizeObserver === "undefined") {
      return () => {
        active = false;
      };
    }
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [markup]);

  return (
    <span
      ref={ref}
      {...(overflows
        ? {
            role: "group",
            tabIndex: 0,
            "aria-label": "Equation, scrolls sideways",
          }
        : {})}
      className={cn(
        "my-3 block max-w-full overflow-x-auto py-1",
        more && SCROLL_HINT,
        focusRing,
      )}
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  );
}

/**
 * Width of the line an inline element sits on: the content box of its nearest non-inline ancestor.
 * Exported for tests.
 */
export function lineWidth(element: HTMLElement) {
  let parent = element.parentElement;
  while (parent && getComputedStyle(parent).display === "inline")
    parent = parent.parentElement;
  if (!parent) return Number.POSITIVE_INFINITY;
  const style = getComputedStyle(parent);
  return (
    parent.clientWidth -
    (Number.parseFloat(style.paddingLeft) || 0) -
    (Number.parseFloat(style.paddingRight) || 0)
  );
}

type InlineFit = "fit" | "wrap" | "scroll";

/**
 * How an inline expression sits on its line. KaTeX draws an expression as a row of unbreakable pieces
 * (".katex-base"), with a break allowed after a top-level "=", "+" or "×".
 * - fit: the whole expression fits on the line: one box, as before.
 * - wrap: too wide for the line, but every piece fits: it flows like text and wraps between pieces.
 * - scroll: one piece alone is wider than the line (a long fraction): a box capped at the line that
 *   scrolls sideways, like a display equation.
 * Exported for tests.
 */
export function inlineFit(pieces: number[], line: number): InlineFit {
  const total = pieces.reduce((sum, width) => sum + width, 0);
  if (total <= line + 1) return "fit";
  return Math.max(0, ...pieces) <= line + 1 ? "wrap" : "scroll";
}

const INLINE_CLASS: Record<InlineFit, string> = {
  fit: "inline-block",
  wrap: "inline whitespace-normal",
  scroll: "inline-block overflow-x-auto overflow-y-hidden py-0.5 align-middle whitespace-normal",
};

/**
 * Inline expression. It used to be one unbreakable box, so a long formula in a phone column widened the
 * whole page. Now it fits, wraps or scrolls inside its line (inlineFit). The box is capped at the line's
 * width from the first paint; the measuring only runs in the browser. `room` keeps space for the
 * punctuation MathContent holds on the same line with it. White-space is reset, as that group is no-wrap.
 */
export function InlineMath({
  markup,
  room = false,
}: {
  markup: string;
  room?: boolean;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [fit, setFit] = useState<InlineFit>("fit");
  const more = useMoreToRight(ref, fit === "scroll");

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => {
      const pieces = [...element.querySelectorAll(".katex-html > .katex-base")].map(
        (piece) => piece.getBoundingClientRect().width,
      );
      const punctuation = room
        ? Number.parseFloat(getComputedStyle(element).fontSize) || 0
        : 0;
      setFit(inlineFit(pieces, lineWidth(element) - punctuation));
    };
    measure();
    let active = true;
    void document.fonts?.ready.then(() => {
      if (active) measure();
    });
    if (typeof ResizeObserver === "undefined") {
      return () => {
        active = false;
      };
    }
    // The line, not the expression, changes width when the phone turns or a panel opens.
    const observer = new ResizeObserver(measure);
    let line = element.parentElement;
    while (line && getComputedStyle(line).display === "inline")
      line = line.parentElement;
    if (line) observer.observe(line);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [markup, room]);

  return (
    <span
      ref={ref}
      {...(fit === "scroll"
        ? {
            role: "group",
            tabIndex: 0,
            "aria-label": "Expression, scrolls sideways",
          }
        : {})}
      className={cn(
        INLINE_CLASS[fit],
        room ? "max-w-[calc(100%-1em)]" : "max-w-full",
        more && SCROLL_HINT,
        fit === "scroll" && focusRing,
      )}
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  );
}
