/* ------------------------------------------------------------------------------------------------
 * Small inline icons for the game screens (audit V-20). They replace the Unicode glyphs that were used as icons
 * (✓ ✗ ★ ☆ ↻ ⇄ ✎ ⚑ ♫), which drew in a different stroke weight on every font. Each one is 1em square by default,
 * so it takes the size and colour of the text around it, and is always aria-hidden: the words next to it (or the
 * control's own name) carry the meaning. × stays as text where it is the multiplication sign.
 * ---------------------------------------------------------------------------------------------- */

import type { ReactNode } from "react";

type IconProps = { size?: number | string; className?: string };

function Svg({ size = "1em", className, children, fill }: IconProps & { children: ReactNode; fill?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false"
      className={`inline-block flex-none align-[-0.125em] ${className ?? ""}`}
      fill={fill ? "currentColor" : "none"} stroke={fill ? "none" : "currentColor"} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  );
}

/** ✓ */
export const CheckIcon = (p: IconProps) => <Svg {...p}><path d="M5 12.5 L10 17.5 L19 7" /></Svg>;
/** ✗ */
export const CrossIcon = (p: IconProps) => <Svg {...p}><path d="M6.5 6.5 L17.5 17.5 M17.5 6.5 L6.5 17.5" /></Svg>;
/** ★ */
export const StarIcon = (p: IconProps) => <Svg {...p} fill><path d="M12 2.8 L14.7 8.6 L21 9.3 L16.3 13.6 L17.6 19.9 L12 16.7 L6.4 19.9 L7.7 13.6 L3 9.3 L9.3 8.6Z" /></Svg>;
/** ☆ */
export const StarOutlineIcon = (p: IconProps) => <Svg {...p}><path strokeWidth={2.2} d="M12 3.6 L14.4 8.9 L20.1 9.6 L15.8 13.4 L17 19.1 L12 16.2 L7 19.1 L8.2 13.4 L3.9 9.6 L9.6 8.9Z" /></Svg>;
/** ↻ (Try again) */
export const RetryIcon = (p: IconProps) => <Svg {...p}><path d="M19 12 A7 7 0 1 1 16.5 6.6" /><path d="M17.5 2.8 V7.2 H13.1" /></Svg>;
/** ⇄ (Mixed review) */
export const SwapIcon = (p: IconProps) => <Svg {...p}><path d="M4 8 H18 M14.5 4.5 L18 8 L14.5 11.5" /><path d="M20 16 H6 M9.5 12.5 L6 16 L9.5 19.5" /></Svg>;
/** ✎ (writing) */
export const PencilIcon = (p: IconProps) => <Svg {...p}><path strokeWidth={2.4} d="M15.5 4.5 L19.5 8.5 L9 19 L4.5 19.5 L5 15Z" /><path strokeWidth={2.4} d="M13.5 6.5 L17.5 10.5" /></Svg>;
/** ⚑ (checkpoint) */
export const FlagIcon = (p: IconProps) => <Svg {...p}><path d="M6 21 V3.5" /><path strokeWidth={2.4} d="M6.5 4 H18 L15.5 8.5 L18 13 H6.5" fill="currentColor" /></Svg>;
/** ♫ (music) */
export const MusicIcon = (p: IconProps) => <Svg {...p}><path strokeWidth={2.4} d="M9 18 V5.5 L19 3.5 V16" /><circle cx="6.5" cy="18" r="2.5" fill="currentColor" stroke="none" /><circle cx="16.5" cy="16" r="2.5" fill="currentColor" stroke="none" /></Svg>;
/** ❄ (streak freeze) */
export const SnowflakeIcon = (p: IconProps) => <Svg {...p}><path strokeWidth={2.4} d="M12 2.5 V21.5 M3.8 7.25 L20.2 16.75 M3.8 16.75 L20.2 7.25" /><path strokeWidth={2.2} d="M9.5 4 L12 6.2 L14.5 4 M9.5 20 L12 17.8 L14.5 20 M4.4 10.6 L7.6 9.5 L6.9 6.2 M17.1 17.8 L16.4 14.5 L19.6 13.4 M4.4 13.4 L7.6 14.5 L6.9 17.8 M17.1 6.2 L16.4 9.5 L19.6 10.6" /></Svg>;

const BY_GLYPH: Record<string, (p: IconProps) => ReactNode> = {
  "✓": CheckIcon, "✗": CrossIcon, "★": StarIcon, "☆": StarOutlineIcon, "↻": RetryIcon, "⇄": SwapIcon, "✎": PencilIcon, "⚑": FlagIcon, "♫": MusicIcon,
};

/** For icons that arrive as a glyph in data (plan rows, lesson box tones): the SVG for a known glyph, else the text. */
export function GlyphIcon({ g, ...p }: IconProps & { g: string }) {
  const I = BY_GLYPH[g];
  return I ? <>{I(p)}</> : <>{g}</>;
}

/** Text that may start with an icon glyph ("✓ Try again"): the glyph becomes its icon, the rest stays text. */
export function WithGlyph({ text, ...p }: IconProps & { text: string }) {
  const g = [...text][0] ?? "";
  if (!BY_GLYPH[g]) return <>{text}</>;
  return <><GlyphIcon g={g} {...p} />{text.slice(g.length)}</>;
}
