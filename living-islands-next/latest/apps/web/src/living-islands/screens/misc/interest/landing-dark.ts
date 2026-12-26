/* ------------------------------------------------------------------------------------------------
 * The landing page in dark mode (21 Dec 2026). Plan: design/dark-mode-plan-2026-12.md. Mode logic: lib/theme-mode.ts.
 *
 * Everything here waits for <html data-theme="dark"> and only touches the landing (the .ns-land wrapper that
 * InterestPage and InterestPreview put around the page), so light mode and the app screens do not change at all.
 * Two parts:
 *   1. the .nx variables (landing-css.ts, the sections below the hero) get dark values;
 *   2. the hero, header, form, thanks screen and privacy sheet spell their colours as Tailwind classes
 *      (`bg-[#fffaf0]`, tokens.ts explains why), so each class is matched as a whole word with [class~="..."] and given
 *      its dark colour, the same "match the class text" idea look.css uses (decision 7). Plain CSS outside any layer
 *      wins over Tailwind's layered utilities, so no !important is needed.
 * Pictures keep their own colours: the app screens in the phone frames (.phone), the hero stickers and the thanks
 * scene (.ns-art) are skipped, and the hornbill SVGs use fill attributes, which these rules never touch. They get a
 * slight dim instead, so they do not glare on the dark page.
 * The dark palette starts from the Instagram gallery's light-dark() pairs (plans/marketing/instagram-posts). Contrast
 * numbers for every text pair are in the plan.
 * ---------------------------------------------------------------------------------------------- */

/** The dark palette, one name per role. */
export const DARK = {
  page: "#0b2b2d", // cream #fffaf0
  sea: "#0f3437", // sea #e6f0ef (panels, tiles)
  card: "#12393b", // white cards
  field: "#0d3033", // inputs
  raise: "#1a4447", // the round close button
  band: "#061c1e", // the dark teal bands (#0f3d40 in light), now darker than the page
  foot: "#041416", // the footer (--ink2)
  line: "#1f4a4c", // hairlines
  fieldLine: "#6f9091", // input and secondary button borders
  ink: "#eaf2f1", // text
  muted: "#a9c3c2", // secondary text
  link: "#7fd0c6", // teal links and small teal text
  coral: "#f0a58f", // the one italic accent word
  error: "#ff9b8a",
  errorText: "#ffb4a8",
  errorBg: "#3b1f1b",
  errorLine: "#e0695a",
  goldBg: "#3a2e16", // placeholder chips and the student note
  goldText: "#f6d79a",
} as const;

const R = ":root[data-theme=dark] .ns-land";
/** skip the pictures */
const X = ":not(:is(.phone, .ns-art) *)";
const k = (cls: string, rest: string, decl: string) => `${R} [class~="${cls}"]${X}${rest}{${decl}}`;

const D = DARK;
const SELECT_ARROW = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20'%3E%3Cpath d='M5 8l5 5 5-5' fill='none' stroke='%23a9c3c2' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E")`;

