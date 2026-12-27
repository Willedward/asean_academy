"use client";

/* The pieces both help pages share (23 Dec 2026), in two looks: "brand" (parents, calm website look) and "study"
 * (the student's calm study pages). Common questions as native <details> (keyboard and screen readers for free),
 * the WhatsApp block, the report form and "what happens next". */
import { useId, useState } from "react";

import { FOCUS, btn } from "../../components/brand-ui";
import { kb } from "../learn-ui";
import { BP } from "../parent/parent-brand";
import { S } from "../after-mock/study-page";
import { NEXT_STEPS, REPORT_KINDS, type Faq, type Pair, type ReportKind } from "./support-copy";
import { REPLY_HOURS, WHATSAPP_NUMBER, isPlaceholder, reportRef, waHref } from "./support-config";

export type Look = "brand" | "study";
export type T = (p: Pair) => string;

const L = {
  brand: { card: BP.card, soft: BP.soft, h2: "m-0 text-[22px] font-bold leading-[1.25] tracking-[-0.01em] text-[#0f3d40]", text: "m-0 text-[15px] leading-[1.55] text-[#0f3d40]", small: BP.fine, main: `${btn("main")} self-start`, ghost: `${btn("secondary")} self-start`, link: BP.link, input: BP.input },
  study: { card: S.card, soft: "flex flex-col gap-2 rounded-[16px] bg-[#f3f1ea] px-4 py-3", h2: S.h2, text: S.text, small: S.small, main: kb("s", false, "self-start"), ghost: kb("g", false, "self-start"), link: `min-h-11 cursor-pointer self-start bg-transparent p-0 text-left text-[15px] font-bold text-[#176f77] underline underline-offset-3 ${FOCUS}`, input: `box-border w-full rounded-[12px] border-2 border-[#d9d3c3] bg-white px-3 py-[10px] text-[16px] font-medium text-[#0f3d40] placeholder:text-[#7f9292] ${FOCUS}` },
} as const;
export const lookOf = (look: Look) => L[look];

