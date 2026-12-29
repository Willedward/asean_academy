"use client";

/* ------------------------------------------------------------------------------------------------
 * The calm brand look for the parent-facing and tutor pages (parent's view, monthly email, tutoring for the family,
 * the tutor dashboard). Built on components/brand-ui.tsx (tokens, btn(), FOCUS), sized for the reviewer frame, where
 * the laptop marker is `.pv-desk` (brand-ui's TY uses `.in-desk`, the interest page's marker).
 *   Figtree only · off-white #fbfaf7 page, sand #f2f0e9 tiles · white cards, 1px #e4e1d8 hairline, 20px corners
 *   ink #0f3d40 · muted #4e6667 · teal #1b7f88 · teal-dark #176f77 · sea #e6f0ef · error #a3291d
 * ---------------------------------------------------------------------------------------------- */
import type { ReactNode } from "react";

import { FOCUS, btn } from "../../components/brand-ui";
import { DISPLAY } from "../../components/calm/calm";
import type { Lang, Words } from "./parent-data";

/** The page root inside the reviewer frame: font, ink and the off-white page. */
export const PAGE = "min-h-full bg-[#fbfaf7] font-[Figtree,sans-serif] font-normal text-[#0f3d40] antialiased";

const P = "[&_p]:m-0 [&_p]:text-[15px] [&_p]:leading-[1.55] [&_p]:text-[#0f3d40]";
export const BP = {
  card: `flex flex-col gap-3 rounded-[20px] border border-[#e4e1d8] bg-white p-5 in-[.pv-desk]:p-6 ${P}`,
  /** A quieter panel: sand, no border. */
  soft: `flex flex-col gap-2 rounded-[20px] bg-[#f2f0e9] px-4 py-3 ${P}`,
  h1: `m-0 ${DISPLAY} text-[28px] font-semibold leading-[1.1] tracking-[-0.02em] text-balance text-[#0f3d40] in-[.pv-desk]:text-[34px]`,
  h2: "m-0 text-[20px] font-bold leading-[1.3] tracking-[-0.01em] text-[#0f3d40]",
  h3: "m-0 text-[17px] font-bold leading-[1.3] text-[#0f3d40]",
  /** A small label over a heading, sentence case. */
  eye: "text-[14px] font-semibold text-[#176f77]",
  fine: "m-0 text-[13px] leading-[1.45] text-[#4e6667]",
  sub: "text-[14px] font-medium text-[#4e6667]",
  btn: `${btn("main")} self-start`,
  btnWide: `${btn("main")} w-full`,
  btnG: `${btn("secondary")} self-start`,
  link: `cursor-pointer rounded-[4px] border-0 bg-transparent p-0 text-left text-[15px] font-semibold text-[#176f77] underline underline-offset-2 hover:text-[#0f3d40] in-[[data-compact]]:inline-flex in-[[data-compact]]:min-h-11 in-[[data-compact]]:items-center ${FOCUS}`,
  row: "flex flex-wrap items-center gap-2",
  fld: "flex flex-col gap-1 text-[14px] font-semibold text-[#0f3d40]",
  input: `box-border w-full rounded-[12px] border border-[#7f9292] bg-white px-3 py-[10px] text-[16px] font-medium text-[#0f3d40] placeholder:text-[#7f9292] ${FOCUS}`,
  err: "m-0 rounded-[12px] bg-[#fbeeec] px-3 py-2 text-[14px] font-semibold leading-[1.4] text-[#a3291d]",
  /** A choice (radio or toggle). The chosen one: teal edge on sea, no size change. */
  pick: `flex cursor-pointer flex-col gap-[2px] rounded-[12px] border border-[#e4e1d8] bg-white px-[14px] py-3 text-left text-[#0f3d40] transition-colors duration-150 hover:border-[#1b7f88] aria-checked:border-[#1b7f88] aria-checked:bg-[#e6f0ef] aria-checked:shadow-[inset_0_0_0_1px_#1b7f88] motion-reduce:transition-none [&_b]:text-[15px] [&_b]:font-semibold [&_small]:text-[13px] [&_small]:font-medium [&_small]:leading-[1.35] [&_small]:text-[#4e6667] ${FOCUS}`,
  dl: "m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[15px] [&_dt]:font-medium [&_dt]:text-[#4e6667] [&_dd]:m-0 [&_dd]:min-w-0 [&_dd]:font-semibold [&_dd]:text-[#0f3d40] [&_dd]:[overflow-wrap:anywhere]",
  /** A row inside a card, with a hairline under it. */
  line: "border-b border-[#e4e1d8] last:border-b-0",
  /** A "Coming in V2" marker: sand with ink text. */
  v2: "self-start rounded-full bg-[#f2f0e9] px-[10px] py-[3px] text-[12px] font-semibold text-[#0f3d40]",
  /** The main bar track and fill: teal on sea. */
  track: "overflow-hidden rounded-full bg-[#e6f0ef]",
  fill: "block h-full rounded-full bg-[#1b7f88]",
};

