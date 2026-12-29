"use client";

/* Shared pieces of the sign-up pages and the parent dashboard: the calm "brand" look of the parent's view (thin lines,
 * off-white and teal, Figtree, no game look), the reviewer frame (bar, phone or computer, notes, toast), the EN / ID switch, the
 * consent switches and their words. */
import type { ReactNode, Ref } from "react";

import type { Lang, Words } from "../parent/parent-data";
import { PV_BAR, PV_CLOSE, PV_PHONE, PV_SCROLL, PV_WIN, PvChrome, PvNotes, PvSeg, PvTitle, PvCompact, PvToast, PvUrl, StageLayer, pvStage, usePvCompact } from "../misc/stage-layer";
import { FOCUS, btn } from "../../components/brand-ui";
import { DISPLAY } from "../../components/calm/calm";
import { CONSENTS, type Choices, type ConsentKey, type ConsentRecord } from "./signup-rules";

export type Dev = "phone" | "desk";

/* ---------------- class bundles (the calm brand look: components/brand-ui.tsx) ---------------- */
/* Figtree, off-white page, white cards with a hairline, teal pill buttons, 12 px inputs with a teal focus ring. */
const BRAND_FONT = "font-[Figtree,sans-serif]";
const BTN_SIZE = "in-[[data-compact]]:min-h-12";
export const B = {
  main: `mx-auto box-border flex w-full max-w-[540px] flex-col gap-4 p-4 ${BRAND_FONT} text-[#0f3d40] animate-[li-pvfade_.35s_ease_both] motion-reduce:animate-none in-[.pv-desk]:py-7`,
  card: "flex flex-col gap-3 rounded-[20px] border border-[#e4e1d8] bg-white p-5 in-[.pv-desk]:p-6 [&_p]:m-0 [&_p]:text-[15px] [&_p]:leading-[1.55] [&_p]:text-[#0f3d40]",
  soft: "flex flex-col gap-2 rounded-[16px] border border-transparent bg-[#f2f0e9] px-4 py-3 [&_p]:m-0 [&_p]:text-[15px] [&_p]:leading-[1.5] [&_p]:text-[#0f3d40]",
  h1: `m-0 ${DISPLAY} text-[26px] font-semibold leading-[1.1] tracking-[-0.015em] text-balance text-left text-[#0f3d40] in-[.pv-desk]:text-[30px]`,
  h2: `m-0 ${BRAND_FONT} text-[20px] font-bold leading-[1.25] tracking-[-0.01em] text-left text-[#0f3d40]`,
  eye: "text-[14px] font-semibold text-[#176f77]",
  fine: "m-0 text-[13px] leading-[1.45] text-[#4e6667]",
  btn: `${btn("main")} ${BTN_SIZE}`,
  btnWide: `${btn("main")} ${BTN_SIZE} w-full`,
  btnG: `${btn("secondary")} ${BTN_SIZE}`,
  btnGWide: `${btn("secondary")} ${BTN_SIZE} w-full`,
  btnRed: `${btn("main")} ${BTN_SIZE} bg-[#a3291d]! hover:bg-[#8c2318]! active:bg-[#7a1f15]!`,
  /* T1-11: 44 px tall on phone and tablet (inline-flex keeps it in the sentence) */
  link: `cursor-pointer rounded-[4px] border-0 bg-transparent p-0 in-[[data-compact]]:inline-flex in-[[data-compact]]:min-h-11 in-[[data-compact]]:items-center text-left text-[15px] font-semibold text-[#176f77] underline underline-offset-2 hover:text-[#0f3d40] ${FOCUS}`,
  row: "flex flex-wrap items-center gap-2",
  fld: "flex flex-col gap-1.5 text-[14px] font-semibold text-[#0f3d40]",
  input: "box-border w-full rounded-[12px] border border-[#7f9292] bg-white px-3 py-[11px] text-[16px] font-medium text-[#0f3d40] outline-none transition-[border-color,box-shadow] motion-reduce:transition-none placeholder:text-[#7f9292] focus:border-[#1b7f88] focus:ring-[3px] focus:ring-[#1b7f88]/30 read-only:bg-[#f2f0e9]",
  err: "m-0 rounded-[12px] bg-[#fbecea] px-3 py-2 text-[14px] font-semibold leading-[1.4] text-[#a3291d]",
  ok: "inline-flex items-center gap-1 text-[13px] font-semibold text-[#176f77]",
  pick: `flex cursor-pointer flex-col gap-[2px] rounded-[16px] border border-[#7f9292] bg-white px-4 py-3 text-left text-[#0f3d40] hover:border-[#1b7f88] aria-checked:border-2 aria-checked:border-[#1b7f88] aria-checked:bg-[#e6f0ef] aria-checked:px-[15px] aria-checked:py-[11px] [&_b]:text-[15px] [&_b]:font-bold [&_small]:text-[13px] [&_small]:font-medium [&_small]:leading-[1.4] [&_small]:text-[#4e6667] ${FOCUS}`,
  divider: "flex items-center gap-3 text-[13px] font-semibold text-[#4e6667] before:h-px before:flex-1 before:bg-[#e4e1d8] before:content-[''] after:h-px after:flex-1 after:bg-[#e4e1d8] after:content-['']",
  dl: "m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[15px] [&_dt]:font-medium [&_dt]:text-[#4e6667] [&_dd]:m-0 [&_dd]:min-w-0 [&_dd]:font-semibold [&_dd]:text-[#0f3d40] [&_dd]:[overflow-wrap:anywhere]",
};

