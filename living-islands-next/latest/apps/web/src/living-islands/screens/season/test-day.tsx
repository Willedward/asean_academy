"use client";

/* The test-day kit (phase 43): nextscholar.id/parent/test-day, EN / ID, for the family to read together. MOE's facts
 * (order, lengths, calculators, uniform) are kept apart from our own advice. The packing ticks are for this visit only. */
import { useState } from "react";

import { MOE, dayText } from "../application/application-rules";
import type { Lang, Words } from "../parent/parent-data";
import { DAY_ORDER, MOE_TESTS, PACK, type PackId } from "./season-rules";
import { B, FOCUS, H1, H2, LEAD, MUTED, Out, Rows, SeasonFrame } from "./season-ui";

const packWords = (w: Words): Record<PackId, string> => ({
  email: w.t("MOE's confirmation email, printed", "Email konfirmasi dari MOE, dicetak"),
  id: w.t("The ID the email asks for", "Kartu identitas yang diminta di email"),
  pens: w.t("Two pens, two pencils, an eraser, a ruler", "Dua pulpen, dua pensil, penghapus, penggaris"),
  calc: w.t("A simple scientific calculator with a fresh battery", "Kalkulator ilmiah sederhana dengan baterai baru"),
  food: w.t("Water, lunch and a snack you know", "Air minum, makan siang, dan camilan yang biasa dimakan"),
  jacket: w.t("A light jacket, in case the room is cold", "Jaket tipis, kalau ruangannya dingin"),
  map: w.t("The address, and a second way to get there", "Alamat, dan cara kedua untuk ke sana"),
});
const orderWords = (w: Words) => ({
  maths: [w.t("Maths", "Matematika"), w.t("2 hours", "2 jam")], lunch: [w.t("Lunch", "Makan siang"), ""], english: [w.t("English", "Bahasa Inggris"), w.t("1 hour 20 minutes", "1 jam 20 menit")],
  break: [w.t("Break", "Istirahat"), w.t("30 minutes", "30 menit")], gat: [w.t("General Ability Test", "Tes kemampuan umum"), w.t("MOE doesn't say how long", "MOE tidak menyebut lamanya")],
}) as Record<(typeof DAY_ORDER)[number]["id"], [string, string]>;

const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);
/** One A4 page, printed from a hidden frame so the app around it stays out. Returns false when the browser refuses. */
function printCard(w: Words): boolean {
  try {
    const o = orderWords(w), p = packWords(w), f = document.createElement("iframe");
    f.style.cssText = "position:fixed;width:0;height:0;border:0"; f.setAttribute("aria-hidden", "true");
    document.body.appendChild(f);
    const doc = f.contentDocument!, win = f.contentWindow!;
    doc.body.innerHTML = `<style>body{font:15px/1.5 system-ui,sans-serif;color:#0f3d40;margin:24px}h1{font-size:26px}h2{font-size:18px;margin:22px 0 6px}li{margin:5px 0}ul{list-style:none;padding:0}ul li:before{content:"\\2610  "}</style><h1>${esc(w.t("Test day", "Hari tes"))}</h1><h2>${esc(w.t("Order of the day", "Urutan hari itu"))}</h2><ol>${DAY_ORDER.map((x) => `<li>${esc(o[x.id].filter(Boolean).join(", "))}</li>`).join("")}</ol><h2>${esc(w.t("Pack", "Bawa"))}</h2><ul>${PACK.map((x) => `<li>${esc(p[x])}</li>`).join("")}</ul><h2>${esc(w.t("If your mind goes blank", "Jika tiba-tiba blank"))}</h2><ol>${freeze(w).map((x) => `<li>${esc(x)}</li>`).join("")}</ol><p>${esc(w.t("Follow MOE's email if it says something different.", "Ikuti email MOE jika isinya berbeda."))}</p>`;
    win.focus(); win.print();
    setTimeout(() => f.remove(), 60000);
    return true;
  } catch { return false; }
}
const freeze = (w: Words) => [
  w.t("Put the pen down. Breathe out slowly, three times.", "Letakkan pulpen. Buang napas pelan-pelan, tiga kali."),
  w.t("Skip the question and mark it.", "Lewati soal itu dan beri tanda."),
  w.t("Do one you know, to get moving again.", "Kerjakan satu soal yang kamu bisa, supaya lancar lagi."),
  w.t("Come back to the marked one at the end.", "Kembali ke soal yang ditandai di akhir."),
];