/** The logo. `small`: the email and the chat link preview. */
export function BrandLogo({ small }: { small?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-[6px] font-[Figtree,sans-serif] font-medium tracking-[-0.01em] text-[#0f3d40] [&_b]:font-extrabold ${small ? "text-[15px]" : "text-[18px] in-[.pv-phone]:text-[16px]"}`}>
      <svg viewBox="0 0 64 64" width={small ? 18 : 22} height={small ? 18 : 22} aria-hidden="true">
        <path d="M12 44 L44 12" stroke="#0F3D40" strokeWidth="10" strokeLinecap="round" />
        <path d="M32 52 L52 32" stroke="#C87A1E" strokeWidth="10" strokeLinecap="round" />
      </svg>
      <span><b>Next</b>Scholar</span>
    </span>
  );
}

const LANG_BTN = `min-h-8 cursor-pointer rounded-full px-[10px] text-[13px] font-semibold text-[#4e6667] in-[[data-compact]]:min-h-11 in-[[data-compact]]:min-w-11 aria-pressed:bg-[#0f3d40] aria-pressed:text-white ${FOCUS}`;
/** EN / ID, as a small pill. */
export function BrandLangSwitch({ w, setLang, auto = true }: { w: Words; setLang: (l: Lang) => void; auto?: boolean }) {
  return (
    <span className={`${auto ? "ml-auto" : ""} inline-flex flex-none gap-[2px] rounded-full border border-[#e4e1d8] bg-white p-[2px]`} role="group" aria-label={w.t("Language", "Bahasa")}>
      <button type="button" className={LANG_BTN} aria-pressed={w.lang === "en"} onClick={() => setLang("en")}>EN</button>
      <button type="button" className={LANG_BTN} aria-pressed={w.lang === "id"} onClick={() => setLang("id")}>ID</button>
    </span>
  );
}

/** The page's own header: logo, an optional tag (with its own icon), the EN / ID switch (left out without setLang). */
export function BrandHead({ w, tag, setLang }: { w?: Words; tag?: ReactNode; setLang?: (l: Lang) => void }) {
  return (
    <header className="sticky top-0 z-[2] flex items-center gap-[10px] border-b border-[#e4e1d8] bg-[#fbfaf7] px-4 py-3 in-[.pv-desk]:px-6 in-[.pv-phone]:gap-2 in-[.pv-phone]:px-[14px] in-[.pv-phone]:py-[10px]">
      <BrandLogo />
      {tag && <span className="ml-auto inline-flex items-center gap-[5px] whitespace-nowrap rounded-full bg-[#e6f0ef] px-[10px] py-1 text-[13px] font-semibold text-[#176f77] in-[.pv-phone]:px-2 in-[.pv-phone]:py-[3px] in-[.pv-phone]:text-[12px]">{tag}</span>}
      {w && setLang && <BrandLangSwitch w={w} setLang={setLang} auto={!tag} />}
    </header>
  );
}
