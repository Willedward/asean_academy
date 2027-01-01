"use client";

/* The parent enters a child's link code (William's /parent "Link your child" card), brand look, Bahasa first.
 * One parent, several children: each child shares their own code from Me › Settings. Codes work once, for 24 hours.
 * Target "parent-link" (a last ":en" for English). Rules: billing/pay-rules.ts (checkLinkCode). */
import { useState } from "react";

import type { Lang, Words } from "../parent/parent-data";
import { LINK_CODE_HOURS, type LinkResult } from "../../billing/pay-rules";
import { planStore, usePlan } from "../../billing/plan-store";
import { now as appNow } from "../../lib/dates";
import { B } from "../signup/signup-parts";
import { SeasonFrame } from "../season/season-ui";
import { ContactLine, PreviewNote } from "./billing-parts";

const WHY = (w: Words, r: Exclude<LinkResult, { ok: true }>["why"]) => ({
  empty: w.t("Type your child's code.", "Isi kode anak Anda."),
  format: w.t("Codes look like NS-4F7K-Q2MX. Check the letters and try again.", "Kode bentuknya seperti NS-4F7K-Q2MX. Cek hurufnya, lalu coba lagi."),
  wrong: w.t("We don't know that code. Ask your child to open Settings and share a new one.", "Kode itu tidak kami kenali. Minta anak Anda membuka Pengaturan dan membagikan kode baru."),
  expired: w.t(`That code ran out (codes work for ${LINK_CODE_HOURS} hours). Ask your child for a new one.`, `Kode itu sudah tidak berlaku (kode hanya berlaku ${LINK_CODE_HOURS} jam). Minta kode baru ke anak Anda.`),
  used: w.t("That code was already used. Ask your child for a new one.", "Kode itu sudah dipakai. Minta kode baru ke anak Anda."),
  already: w.t("This child is already linked to your account.", "Anak ini sudah terhubung ke akun Anda."),
})[r];

function LinkForm({ w }: { w: Words }) {
  const s = usePlan();
  const [name, setName] = useState("Rahma Sari"), [code, setCode] = useState("");
  const [res, setRes] = useState<LinkResult | null>(null);
  const rb = "min-h-9 cursor-pointer rounded-full border border-dashed border-[#c87a1e] bg-white px-3 text-[13px] font-semibold text-[#8a5413]";
  const open = s.codes.filter((c) => !c.used);
  return (
    <div className="flex flex-col gap-4">
      <h1 className={B.h1}>{s.linked.length ? w.t("Link another child", "Hubungkan anak lain") : w.t("Link your child", "Hubungkan anak Anda")}</h1>
      <PreviewNote>
        <span className="flex flex-col gap-2">
          <span>For reviewers: make a code as a child would (Me › Settings › Share a code).</span>
          <span className="flex flex-wrap gap-2">
            <button type="button" className={rb} onClick={() => setCode(planStore.shareCode("Sari", appNow()).code)}>Code from Sari (a second child)</button>
            <button type="button" className={rb} onClick={() => setCode(planStore.shareCode("Dimas", appNow()).code)}>Code from Dimas (already linked)</button>
            <button type="button" className={rb} disabled={!open.length} onClick={() => planStore.ageCodes(LINK_CODE_HOURS + 1)}>Make open codes 25 hours old</button>
          </span>
        </span>
      </PreviewNote>
      {s.linked.length > 0 && (
        <section className={B.card} aria-labelledby="pl-kids">
          <h2 className={B.h2} id="pl-kids">{w.t("Your children", "Anak Anda")}</h2>
          <ul className="m-0 flex list-none flex-col gap-1 p-0">{s.linked.map((c) => <li key={c} className="text-[16px] font-semibold">{c}</li>)}</ul>
        </section>
      )}
      <section className={B.card} aria-labelledby="pl-link">
        <h2 className={B.h2} id="pl-link">{w.t("Enter your child's code", "Masukkan kode anak Anda")}</h2>
        <p>{w.t(`On your child's account, open Me, then Settings, then Share a code with your parent. Codes work once, for ${LINK_CODE_HOURS} hours.`, `Di akun anak Anda, buka Saya, lalu Pengaturan, lalu Bagikan kode ke orang tua. Kode hanya bisa dipakai sekali, selama ${LINK_CODE_HOURS} jam.`)}</p>
        <label className={B.fld}>{w.t("Your name", "Nama Anda")}<input className={B.input} maxLength={80} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label className={B.fld}>{w.t("Your child's code", "Kode anak Anda")}<input className={`${B.input} font-mono uppercase`} maxLength={20} placeholder="NS-XXXX-XXXX" autoComplete="off" spellCheck={false} value={code} onChange={(e) => { setCode(e.target.value); setRes(null); }} /></label>
        {res && !res.ok && <p className={B.err} role="alert">{WHY(w, res.why)}</p>}
        {res?.ok && <p className={`${B.soft} font-semibold`} role="status">{w.t(`Linked. You can now see ${res.child}'s progress and pay for their plan.`, `Terhubung. Sekarang Anda bisa melihat kemajuan ${res.child} dan membayar paketnya.`)}</p>}
        <button type="button" className={B.btn} onClick={() => { const r = planStore.link(code, appNow()); setRes(r); if (r.ok) setCode(""); }}>{w.t("Link", "Hubungkan")}</button>
      </section>
      <ContactLine w={w} />
    </div>
  );
}

export function ParentLinkPage({ lang, onClose }: { lang?: Lang; onClose: () => void }) {
  return (
    <SeasonFrame title="Link a child (parent page)" sub="William's /parent link card. One parent, several children." url="nextscholar.id/parent" lang={lang ?? "id"} onClose={onClose}
      tag={(w) => w.t("Parent", "Orang tua")}
      notes={["The child makes the code in Me › Settings › Your parent (target link-code). It works once, for 24 hours, and a new code stops the old one.", "Errors: wrong format, unknown code, used, expired, already linked.", "Linking another child adds them to the list: one parent, several children."]}>
      {(w) => <div className="mx-auto w-full max-w-[640px]"><LinkForm w={w} /></div>}
    </SeasonFrame>
  );
}