export function TestDay({ lang, onClose, onBack }: { lang?: Lang; onClose: () => void; onBack: () => void }) {
  const [got, setGot] = useState<PackId[]>([]);
  const [failed, setFailed] = useState(false);
  return (
    <SeasonFrame title="Test-day kit (family)" sub="For the parent and child to read together. EN / ID." url="nextscholar.id/parent/test-day" lang={lang} onClose={onClose}
      tag={(w) => w.t("Test day", "Hari tes")}
      notes={["The order, the lengths and the calculator rules are MOE's. The packing list and the advice are ours.", "Calculators: MOE's page allows them. Alvaro still wants to check with the recent scholar (G47).", "Print opens the browser's print window with one page. It may be blocked inside this preview."]}>
      {(w) => {
        const o = orderWords(w), p = packWords(w);
        return (
          <>
            <div className="flex flex-col gap-3">
              <button type="button" className={`${B.link} self-start`} onClick={onBack}>{w.t("‹ Application", "‹ Pendaftaran")}</button>
              <h1 className={H1}>{w.t("Test day, with no surprises", "Hari tes tanpa kejutan")}</h1>
              <p className={LEAD}>{w.t(`MOE plans the tests for ${dayText(MOE.test1, "en", true)} and ${dayText(MOE.test2, "en", true)} 2027. Your child's day, time and place are in MOE's email, and the email always wins over this page.`, `MOE merencanakan tes pada ${dayText(MOE.test1, "id", true)} dan ${dayText(MOE.test2, "id", true)} 2027. Hari, jam, dan tempat anak Anda ada di email MOE, dan email itu selalu lebih benar daripada halaman ini.`)}</p>
            </div>
            <section className="flex flex-col gap-5 rounded-[24px] bg-[#e6f0ef] p-5 in-[.pv-desk]:p-8">
              <h2 className={H2}>{w.t("All in one day, in this order", "Semua dalam satu hari, dengan urutan ini")}</h2>
              <ol className="m-0 flex list-none flex-col gap-2 p-0 in-[.pv-desk]:grid in-[.pv-desk]:grid-cols-[1.4fr_.8fr_1.2fr_.8fr_1.4fr]">
                {DAY_ORDER.map(({ id }) => {
                  const rest = id === "lunch" || id === "break";
                  return <li key={id} className={`flex items-baseline justify-between gap-3 rounded-[16px] px-4 py-3 in-[.pv-desk]:min-h-[92px] in-[.pv-desk]:flex-col in-[.pv-desk]:justify-between ${rest ? "border border-dashed border-[#a9c4c1]" : "bg-white"}`}><b className={`text-[16px] leading-[1.25] ${rest ? "font-medium" : "font-bold"}`}>{o[id][0]}</b><span className={`text-right text-[14px] leading-[1.35] in-[.pv-desk]:text-left ${MUTED}`}>{o[id][1]}</span></li>;
                })}
              </ol>
              <p className={`m-0 text-[14px] ${MUTED}`}>{w.t("From MOE's answers about the selection tests.", "Dari jawaban MOE tentang tes seleksi.")} <Out w={w} href={MOE_TESTS}>{w.t("Read them", "Baca di sini")}</Out></p>
            </section>
            <div className="grid grid-cols-1 items-start gap-6 in-[.pv-desk]:grid-cols-2 in-[.pv-desk]:gap-8">
              <section className={B.card}>
                <div className="flex items-baseline justify-between gap-3"><h2 className={B.h2}>{w.t("Pack the night before", "Siapkan malam sebelumnya")}</h2><span role="status" className={`text-[14px] font-semibold tabular-nums ${MUTED}`}>{got.length}/{PACK.length}</span></div>
                <ul className="m-0 flex list-none flex-col p-0">
                  {PACK.map((id) => <li key={id} className="border-t border-[#e4e1d8] first:border-t-0"><label className="flex min-h-12 cursor-pointer items-center gap-3 py-2 text-[16px] leading-[1.4]"><input type="checkbox" checked={got.includes(id)} onChange={() => setGot((g) => (g.includes(id) ? g.filter((x) => x !== id) : [...g, id]))} className={`size-5 flex-none cursor-pointer accent-[#1b7f88] ${FOCUS}`} />{p[id]}</label></li>)}
                </ul>
                <button type="button" className={B.btnG} onClick={() => setFailed(!printCard(w))}>{w.t("Print this on one page", "Cetak dalam satu halaman")}</button>
                {failed && <p role="alert" className={B.err}>{w.t("Your browser blocked printing. Take a screenshot instead.", "Browser memblokir pencetakan. Ambil tangkapan layar saja.")}</p>}
              </section>
              <div className="flex flex-col gap-6">
                <section className={B.card}>
                  <h2 className={B.h2}>{w.t("Calculators in Maths", "Kalkulator di tes Matematika")}</h2>
                  <p>{w.t("MOE allows a calculator. It doesn't allow:", "MOE mengizinkan kalkulator. Yang tidak boleh:")}</p>
                  <ul className={`m-0 flex list-disc flex-col gap-1 pl-5 text-[15px] leading-[1.5] ${MUTED}`}>
                    <li>{w.t("graphing, financial or other programmable calculators", "kalkulator grafik, finansial, atau yang bisa diprogram")}</li><li>{w.t("calculators that can talk to another device", "kalkulator yang bisa terhubung ke perangkat lain")}</li><li>{w.t("calculators that store words", "kalkulator yang bisa menyimpan kata")}</li>
                  </ul>
                  <p>{w.t("Practise with the same one you'll bring.", "Berlatihlah dengan kalkulator yang akan dibawa.")}</p>
                </section>
                <section className="flex flex-col gap-3 rounded-[20px] bg-[#0f3d40] p-5 text-[#fffaf0] in-[.pv-desk]:p-6">
                  <h2 className="m-0 text-[20px] font-bold">{w.t("If your mind goes blank", "Jika tiba-tiba blank")}</h2>
                  <ol className="m-0 flex list-decimal flex-col gap-2 pl-5 text-[16px] leading-[1.45]">{freeze(w).map((x) => <li key={x}>{x}</li>)}</ol>
                </section>
              </div>
            </div>
            <section className="flex flex-col gap-3">
              <h2 className={H2}>{w.t("For parents", "Untuk orang tua")}</h2>
              <Rows rows={[
                [w.t("The week before", "Seminggu sebelumnya"), w.t("Confirm in MOE's portal that your child will come. Book travel you can cancel, because the city can change.", "Konfirmasi kehadiran di portal MOE. Pesan perjalanan yang bisa dibatalkan, karena kotanya bisa berubah.")],
                [w.t("The day before", "Sehari sebelumnya"), w.t("No new topics. Find the building together, eat early, and sleep at the usual time.", "Jangan belajar topik baru. Cari gedungnya bersama, makan lebih awal, dan tidur di jam biasa.")],
                [w.t("That morning", "Pagi harinya"), w.t("A breakfast your child knows. School uniform is fine. Leave early enough for one thing to go wrong.", "Sarapan yang biasa dimakan. Seragam sekolah boleh. Berangkat cukup awal, untuk jaga-jaga.")],
                [w.t("When it's over", "Setelah selesai"), w.t("Ask if they're hungry before you ask how it went.", "Tanyakan apakah lapar, sebelum bertanya bagaimana tesnya.")],
              ]} />
            </section>
          </>
        );
      }}
    </SeasonFrame>
  );
}