export function Logo() {
  return (
    <span className="inline-flex items-center gap-[6px] font-[Figtree,sans-serif] text-[18px] font-medium tracking-[-0.01em] text-[#0f3d40] in-[.pv-phone]:text-[16px] [&_b]:font-bold">
      <svg viewBox="0 0 64 64" width="25" height="25" aria-hidden="true"><path d="M12 44 L44 12" stroke="#0F3D40" strokeWidth="10" strokeLinecap="round" /><path d="M32 52 L52 32" stroke="#C87A1E" strokeWidth="10" strokeLinecap="round" /></svg>
      <span><b>Next</b>Scholar</span>
    </span>
  );
}

const LANG_BTN = `cursor-pointer rounded-full border-0 bg-transparent in-[[data-compact]]:min-w-11 in-[[data-compact]]:min-h-9 px-[10px] py-[5px] font-[Figtree,sans-serif] text-[13px] font-semibold text-[#4e6667] hover:text-[#0f3d40] aria-pressed:bg-[#0f3d40] aria-pressed:text-white ${FOCUS}`;
export function LangSwitch({ w, setLang, auto = true }: { w: Words; setLang: (l: Lang) => void; auto?: boolean }) {
  return (
    <span className={`${auto ? "ml-auto" : ""} inline-flex flex-none gap-[2px] rounded-full border border-[#e4e1d8] bg-white p-[2px]`} role="group" aria-label={w.t("Language", "Bahasa")}>
      <button type="button" className={LANG_BTN} aria-pressed={w.lang === "en"} onClick={() => setLang("en")}>EN</button>
      <button type="button" className={LANG_BTN} aria-pressed={w.lang === "id"} onClick={() => setLang("id")}>ID</button>
    </span>
  );
}

/** The page's own header: logo, an optional step label, EN / ID. */
export function Head({ w, setLang, step }: { w: Words; setLang: (l: Lang) => void; step?: string }) {
  return (
    <header className="sticky top-0 z-[2] flex items-center gap-[10px] border-b border-[#e4e1d8] bg-[#fbfaf7] font-[Figtree,sans-serif] px-4 py-3 in-[.pv-desk]:px-6 in-[.pv-phone]:px-[14px] in-[.pv-phone]:py-[10px]">
      <Logo />
      {step && <span className="ml-auto whitespace-nowrap rounded-full bg-[#e6f0ef] px-[10px] py-1 text-[13px] font-semibold text-[#176f77] in-[.pv-phone]:px-2 in-[.pv-phone]:text-[11px]">{step}</span>}
      <LangSwitch w={w} setLang={setLang} auto={!step} />
    </header>
  );
}

/** The brand page surface inside the frame: off-white, Figtree, ink text. */
const PAGE = "min-h-full bg-[#fbfaf7] font-[Figtree,sans-serif] text-[#0f3d40]";

