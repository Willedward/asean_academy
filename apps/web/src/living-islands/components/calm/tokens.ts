/* ------------------------------------------------------------------------------------------------
 * Calm islands tokens: the one source of truth for the palette, the display faces and the focus rings
 * (audit F-017, 2 Dec 2026). Every UI kit takes its colours and rings from here:
 *   screens/misc/interest/calm-ui.tsx   the landing page kit
 *   components/brand-ui.tsx             the brand pages (sign-up, parent brand pages, tutoring)
 *   components/calm/calm.tsx            data cards (waffle, range bar, page titles)
 *   components/calm-app/calm-ui.tsx     the question and lesson grammar, the week row
 *
 * Tailwind reads class names as plain text, so a class string must spell its hex out (`bg-[#0f3d40]`); a class built
 * from `PALETTE.ink` at run time would never get its CSS. Use PALETTE for SVG fills, inline styles and charts, and the
 * class strings below (or a literal hex that matches PALETTE) in classNames. look.css also matches class text
 * (decision 7, frozen), so the literal class strings stay as they were. `tokens.test.ts` checks that the kits do not
 * define their own palette again and that every hex in PALETTE is the one the kits spell out.
 * Long term (decision 7): these become `@theme` tokens (`--color-ns-*`) and the kits use `bg-ns-ink` and friends.
 * ---------------------------------------------------------------------------------------------- */

/** The palette's roles (design/calm-islands-direction-2026-12.md, "The system"). */
export const PALETTE = {
  /** the page */
  cream: "#fffaf0",
  /** panels and tiles */
  sea: "#e6f0ef",
  white: "#ffffff",
  /** text and dark bands */
  ink: "#0f3d40",
  /** the one button, links */
  teal: "#1b7f88",
  /** teal hover and small teal text */
  tealDark: "#176f77",
  /** done, correct */
  mint: "#17796f",
  /** the one italic word, wrong answers */
  coral: "#b5462d",
  /** the accent word on dark bands (6.4:1 on ink; plain coral on ink is 2.2:1) */
  coralOnDark: "#f0b48a",
  /** secondary text (about 6:1 on cream). The near twin 4f6663 (252 uses) was folded into this on 2 Dec 2026 (F-017). */
  muted: "#4e6667",
  /** hairlines and empty tracks */
  line: "#e4e1d8",
  /** field borders on the brand pages */
  field: "#7f9292",
  /** gold tint: labels and focus on dark bands */
  goldTint: "#fbe9c4",
  /** gold, only for the route in the pictures and for placeholders */
  gold: "#c87a1e",
  /** form errors */
  error: "#a3291d",
} as const;
export type PaletteRole = keyof typeof PALETTE;

/** Fraunces (with Georgia as the fallback) and optical sizing: the landing page's display face. */
export const SERIF = "[font-family:var(--font-display,Fraunces,Georgia,serif)] [font-optical-sizing:auto]";
/** Fraunces for display numbers and page titles in the app (the preview bundles it; the app uses next/font/google). */
export const DISPLAY_FACE = "font-[family-name:var(--font-display)] [font-optical-sizing:auto]";
/** Fraunces 500 with lining, tabular figures: the numbers in result tiles. */
export const DISPLAY_NUM = "[font-family:var(--font-display,Fraunces,Georgia,serif)] font-medium tracking-[-0.02em] [font-variant-numeric:lining-nums_tabular-nums]";

/** The focus ring on light surfaces (cream, sea, white): 2px ink, 2px off. */
export const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40]";
/** The focus ring on dark bands: 2px gold tint. One dark ring everywhere (#f6e3b4 retired, F-017). */
export const FOCUS_DARK = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#fbe9c4]";
/** The one soft shadow, for floating or tilted things. */
export const FLOAT = "shadow-[0_12px_32px_rgba(15,61,64,.10)]";
