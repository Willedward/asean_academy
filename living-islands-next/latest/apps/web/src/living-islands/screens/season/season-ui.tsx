"use client";

/* The frame and small pieces the season pages share (phase 43, brand look, EN / ID). */
import { useEffect, useRef, useState, type ReactNode } from "react";

import { FOCUS, TickIcon } from "../../components/brand-ui";
import { SERIF } from "../../components/calm/tokens";
import { words, type Lang, type Words } from "../parent/parent-data";
import { BP as B, BrandHead, PAGE } from "../parent/parent-brand";
import { Frame, type Dev } from "../signup/signup-parts";

export const MUTED = "text-[#4e6667]";
export const H1 = `m-0 ${SERIF} text-[34px] leading-[1.08] [font-weight:560] tracking-[-0.022em] text-balance text-[#0f3d40] in-[.pv-desk]:text-[46px]`;
export const H2 = `m-0 ${SERIF} text-[24px] leading-[1.2] [font-weight:560] tracking-[-0.015em] text-[#0f3d40] in-[.pv-desk]:text-[28px]`;
export const LEAD = `m-0 max-w-[58ch] text-[17px] leading-[1.55] ${MUTED}`;

export function SeasonFrame({ title, sub, url, tag, notes, lang: lang0, pageKey, onClose, children }: {
  title: string; sub: string; url: string; tag: (w: Words) => string; notes: string[]; lang?: Lang;
  /** Changing it scrolls back to the top. */
  pageKey?: string; onClose: () => void; children: (w: Words) => ReactNode;
}) {
  const [lang, setLang] = useState<Lang>(lang0 ?? "en");
  const [dev, setDev] = useState<Dev>("desk");
  const closeRef = useRef<HTMLButtonElement>(null), scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => { closeRef.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => { scrollRef.current?.scrollTo({ top: 0 }); }, [pageKey]);
  const w = words(lang);
  return (
    <Frame title={title} sub={sub} lang={lang} setLang={setLang} dev={dev} setDev={setDev} url={url} toast="" onClose={onClose} closeRef={closeRef} scrollRef={scrollRef} notes={{ title, items: notes }}>
      <div className={PAGE}>
        <BrandHead w={w} setLang={setLang} tag={tag(w)} />
        <main key={pageKey} className="mx-auto box-border flex w-full max-w-[940px] flex-col gap-6 p-4 pb-12 animate-[li-pvfade_.35s_ease_both] motion-reduce:animate-none in-[.pv-desk]:gap-9 in-[.pv-desk]:px-6 in-[.pv-desk]:py-10">{children(w)}</main>
      </div>
    </Frame>
  );
}

export function Out({ w, href, children }: { w: Words; href: string; children: ReactNode }) {
  return <a href={href} target="_blank" rel="noreferrer" className={`${B.link} inline!`}>{children}<span className="sr-only"> {w.t("(opens another site)", "(membuka situs lain)")}</span></a>;
}
/** Focus a result and bring it into view, moving only the page's own scroller (never the preview around it). */
export function showResult(el: HTMLElement | null) {
  if (!el) return;
  el.focus({ preventScroll: true });
  let box = el.parentElement;
  while (box && !/auto|scroll/.test(getComputedStyle(box).overflowY)) box = box.parentElement;
  if (!box) return;
  const r = el.getBoundingClientRect(), b = box.getBoundingClientRect();
  if (r.top < b.top + 80 || r.bottom > b.bottom) box.scrollTo({ top: box.scrollTop + r.top - b.top - 90, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}
/** Plain bullets, for things to think about (a tick would read as "good"). */
export function Points({ items }: { items: ReactNode[] }) {
  return <ul className="m-0 flex list-disc flex-col gap-[10px] pl-5 text-[16px] leading-[1.5] text-[#0f3d40] marker:text-[#1b7f88]">{items.map((x, i) => <li key={i}>{x}</li>)}</ul>;
}
export function Ticks({ items }: { items: ReactNode[] }) {
  return <ul className="m-0 flex list-none flex-col gap-[10px] p-0">{items.map((x, i) => <li key={i} className="flex items-start gap-[10px] text-[16px] leading-[1.5] text-[#0f3d40]"><TickIcon className="mt-1 text-[#1b7f88]" /><span>{x}</span></li>)}</ul>;
}
/** Rows with a label on the left and the text on the right (stacked on phone). */
export function Rows({ rows }: { rows: [ReactNode, ReactNode][] }) {
  return (
    <dl className="m-0 flex flex-col">
      {rows.map(([k, v], i) => (
        <div key={i} className="grid grid-cols-1 gap-x-6 gap-y-[2px] border-t border-[#e4e1d8] py-[14px] in-[.pv-desk]:grid-cols-[210px_1fr]">
          <dt className="text-[16px] font-semibold leading-[1.4] text-[#0f3d40]">{k}</dt><dd className={`m-0 text-[15px] leading-[1.55] ${MUTED}`}>{v}</dd>
        </div>
      ))}
    </dl>
  );
}
/** One question with two or more answers (radio buttons as pills). */
export function Pills<T extends string>({ label, opts, cur, onPick }: { label: string; opts: [T, string][]; cur: T | null; onPick: (v: T) => void }) {
  return (
    <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0">
      <legend className="mb-2 p-0 text-[16px] font-semibold text-[#0f3d40]">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {opts.map(([v, t]) => (
          <label key={v} className={`relative flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-[15px] font-semibold transition-colors motion-reduce:transition-none has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-[#0f3d40] ${cur === v ? "border-[#0f3d40] bg-[#0f3d40] text-white" : "border-[#c9cfc9] bg-white text-[#0f3d40] hover:border-[#1b7f88]"}`}>
            <input type="radio" name={label} checked={cur === v} onChange={() => onPick(v)} className="absolute inset-0 m-0 cursor-pointer opacity-0" />{t}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
export { B, FOCUS };