export const LANDING_DARK_CSS = [
  /* the page itself, the browser's own controls and scrollbars */
  `:root[data-theme=dark][data-page=landing], :root[data-theme=dark][data-page=landing] body { background:${D.page}; color-scheme:dark }`,
  `${R} { color-scheme:dark }`,

  /* 1. the sections below the hero */
  `${R} .nx { --ink:${D.ink};--ink2:${D.foot};--cream:${D.page};--sea:${D.sea};--line:${D.line};--mute:${D.muted};--teal-d:${D.link};
    --amber-l:#4a3b1c;--mint:#173f3a;--peach:#3e2b25;--butter:#3a3320;--on-ink:#f4f1ea;--on-ink-2:#cfe6e2;
    --band:${D.band};--edge:#8fb1b0;--shade:#020d0e;--card:${D.card};--track:#2f6467;--soft2:${D.muted};--strike:#8fa6a6;--rust:${D.coral};
    --chip-fg:${D.goldText};--chip-bg:${D.goldBg};--chip-line:#b88a42;--wa-bg:#144d3c;--wa-fg:#e4f5ea;--wa-meta:#a7cbb6;--hair-ink:rgba(244,241,234,.16) }`,
  /* the amber stickers and step numbers keep dark text on amber */
  `${R} .nx .sticker, ${R} .nx .steps .k { color:#0a2a2c }`,
  /* the GAT fragment keeps its look: dark squares on a light tile, like the real test */
  `${R} .nx .frag.gatw .gat { --edge:#0f3d40; background:#fffaf0; padding:4px; border-radius:6px }`,
  `${R} .nx .frag.gatw .gat i.q { color:#176f77 }`,
  /* the FAQ plus icon draws its ring in ink */
  `${R} .nx summary svg circle { stroke:${D.ink} }`,

  /* 2. Tailwind colour classes in the hero, header, form, thanks screen and privacy sheet */
  k("bg-[#fffaf0]", "", `background-color:${D.page}`),
  k("bg-[#e6f0ef]", "", `background-color:${D.sea}`),
  k("bg-white", "", `background-color:${D.card}`),
  k("bg-[#f2f0e9]", "", `background-color:${D.raise};color:${D.ink}`),
  k("bg-[#0f3d40]", "", `background-color:${D.band}`),
  k("bg-[#fdecea]", "", `background-color:${D.errorBg}`),
  k("bg-[#fdf1de]", "", `background-color:${D.goldBg};color:${D.goldText}`),
  k("text-[#0f3d40]", "", `color:${D.ink}`),
  k("text-[#4e6667]", "", `color:${D.muted}`),
  k("text-[#176f77]", "", `color:${D.link}`),
  k("text-[#1b7f88]", "", `color:${D.link}`),
  k("text-[#7d1f16]", "", `color:${D.errorText}`),
  k("text-[#a3291d]", "", `color:${D.error}`),
  k("text-[#8a5413]", "", `color:${D.goldText}`),
  k("text-[#b5462d]", "", `color:${D.coral}`),
  k("text-[#146b62]", "", "color:#9fdcd2"),
  k("border-[#7f9292]", "", `border-color:${D.fieldLine}`),
  k("border-[#e4e1d8]", "", `border-color:${D.line}`),
  k("border-[#a3291d]", "", `border-color:${D.errorLine}`),
  k("decoration-[#176f77]/40", "", "text-decoration-color:rgba(127,208,198,.45)"),
  k("decoration-[#176f77]/35", "", "text-decoration-color:rgba(127,208,198,.45)"),
  k("decoration-[#4e6667]/40", "", "text-decoration-color:rgba(169,195,194,.45)"),
  k("decoration-[#a3291d]/50", "", "text-decoration-color:rgba(255,155,138,.5)"),
  k("marker:text-[#a3291d]", " > li::marker", `color:${D.error}`),
  k("[&>p]:text-[#4e6667]", " > p", `color:${D.muted}`),
  k("[&_dd]:text-[#4e6667]", " dd", `color:${D.muted}`),
  /* states the plain rules above would hide (they win over Tailwind's hover and pressed classes) */
  k("hover:text-[#0f3d40]", ":hover", `color:${D.ink}`),
  k("hover:decoration-[#176f77]", ":hover", `text-decoration-color:${D.link}`),
  k("hover:bg-[#e6f0ef]", ":hover", `background-color:${D.sea}`),
  k("hover:border-[#1b7f88]", ":hover", `border-color:${D.link}`),
  k("hover:border-[#4e6667]", ":hover", `border-color:${D.muted}`),
  k("aria-pressed:bg-[#0f3d40]", "[aria-pressed=true]", `background-color:${D.ink};color:${D.page}`),
  k("focus-visible:outline-[#0f3d40]", ":focus-visible", `outline-color:${D.ink}`),
  k("has-[:focus-visible]:outline-[#0f3d40]", ":has(:focus-visible)", `outline-color:${D.ink}`),
  k("has-[:checked]:bg-[#e6f0ef]", ":has(:checked)", `background-color:${D.sea};border-color:${D.link};box-shadow:inset 0 0 0 1px ${D.link}`),
  /* the form fields (the classes sit on the field's wrapper; the error look comes after, so it wins) */
  k("[&_:is(input,select)]:bg-white", " :is(input,select)", `background-color:${D.field};color:${D.ink};border-color:${D.fieldLine}`),
  k("[&_:is(input,select)]:bg-white", " :is(input,select):hover", `border-color:${D.muted}`),
  k("[&_:is(input,select)]:bg-white", " :is(input,select):focus", `border-color:${D.link};outline-color:${D.ink}`),
  k("[&_select]:appearance-none", " select", `background-image:${SELECT_ARROW}`),
  k("[&_:is(input,select)]:border-[#a3291d]", " :is(input,select)", `border-color:${D.errorLine};box-shadow:inset 0 0 0 1px ${D.errorLine}`),
  k("[&_input::placeholder]:text-[#617576]", " input::placeholder", "color:#8aa5a5"),
  /* the logo's ink stroke */
  `${R} header path[stroke="#0F3D40"] { stroke:${D.ink} }`,
  /* pictures: a slight dim so the cream app screens and stickers do not glare (hover and focus never apply to them) */
  `${R} .ns-art, ${R} .nx .phone > div { filter:brightness(.9) saturate(.95) }`,
].join("\n");
