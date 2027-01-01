"use client";

/* The parent's side of "Show my parent" (missing screens row 5): the child tapped "Show my parent" on a locked
 * feature, the parent opens the link and sees which feature, what the plan gives, the price, Pay and Not now.
 * Pay goes to "pay:<plan>" (the pay page another screen draws). Also the list of open requests on the parent home. */
import { useState } from "react";

import { CheckIcon } from "../../components/icons";
import { BP } from "../parent/parent-brand";
import type { Words } from "../parent/parent-data";
import {
  FEATURE, PLAN_GIVES, PLAN_NAME, PRICES, dayText, payTarget, planFor, rp, timeText,
  type Length, type ParentChild, type UnlockRequest,
} from "./parent-home-data";

const nameOf = (c: ParentChild | undefined, w: Words) => c?.display_name ?? w.t("Your child", "Anak Anda");

/** One line per request: "Alya asked for the AI tutor · Sun 8 Nov". */
export function RequestList({ w, reqs, kids, onOpen }: { w: Words; reqs: readonly UnlockRequest[]; kids: readonly ParentChild[]; onOpen: (id: string) => void }) {
  if (!reqs.length) return null;
  return (
    <section className={`${BP.card} border-[#f2d49b]! bg-[#fffaf0]!`} aria-labelledby="ph-requests" data-parent-requests="">
      <h2 className={BP.h2} id="ph-requests">{reqs.length === 1 ? w.t("1 request from your child", "1 permintaan dari anak Anda") : w.t(`${reqs.length} requests from your children`, `${reqs.length} permintaan dari anak Anda`)}</h2>
      <ul className="m-0 flex list-none flex-col p-0">
        {reqs.map((r) => {
          const f = FEATURE[r.feature], name = nameOf(kids.find((k) => k.student_id === r.student_id), w);
          return (
            <li key={r.id} className={`${BP.line} flex flex-wrap items-center gap-x-3 gap-y-1 py-3`}>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <b className="text-[16px] font-semibold leading-[1.35]">{w.t(`${name} asked for ${f.en}`, `${name} minta dibukakan ${f.id}`)}</b>
                <span className="text-[14px] text-[#4e6667]">{dayText(r.sent_at, w)}{r.status === "later" ? w.t(" · You chose not now", " · Anda pilih nanti dulu") : ""}</span>
              </span>
              <button className={BP.btnG} type="button" onClick={() => onOpen(r.id)}>{w.t("See request", "Lihat")}</button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** The request page. */
export function RequestPage({ w, req, child, onPay, onLater, onBack, onHelp }: {
  w: Words; req: UnlockRequest; child: ParentChild | undefined;
  onPay: (target: string) => void; onLater: () => void; onBack: () => void; onHelp: () => void;
}) {
  const [length, setLength] = useState<Length>("monthly");
  const f = FEATURE[req.feature], plan = planFor(req.feature), name = nameOf(child, w);
  const price = PRICES[plan][length];
  const lengths: [Length, string, string][] = [
    ["monthly", w.t("One month", "Satu bulan"), w.t(`${rp(PRICES[plan].monthly)}. Nothing renews by itself.`, `${rp(PRICES[plan].monthly)}. Tidak diperpanjang otomatis.`)],
    ["until_test", w.t("Until the April test", "Sampai tes April"), w.t(`${rp(PRICES[plan].until_test)}, paid once`, `${rp(PRICES[plan].until_test)}, sekali bayar`)],
  ];
  return (
    <main className="mx-auto box-border flex w-full max-w-[620px] flex-col gap-4 px-4 py-6 in-[.pv-desk]:py-9" data-parent-request={req.id}>
      <button className={`${BP.link} self-start`} type="button" onClick={onBack}>{w.t("‹ Back to your home", "‹ Kembali ke beranda")}</button>
      <header className="flex flex-col gap-2">
        <span className={BP.eye}>{w.t(`From ${name}'s app · ${dayText(req.sent_at, w)}, ${timeText(req.sent_at, "en")} WIB`, `Dari aplikasi ${name} · ${dayText(req.sent_at, w)}, ${timeText(req.sent_at, "id")} WIB`)}</span>
        <h1 className={BP.h1}>{w.t(`${name} would like ${f.en}`, `${name} ingin pakai ${f.id}`)}</h1>
        <p className="m-0 text-[16px] leading-[1.55]">{w.lang === "id" ? f.lineId : f.lineEn}</p>
      </header>

      {req.status === "later" && <p className={BP.soft} role="status">{w.t("You chose not now earlier. You can still turn it on here.", "Sebelumnya Anda pilih nanti dulu. Anda tetap bisa membukanya di sini.")}</p>}

      <section className={BP.card} aria-labelledby="ph-plan">
        <span className={BP.sub}>{w.t("Comes with", "Termasuk di paket")}</span>
        <h2 className={BP.h2} id="ph-plan">{PLAN_NAME[plan]}</h2>
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0 text-[15px] leading-[1.45]">
          {PLAN_GIVES[plan].map(([en, id]) => <li key={en} className="flex items-start gap-2"><span className="mt-[2px] text-[#1b7f88]" aria-hidden="true"><CheckIcon /></span>{w.t(en, id)}</li>)}
        </ul>
        <div role="radiogroup" aria-label={w.t("How long", "Berapa lama")} className="mt-1 grid grid-cols-1 gap-2 in-[.pv-desk]:grid-cols-2">
          {lengths.map(([k, label, note]) => (
            <button key={k} type="button" role="radio" aria-checked={length === k} className={BP.pick} onClick={() => setLength(k)}>
              <b>{label}</b><small>{note}</small>
            </button>
          ))}
        </div>
        <p className={BP.fine}>{w.t("Pay by QRIS or bank transfer. One plan covers one child.", "Bayar lewat QRIS atau transfer bank. Satu paket untuk satu anak.")}</p>
        <div className={BP.row}>
          <button className={BP.btn} type="button" onClick={() => onPay(payTarget(plan, length))} data-pay={payTarget(plan, length)}>{w.t(`Pay ${rp(price)}`, `Bayar ${rp(price)}`)}</button>
          <button className={BP.btnG} type="button" onClick={onLater}>{w.t("Not now", "Nanti dulu")}</button>
        </div>
      </section>

      <section className={BP.soft}>
        <p><b>{w.t("If you choose not now", "Kalau Anda pilih nanti dulu")}</b></p>
        <p>{w.t(`${name} keeps the free plan: lesson 1 of every island, hints on every question and 5 worked solutions a week. Nothing is charged.`, `${name} tetap bisa pakai paket gratis: pelajaran 1 di setiap pulau, petunjuk di setiap soal, dan 5 pembahasan soal per minggu. Tidak ada biaya apa pun.`)}</p>
      </section>
      <p className={BP.fine}>
        {w.t("Questions before you pay? ", "Ada pertanyaan sebelum bayar? ")}
        <button className={`${BP.link} text-[13px]!`} type="button" onClick={onHelp}>{w.t("Talk to us", "Hubungi kami")}</button>
      </p>
    </main>
  );
}
