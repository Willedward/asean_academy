/* ------------------------------------------------------------------------------------------------
 * The NextScholar logo, the one copy every screen uses (25 Dec 2026).
 *
 * Drawn from William's brand files, not redrawn: Projects/NextScholar/brand/exports/svg/
 *   symbol-2color.svg      the mark: long teal stroke M12 44 L44 12, short ochre stroke M32 52 L52 32, width 10, 64 grid
 *   symbol-reversed.svg    the same mark for dark backgrounds: paper #FBFAF7 and light ochre #E3A44B
 *   lockup-horizontal.svg  mark + wordmark: Figtree, "Next" 700 + "Scholar" 400, letter-spacing -1.3 at 42 px,
 *                          text starts 12 units after the 64-unit mark box
 *
 * Colours come from CSS variables (components/ns-logo.css), so dark mode swaps to the reversed colours by itself:
 *   tone "auto"      follows the page: two-colour in light mode, reversed in dark mode (the default)
 *   tone "light"     always two-colour (a logo on a surface that stays light, e.g. a phone mockup or print)
 *   tone "reversed"  always reversed (a logo on a dark band, e.g. the landing footer)
 *
 * Sizes are in em: the wordmark takes the font size of its parent (or of `className`), the mark is 64/42 of it,
 * as in the lockup. NsMark alone (the app rail and top bar) takes a pixel size.
 * ---------------------------------------------------------------------------------------------- */

export type LogoTone = "auto" | "light" | "reversed";

/** The two strokes. */
function Strokes({ weight = 10 }: { weight?: number }) {
  return (
    <>
      <path d="M12 44 L44 12" style={{ stroke: "var(--ns-logo-ink)" }} strokeWidth={weight} strokeLinecap="round" fill="none" />
      <path d="M32 52 L52 32" style={{ stroke: "var(--ns-logo-step)" }} strokeWidth={weight} strokeLinecap="round" fill="none" />
    </>
  );
}

/** The mark alone. `size` in px (or any CSS length). Under 24 px it uses the brand's small-size stroke (11). */
export function NsMark({ size = 40, tone = "auto", label = "NextScholar", className = "" }: { size?: number | string; tone?: LogoTone; label?: string | null; className?: string }) {
  const small = typeof size === "number" && size < 24;
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={`ns-logo flex-none ${className}`}
      data-tone={tone === "auto" ? undefined : tone}
      role={label ? "img" : undefined}
      aria-label={label ?? undefined}
      aria-hidden={label ? undefined : true}
    >
      <Strokes weight={small ? 11 : 10} />
    </svg>
  );
}

/** Mark + wordmark (the horizontal lockup). The font size comes from the parent or `className`. */
export function NsLogo({ tone = "auto", className = "" }: { tone?: LogoTone; className?: string }) {
  return (
    <span
      className={`ns-logo inline-flex shrink-0 items-center gap-[0.29em] font-[Figtree,sans-serif] leading-none tracking-[-0.031em] ${className}`}
      data-tone={tone === "auto" ? undefined : tone}
      role="img"
      aria-label="NextScholar"
    >
      <svg viewBox="0 0 64 64" width="1.52em" height="1.52em" aria-hidden="true" className="flex-none">
        <Strokes />
      </svg>
      <span className="ns-logo-word" aria-hidden="true"><b className="font-bold">Next</b><span className="font-normal">Scholar</span></span>
    </span>
  );
}