/** The reviewer frame around a parent-facing page (same as the parent's view). */
export function Frame({ title, sub, lang, setLang, dev, setDev, url, notes, toast, onClose, closeRef, scrollRef, children, sheet, langs = true }: {
  title: string; sub: string; lang: Lang; setLang: (l: Lang) => void; dev: Dev; setDev: (d: Dev) => void; url: string;
  /** false: no EN / ID switch (the tutor's pages are English only) */
  langs?: boolean;
  notes: { title: string; items: string[] }; toast: string; onClose: () => void; closeRef?: Ref<HTMLButtonElement>; scrollRef?: Ref<HTMLDivElement>;
  children: ReactNode; sheet?: ReactNode;
}) {
  const compact = usePvCompact();
  /* phone and tablet: the phone layout full size, the switches and notes in a "For reviewers" disclosure */
  if (compact) return (
    <StageLayer layer="parL" label={title} lang={lang}>
      <div className="contents" onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } }}>
        <PvCompact title={title} scroller={scrollRef} notes={notes} sheet={sheet} toast={<PvToast text={toast} />}
          close={<button ref={closeRef} className={PV_CLOSE} type="button" onClick={onClose}>Close ×</button>}
          controls={langs ? <PvSeg<Lang> cur={lang} label="Language" opts={[["en", "EN"], ["id", "ID"]]} onPick={setLang} /> : undefined}
          url={<PvUrl>{url}</PvUrl>}>
          <div className={PAGE}>{children}</div>
        </PvCompact>
      </div>
    </StageLayer>
  );
  const bar = <PvUrl inChrome={dev === "desk"}>{url}</PvUrl>;
  return (
    <StageLayer layer="parL" label={title} lang={lang}>
      <div className="contents" onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } }}>
        <div className={PV_BAR}>
          <PvTitle title={title} sub={sub} />
          <PvSeg<Dev> cur={dev} label="Device" opts={[["phone", "Phone"], ["desk", "Computer"]]} onPick={setDev} />
          {langs && <PvSeg<Lang> cur={lang} label="Language" opts={[["en", "EN"], ["id", "ID"]]} onPick={setLang} />}
          <button ref={closeRef} className={PV_CLOSE} type="button" onClick={onClose}>Close ×</button>
        </div>
        <div className={pvStage(dev)}>
          {dev === "phone" ? (
            <>
              <div className={PV_PHONE}>{bar}<div className={PV_SCROLL} ref={scrollRef}><div className={PAGE}>{children}</div></div>{sheet}</div>
              <PvNotes title={notes.title} items={notes.items} />
            </>
          ) : (
            <div className={PV_WIN}><PvChrome>{bar}</PvChrome><div className={PV_SCROLL} ref={scrollRef}><div className={PAGE}>{children}</div></div>{sheet}</div>
          )}
          <PvToast text={toast} />
        </div>
      </div>
    </StageLayer>
  );
}

/* ---------------- consent words ---------------- */

export function consentText(w: Words, k: ConsentKey, child: string): { title: string; line: string } {
  const c = child || w.t("your child", "anak Anda");
  return {
    learning: { title: w.t("Learning data", "Data belajar"), line: w.t(`Answers, scores and progress, so lessons and reports fit ${c}. Needed to use NextScholar.`, `Jawaban, nilai, dan kemajuan belajar, agar pelajaran dan laporan sesuai untuk ${c}. Diperlukan untuk memakai NextScholar.`) },
    aiTutor: { title: w.t("AI tutor", "Tutor AI"), line: w.t("An AI service run by a company abroad explains questions. What your child types to it is processed outside Indonesia.", "Layanan AI milik perusahaan di luar negeri menjelaskan soal. Apa yang diketik anak Anda ke tutor diproses di luar Indonesia.") },
    recordings: { title: w.t("Recordings of alumni sessions", "Rekaman sesi alumni"), line: w.t("Live sessions with former scholars are recorded to watch again. Off: your child's camera and voice stay out of them.", "Sesi langsung dengan alumni direkam agar bisa ditonton ulang. Mati: kamera dan suara anak Anda tidak ikut terekam.") },
    monthlyReport: { title: w.t("Monthly report", "Laporan bulanan"), line: w.t("A short email on the 1st of each month: study time, scores by subject and one thing to work on.", "Email singkat setiap tanggal 1: waktu belajar, nilai per mata pelajaran, dan satu hal yang perlu dilatih.") },
    marketing: { title: w.t("News and offers", "Berita dan penawaran"), line: w.t("Now and then, a message about new NextScholar programmes. Off unless you turn it on.", "Sesekali, pesan tentang program baru NextScholar. Mati kecuali Anda menyalakannya.") },
  }[k];
}