/** The 8 common questions. */
export function Faqs({ items, t, look, onGo, title }: { items: readonly Faq[]; t: T; look: Look; onGo: (target: string) => void; title: string }) {
  const c = L[look];
  return (
    <section className={c.card} aria-labelledby="help-faq">
      <h2 id="help-faq" className={c.h2}>{title}</h2>
      <div className="flex flex-col">
        {items.map((f) => (
          <details key={f.q[0]} className="group border-t border-[#e4e1d8] first:border-t-0">
            <summary className={`flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-[8px] py-3 text-[16px] font-semibold leading-[1.35] text-[#0f3d40] [&::-webkit-details-marker]:hidden ${FOCUS}`}>
              <span>{t(f.q)}</span>
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden className="flex-none transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none"><path d="M6 9 L12 15 L18 9" fill="none" stroke="#176f77" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </summary>
            <div className="flex flex-col items-start gap-2 pb-4 pr-6">
              <p className={c.text}>{t(f.a)}</p>
              {f.go && <button type="button" className={c.link} onClick={() => onGo(f.go!.target)}>{t(f.go.label)}</button>}
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}

/** Reply hours, as a small list. */
export function Hours({ t, look }: { t: T; look: Look }) {
  const c = L[look];
  return (
    <div className={c.soft}>
      <b className="text-[15px] font-semibold text-[#0f3d40]">{t(["When we reply", "Kapan kami membalas"])}</b>
      <p className={c.text}>{t(REPLY_HOURS.days)}, {t(REPLY_HOURS.hours)}.</p>
      <p className={c.small}>{t(REPLY_HOURS.wait)} {t(REPLY_HOURS.off)}</p>
    </div>
  );
}

/** The WhatsApp button. While the number is a placeholder it opens nothing and says so. */
export function WhatsAppButton({ t, look, text, wide }: { t: T; look: Look; text: string; wide?: boolean }) {
  const c = L[look], href = waHref(text), [said, setSaid] = useState(false);
  const label = t(["WhatsApp a founder", "WhatsApp salah satu pendiri"]);
  const cls = `${c.main} ${wide ? "w-full self-stretch" : ""}`;
  if (href) return <a className={cls} href={href} target="_blank" rel="noreferrer">{label}<span className="sr-only"> {t(["(opens WhatsApp)", "(membuka WhatsApp)"])}</span></a>;
  return (
    <div className="flex flex-col gap-2">
      <button type="button" className={cls} onClick={() => setSaid(true)}>{label}</button>
      <p className={c.small} role="status">{said ? t(["Preview: the number isn't set yet, so nothing opens. It goes in support-config.ts.", "Pratinjau: nomornya belum diisi, jadi belum bisa dibuka. Nomornya diisi di support-config.ts."]) : ""}</p>
    </div>
  );
}

/** The number as text, so a parent can save it. Shows the placeholder as it is until it is filled in. */
export function NumberLine({ t, look }: { t: T; look: Look }) {
  const c = L[look], ph = isPlaceholder(WHATSAPP_NUMBER);
  return <p className={c.small}>{t(["WhatsApp number: ", "Nomor WhatsApp: "])}<b className={`font-semibold ${ph ? "rounded-[4px] bg-[#fdf0d5] px-1 text-[#7a4b00]" : "text-[#0f3d40]"}`}>{WHATSAPP_NUMBER}</b></p>;
}

/** What happens after you write. */
export function NextSteps({ t, look, title }: { t: T; look: Look; title?: string }) {
  const c = L[look];
  return (
    <section className={c.card} aria-labelledby="help-next">
      <h2 id="help-next" className={c.h2}>{title ?? t(["What happens after you write", "Setelah Anda menghubungi kami"])}</h2>
      <ol className="m-0 flex list-none flex-col gap-3 p-0">
        {NEXT_STEPS.map((s, i) => (
          <li key={s.h[0]} className="flex items-start gap-3">
            <span className="flex size-8 flex-none items-center justify-center rounded-full bg-[#e6f0ef] text-[15px] font-bold text-[#176f77]" aria-hidden>{i + 1}</span>
            <div className="flex min-w-0 flex-col gap-[2px]"><b className="text-[16px] font-semibold leading-[1.35] text-[#0f3d40]">{t(s.h)}</b><p className={c.small}>{t(s.p)}</p></div>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Report a problem: pick a kind, say what happened, send. In the preview nothing is sent anywhere. */
export function ReportForm({ t, look, kinds, start, intro, example }: { t: T; look: Look; kinds: readonly ReportKind[]; start?: ReportKind; intro?: Pair; example?: Pair }) {
  const c = L[look], id = useId();
  const [kind, setKind] = useState<ReportKind | null>(start ?? null), [text, setText] = useState(""), [tried, setTried] = useState(false), [sent, setSent] = useState<string | null>(null);
  const short = text.trim().length < 10;
  const send = () => { setTried(true); if (!kind || short) return; setSent(reportRef(Date.now())); };
  if (sent) return (
    <section className={c.card} aria-labelledby={`${id}-sent`} role="status">
      <h2 id={`${id}-sent`} className={c.h2}>{t(["Thanks. We have your message.", "Terima kasih. Pesan Anda sudah kami terima."])}</h2>
      <p className={c.text}>{t(["Your reference: ", "Nomor laporan: "])}<b className="font-bold tabular-nums">{sent}</b></p>
      <p className={c.small}>{t(REPLY_HOURS.wait)}</p>
      <button type="button" className={c.ghost} onClick={() => { setSent(null); setText(""); setKind(start ?? null); setTried(false); }}>{t(["Write another", "Tulis pesan lain"])}</button>
    </section>
  );
  return (
    <section className={c.card} aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} className={c.h2}>{t(["Report a problem", "Laporkan masalah"])}</h2>
      <p className={c.small}>{t(intro ?? ["For anything that's broken, a payment, or signing in. It reaches the same founders as WhatsApp.", "Untuk hal yang tidak berfungsi, pembayaran, atau masalah masuk akun. Pesan ini sampai ke para pendiri, sama seperti WhatsApp."])}</p>
      <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0">
        <legend className="mb-2 p-0 text-[15px] font-semibold text-[#0f3d40]">{t(["What is it about?", "Tentang apa?"])}</legend>
        <div className="flex flex-wrap gap-2">
          {kinds.map((k) => (
            <label key={k} className={`relative flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-[15px] font-semibold transition-colors motion-reduce:transition-none has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-[#0f3d40] ${kind === k ? "border-[#0f3d40] bg-[#0f3d40] text-white" : "border-[#c9cfc9] bg-white text-[#0f3d40] hover:border-[#1b7f88]"}`}>
              <input type="radio" name={`${id}-kind`} checked={kind === k} onChange={() => setKind(k)} className="absolute inset-0 m-0 cursor-pointer opacity-0" />{t(REPORT_KINDS[k])}
            </label>
          ))}
        </div>
        {tried && !kind && <p className={BP.err}>{t(["Pick one, so it reaches the right person.", "Pilih salah satu, supaya sampai ke orang yang tepat."])}</p>}
      </fieldset>
      <label className="flex flex-col gap-1 text-[15px] font-semibold text-[#0f3d40]" htmlFor={`${id}-text`}>{t(["What happened?", "Apa yang terjadi?"])}</label>
      <textarea id={`${id}-text`} rows={4} value={text} onChange={(e) => setText(e.target.value)} aria-invalid={tried && short} aria-describedby={`${id}-hint`}
        className={`${c.input} min-h-[110px] resize-y`} placeholder={t(example ?? ["For example: I paid by QRIS at 7pm and the page still says not paid.", "Contoh: Saya bayar pakai QRIS jam 7 malam, tapi halamannya masih bilang belum dibayar."])} />
      <p id={`${id}-hint`} className={tried && short ? BP.err : c.small}>{tried && short ? t(["Write a little more, at least a sentence.", "Tulis sedikit lebih banyak, minimal satu kalimat."]) : t(["Which page, what you tapped, and what you saw. Please don't type passwords.", "Halaman mana, apa yang Anda tekan, dan apa yang muncul. Mohon jangan menulis kata sandi."])}</p>
      <button type="button" className={c.main} onClick={send}>{t(["Send", "Kirim"])}</button>
    </section>
  );
}
