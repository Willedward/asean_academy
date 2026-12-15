/* The student game layer's shared tokens (audit V-08, V-16 to V-19, 5 Nov 2026). One title font setting instead of five
 * copies. Scales after the audit tidy-up: font sizes in whole pixels only; corners 4, 6, 8, 10, 12, 16, 20, 24, 32 and
 * full; outlines 2px or 3px; the dark outline is the ns-dark token (#0a2a2c). */
/* Font clean-up (2 Dec 2026, Alvaro: "some of the font selection a bit clashing"): two families only.
 *   Fraunces (FONT_DISPLAY)  big headlines and big numbers only: page titles (h1) at 24px or more, big stat numbers.
 *   Figtree  (FONT_UI)       everything else: cards, rail, bars, buttons, chips, labels, lessons, GAT, parents.
 *   Fredoka                  only inside the map drawing (art/*.ts, map SVG labels) and the full-screen celebrations.
 * `li-title` is the hook look.css uses: Figtree 700 with slightly tight tracking, on every screen. `li-display` makes
 * an element Fraunces 600 (look.css), even on study screens where h1 to h3 are otherwise Figtree. */
export const FONT_UI = "font-ns";
export const FONT_TITLE = "li-title font-ns";
export const FONT_TITLE_SB = `${FONT_TITLE} font-bold`;
export const FONT_DISPLAY = "li-display";
/** V-23: the press for game buttons with a bottom lip: down 2px while the lip shrinks to 2px. Reduced motion keeps the
 *  lip change but drops the movement. */
export const GAME_PRESS = "transition-transform duration-100 active:not-disabled:translate-y-[2px] active:not-disabled:border-b-2 motion-reduce:transition-none motion-reduce:active:not-disabled:translate-y-0";
/** The game focus ring: 3px ink outline, 2px away. */
export const GAME_FOCUS = "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ns-ink";
/** V-13: the one back button on game screens: "‹ Back to <place>", sentence case, 44px tall, white with a 4px lip. */
export const GAME_BACK = `inline-flex min-h-11 flex-none cursor-pointer items-center self-start whitespace-nowrap rounded-[12px] border-2 border-b-4 border-[#e2d5b8] bg-white px-3 text-[14px] font-extrabold text-ns-ink hover:bg-[#fdebc8] ${GAME_FOCUS} ${GAME_PRESS}`;
/** The place name for a back button: the part before " · " or the module code ("Island 3 · Percentage" to "Island 3"). */
export const backPlace = (label: string, codeOnly = false) => (codeOnly ? label.split(" ")[0] ?? label : label.split(" · ")[0] ?? label);
/* Decision 6 Nov 2026: every gold button in the student app has ONE look, the dark outline plus the dark lip of the
 * cards (the 3px outline and 5px lip the dark-outlined gold buttons already used). The teal second button follows
 * the same rule. These hold the outline, lip, colours and disabled state only: radius, padding, text size, press
 * (GAME_PRESS or the caller's own) and focus ring stay with each button.
 * md = 3px outline and 5px lip; sm = 2px outline and 4px lip. `outline` has no lip, for button helpers whose size
 * string already sets the lip width (two border-b widths on one element would fight). */
const BTN_OFF = "disabled:cursor-not-allowed disabled:border-[#cfc8b6] disabled:bg-[#e8e3d6] disabled:text-[#6f7a76]";
const GOLD_TONE = `border-ns-dark bg-[#f2a93b] text-ns-ink ${BTN_OFF}`;
const TEAL_TONE = `border-ns-dark bg-[#1b7f88] text-white ${BTN_OFF}`;
export interface BtnLook { readonly md: string; readonly sm: string; readonly outline: { readonly md: string; readonly sm: string } }
const btnLook = (tone: string): BtnLook => ({
  md: `border-[3px] border-b-[5px] ${tone}`,
  sm: `border-2 border-b-4 ${tone}`,
  outline: { md: `border-[3px] ${tone}`, sm: `border-2 ${tone}` },
});
/** The gold main button look. */
export const GOLD_BTN = btnLook(GOLD_TONE);
/** The teal second button look. */
export const TEAL_BTN = btnLook(TEAL_TONE);
/** For a helper that takes a size string: the small outline when its lip is 4px or less. */
export const btnOutline = (look: BtnLook, size: string) => (/border-b-(?:[234]\b|\[[234]px\])/.test(size) ? look.outline.sm : look.outline.md);
