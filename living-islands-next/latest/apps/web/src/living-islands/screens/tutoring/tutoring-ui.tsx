"use client";

/* Small pieces the family and tutor tutoring pages share (the calm brand look, see parent/parent-brand.tsx). */
import type { ReactNode } from "react";

import type { Words } from "../parent/parent-data";
import { FOCUS } from "../../components/brand-ui";
import { SERIF } from "../../components/calm/tokens";
import { TUTORS, type Subject, type Tutor } from "./tutoring-data";
import type { PackId } from "./tutoring-rules";

const TINTS = ["bg-[#e6f0ef]", "bg-[#f2f0e9]", "bg-[#d3e6e5]", "bg-[#e9e5da]"];
export function Avatar({ name, i = 0, size = 44 }: { name: string; i?: number; size?: number }) {
  const ch = name.replace(/^Kak /, "").charAt(0);
  return <span aria-hidden="true" className={`flex flex-none items-center justify-center rounded-full font-extrabold text-[#0f3d40] ${TINTS[i % TINTS.length]}`} style={{ width: size, height: size, fontSize: size * 0.42 }}>{ch}</span>;
}

const TINT = ["bg-[#d3e6e5]", "bg-[#f3e3c4]", "bg-[#f4d9cd]", "bg-[#dfe6d3]"];

/** The photo, or (until there is one) a tinted card with the first letter and a drawn sea line. */
export function MentorPhoto({ tu, className = "", letter = "text-[56px]" }: { tu: Tutor; className?: string; letter?: string }) {
  const i = Math.max(0, TUTORS.findIndex((x) => x.id === tu.id));
  if (tu.photo) return <img src={tu.photo} alt={tu.name} className={`flex-none object-cover ${className}`} />;
  return (
    <span aria-hidden="true" className={`relative flex flex-none items-center justify-center overflow-hidden text-[#0f3d40] ${TINT[i % TINT.length]} ${className}`}>
      <span className={`${SERIF} ${letter} leading-none [font-weight:560]`}>{tu.name.replace(/^Kak /, "").charAt(0)}</span>
      <svg viewBox="0 0 120 24" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-[18%] w-full">
        <path d="M0 10 C 15 2 25 2 40 10 S 65 18 80 10 S 105 2 120 10 V24 H0Z" fill="#fff" opacity=".55" />
      </svg>
    </span>
  );
}

export const subjectWord = (w: Words, s: Subject) => ({ maths: w.t("Maths", "Matematika"), english: w.t("English", "Bahasa Inggris"), gat: "GAT", interview: w.t("Interview", "Wawancara") })[s];

export function badgeWord(w: Words, b: Tutor["badges"][number]): string {
  return {
    safety: w.t("Safety trained", "Lulus pelatihan keamanan"),
    interview: w.t("Interview coach", "Pelatih wawancara"),
    fifty: w.t("50+ sessions", "50+ sesi"),
    hundred: w.t("100+ sessions", "100+ sesi"),
    gat: w.t("GAT guide", "Pemandu GAT"),
  }[b];
}

export function packWords(w: Words, id: PackId): { name: string; line: string; within: string } {
  return {
    try1: { name: w.t("Try 1", "Coba 1"), line: w.t("1 session, to see if it suits your child", "1 sesi, untuk melihat apakah cocok"), within: w.t("Use within 2 weeks", "Pakai dalam 2 minggu") },
    pack4: { name: w.t("4 sessions", "4 sesi"), line: w.t("About one a week", "Sekitar satu per minggu"), within: w.t("Use within 1 month", "Pakai dalam 1 bulan") },
    pack8: { name: w.t("8 sessions", "8 sesi"), line: w.t("About one a week, for longer", "Sekitar satu per minggu, lebih lama"), within: w.t("Use within 2 months", "Pakai dalam 2 bulan") },
    pack12: { name: w.t("12 sessions: to test day", "12 sesi: sampai hari tes"), line: w.t("Steady support up to the test", "Pendampingan rutin sampai tes"), within: w.t("Use within 3 months", "Pakai dalam 3 bulan") },
    interview2: { name: w.t("Interview pack: 2", "Paket wawancara: 2"), line: w.t("2 mock interviews with feedback", "2 wawancara latihan dengan masukan"), within: w.t("Use within 1 month", "Pakai dalam 1 bulan") },
    interview3: { name: w.t("Interview pack: 3", "Paket wawancara: 3"), line: w.t("3 mock interviews with feedback", "3 wawancara latihan dengan masukan"), within: w.t("Use within 1 month", "Pakai dalam 1 bulan") },
  }[id];
}

export function Chip({ children, tone = "soft" }: { children: ReactNode; tone?: "soft" | "teal" | "amber" }) {
  /* "amber" (badges, "New", homework counts) is an outlined chip: the brand keeps gold for the route pictures only */
  const c = tone === "teal" ? "bg-[#e6f0ef] text-[#176f77]" : tone === "amber" ? "border border-[#e4e1d8] bg-white text-[#0f3d40]" : "bg-[#f2f0e9] text-[#4e6667]";
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full px-[10px] py-[3px] text-[13px] font-semibold ${c}`}>{children}</span>;
}

/** A sheet over the page (inside the reviewer frame): from the bottom on a phone, a centred box on a computer. */
export function Sheet({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="absolute inset-0 z-20 flex items-end justify-center bg-[#0f3d40]/40 in-[.pv-desk]:items-center" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } }}>
      <div role="dialog" aria-modal="true" aria-label={label}
        className="flex max-h-[90%] w-full flex-col gap-3 overflow-y-auto rounded-t-[20px] bg-white px-5 pt-5 pb-5 font-[Figtree,sans-serif] font-normal text-[#0f3d40] shadow-[0_-8px_30px_rgba(15,61,64,.18)] in-[.pv-desk]:max-w-[540px] in-[.pv-desk]:rounded-[20px] [&_p]:m-0 [&_p]:text-[15px] [&_p]:leading-[1.5] [&_p]:text-[#0f3d40]">
        {children}
      </div>
    </div>
  );
}

export const H3 = "m-0 text-[17px] font-bold leading-[1.3] text-[#0f3d40]";

/** A link-looking line for the meeting link (the preview never opens it). */
export function LinkLine({ provider, link, onOpen, w }: { provider: "meet" | "zoom"; link: string; onOpen: () => void; w: Words }) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-[12px] bg-[#e6f0ef] px-3 py-2">
      <span className="text-[13px] font-bold text-[#0f3d40]">{provider === "meet" ? "Google Meet" : "Zoom"}</span>
      <button type="button" onClick={onOpen} className={`min-w-0 cursor-pointer rounded-[4px] border-0 bg-transparent p-0 text-left text-[14px] font-semibold text-[#176f77] underline underline-offset-2 [overflow-wrap:anywhere] in-[[data-compact]]:min-h-11 ${FOCUS}`}>{link}</button>
      <span className="text-[13px] font-medium text-[#4e6667]">{w.t("Made by NextScholar", "Dibuat oleh NextScholar")}</span>
    </div>
  );
}