/** One consent switch with its title and one line. The required one shows as locked on. */
export function ConsentSwitch({ w, k, on, child, onToggle, lockedNote }: { w: Words; k: ConsentKey; on: boolean; child: string; onToggle: () => void; lockedNote: string }) {
  const req = CONSENTS.find((c) => c.key === k)?.required ?? false;
  const t = consentText(w, k, child);
  return (
    <div className="grid grid-cols-[1fr_auto] items-start gap-x-3 gap-y-1 border-b border-[#e4e1d8] py-3 last:border-b-0">
      <div className="flex flex-col gap-[3px]">
        <b className="text-[16px] font-bold text-[#0f3d40]">{t.title}{req && <span className="ml-2 rounded-full bg-[#f2f0e9] px-2 py-[1px] align-[1px] text-[12px] font-semibold text-[#4e6667]">{w.t("Required", "Wajib")}</span>}</b>
        <span className="text-[14px] leading-[1.5] text-[#4e6667]">{t.line}</span>
        {req && <span className="text-[13px] font-medium text-[#4e6667]">{lockedNote}</span>}
      </div>
      {/* T1-11: a 44 px tall tap area around the 52 x 30 switch (the drawn switch keeps its size) */}
      <button type="button" role="switch" aria-checked={on} aria-label={t.title} onClick={onToggle}
        className={`group -my-[5px] flex h-11 w-[56px] flex-none cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-0 ${FOCUS}`}>
        <span className={`relative block h-[30px] w-[52px] rounded-full transition-colors motion-reduce:transition-none ${on ? (req ? "bg-[#6aa9a2]" : "bg-[#1b7f88]") : "bg-[#7f9292]"}`}>
          <i className={`absolute top-[3px] h-6 w-6 rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,.2)] transition-[left] motion-reduce:transition-none ${on ? "left-[25px]" : "left-[3px]"}`} />
          {req && <svg className="absolute left-[8px] top-[8px]" width="12" height="14" viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="2" fill="#fff" /><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" fill="none" stroke="#fff" strokeWidth="1.8" /></svg>}
        </span>
      </button>
    </div>
  );
}

/* ---------------- dates (shown in Jakarta time, WIB) ---------------- */

const MON = {
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  id: ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"],
};
export const monthNames = (l: Lang) => MON[l];
/** "3 November 2026, 09:12 WIB". */
export function whenWib(iso: string, l: Lang): string {
  const d = new Date(new Date(iso).getTime() + 7 * 3600 * 1000);
  const hh = String(d.getUTCHours()).padStart(2, "0"), mm = String(d.getUTCMinutes()).padStart(2, "0");
  return `${d.getUTCDate()} ${MON[l][d.getUTCMonth()]} ${d.getUTCFullYear()}, ${hh}${l === "id" ? "." : ":"}${mm} WIB`;
}

/** The consent record as a small table: who, when, which toggles, the notice version. */
export function RecordCard({ w, r, changed, leagueChanged }: { w: Words; r: ConsentRecord; changed?: ConsentKey[]; /** phase 22 */ leagueChanged?: boolean }) {
  return (
    <div className="flex flex-col gap-2 rounded-[16px] border border-[#e4e1d8] bg-[#fbfaf7] px-4 py-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <b className="text-[15px] font-bold text-[#0f3d40]">{r.source === "signup" ? w.t("Given at sign-up", "Diberikan saat pendaftaran") : w.t("Changed on the dashboard", "Diubah di dasbor")}</b>
        <span className="text-[13px] font-medium text-[#4e6667]">{whenWib(r.at, w.lang)}</span>
      </div>
      <dl className={B.dl}>
        <dt>{w.t("By", "Oleh")}</dt><dd>{r.by.name} · {r.by.email} ({r.by.verifiedWith === "google" ? w.t("verified with Google", "terverifikasi lewat Google") : w.t("verified with an email code", "terverifikasi lewat kode email")})</dd>
        <dt>{w.t("For", "Untuk")}</dt><dd>{r.child || "–"}</dd>
        {((changed && changed.length > 0) || leagueChanged) && <><dt>{w.t("Changed", "Diubah")}</dt><dd>{[...(changed ?? []).map((k) => consentText(w, k, r.child).title + " " + (r.choices[k] ? w.t("on", "nyala") : w.t("off", "mati"))), ...(leagueChanged ? [w.t("League", "Liga") + " " + (r.league ? w.t("on", "nyala") : w.t("off", "mati"))] : [])].join(", ")}</dd></>}
      </dl>
      <ul className="m-0 flex list-none flex-wrap gap-[6px] p-0">
        {CONSENTS.map((c) => (
          <li key={c.key} className={`rounded-full px-[10px] py-[3px] text-[13px] font-semibold ${r.choices[c.key] ? "bg-[#e6f0ef] text-[#0f3d40]" : "bg-[#f2f0e9] text-[#4e6667] line-through decoration-[1.5px]"}`}>
            {consentText(w, c.key, r.child).title}: {r.choices[c.key] ? w.t("on", "nyala") : w.t("off", "mati")}
          </li>
        ))}
        {r.league !== undefined && <li className={`rounded-full px-[10px] py-[3px] text-[13px] font-semibold ${r.league ? "bg-[#e6f0ef] text-[#0f3d40]" : "bg-[#f2f0e9] text-[#4e6667] line-through decoration-[1.5px]"}`}>{w.t("League", "Liga")}: {r.league ? w.t("on", "nyala") : w.t("off", "mati")}</li>}
      </ul>
      <span className={B.fine}>{w.t("Record", "Catatan")} {r.id} · {w.t("privacy notice", "pemberitahuan privasi")} {r.noticeVersion} · {r.lang === "id" ? "Bahasa Indonesia" : "English"}</span>
    </div>
  );
}

export const choicesOn = (c: Choices) => CONSENTS.filter((x) => c[x.key]).map((x) => x.key);
