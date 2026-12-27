"use client";

/* The pay page, as William's /pay (components/payments/pay-form.tsx), in our brand look, Bahasa first.
 *   1 Choose a plan   2 Pay: QRIS or bank transfer (staff choose one), the exact amount with its 3-digit code,
 *   "Paying from outside Indonesia?"   3 Who it's for: the child's email twice, the parent's name and WhatsApp, the
 *   parent agreement (birth month, the privacy box, the AI tutor box), the screenshot, "I've paid".
 * Public, no sign-in. The preview takes no payment and sends nothing: the screenshot stays on this device. */
import { useMemo, useState } from "react";

import type { Lang, Words } from "../parent/parent-data";
import { CONTACT_EMAIL, MIN_AGE, SCREENSHOT_KEEP_DAYS, TIER_NAME, payProblems, priceOf, sampleCode, withCode, type PayProblem, type Tier, type Length } from "../../billing/pay-rules";
import { planStore, type Payment } from "../../billing/plan-store";
import { B } from "../signup/signup-parts";
import { SeasonFrame } from "../season/season-ui";
import { ContactLine, Overseas, PayInstructions, PlanPicker, PreviewNote, ScreenshotPick, planLabel, type Choice } from "./billing-parts";

const PROBLEM = (w: Words, p: PayProblem) => ({
  email: w.t("Type your child's email.", "Isi email anak Anda."),
  emailMatch: w.t("The two email addresses do not match.", "Kedua email tidak sama."),
  name: w.t("Type your name.", "Isi nama Anda."),
  whatsapp: w.t("Type your WhatsApp number.", "Isi nomor WhatsApp Anda."),
  birth: w.t("Choose your child's birth month.", "Pilih bulan lahir anak Anda."),
  age: w.t(`Students must be at least ${MIN_AGE}.`, `Siswa minimal berusia ${MIN_AGE} tahun.`),
  privacy: w.t("Tick the privacy box.", "Centang kotak privasi."),
  tutor: w.t("Tick the AI tutor box.", "Centang kotak tutor AI."),
  screenshot: w.t("Add the screenshot of your payment.", "Tambahkan screenshot bukti bayar Anda."),
})[p];

export function PayView({ w, today, initial, method: staffMethod, open = true, onDone }: {
  w: Words; today: Date; initial?: Choice | null;
  /** How staff set payments up in Admin: the QRIS image, or a bank account. */
  method: "qris" | "bank_transfer";
  /** false: "Payments aren't open yet" (no QRIS image or plan on sale). */
  open?: boolean;
  onDone: (p: Payment) => void;
}) {
  const [choice, setChoice] = useState<Choice | null>(initial ?? null);
  const [overseas, setOverseas] = useState(false);
  const [f, setF] = useState({ childEmail: "", childEmail2: "", parentName: "", whatsapp: "", parentEmail: "", birthMonth: "", privacy: false, tutor: false });
  const [shot, setShot] = useState(false);
  const [tried, setTried] = useState(false);
  const code = useMemo(() => (choice ? sampleCode(`${choice.tier}-${choice.length}-${today.getTime()}`) : 0), [choice, today]);
  const amount = choice ? withCode(priceOf(choice.tier, choice.length), code) : 0;
  const problems = payProblems({ ...f, screenshot: shot }, today);
  /* the age is checked before the QRIS shows (audit: under-12s were refused only after paying). The age rule
   * itself (12) waits on a founder decision. */
  const tooYoung = problems.includes("age"), ready = !!choice && !!f.birthMonth && !problems.includes("birth") && !tooYoung;
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((x) => ({ ...x, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));
  const submit = () => {
    setTried(true);
    if (!choice || problems.length) return;
    onDone(planStore.submit({ tier: choice.tier, length: choice.length, method: overseas ? "overseas_transfer" : staffMethod, code, childEmail: f.childEmail.trim(), parentName: f.parentName.trim() }, today));
  };
  const box = "flex items-start gap-3 text-[15px] leading-[1.45]";
  if (!open) return (
    <section className={B.card}>
      <h1 className={B.h1}>{w.t("Payments aren't open yet", "Pembayaran belum dibuka")}</h1>
      <p>{w.t(`We will tell you when you can subscribe. Questions: ${CONTACT_EMAIL}`, `Kami kabari kalau sudah bisa berlangganan. Pertanyaan: ${CONTACT_EMAIL}`)}</p>
    </section>
  );
  return (
    <div className="flex flex-col gap-4">
      <h1 className={B.h1}>{w.t("Subscribe to NextScholar", "Berlangganan NextScholar")}</h1>
      <PreviewNote>{w.t("Preview: no payment is taken and nothing is sent. Your screenshot stays on this device.", "Pratinjau: tidak ada pembayaran dan tidak ada yang dikirim. Screenshot Anda tetap di perangkat ini.")}</PreviewNote>

      <section className={B.card} aria-labelledby="pay-1">
        <h2 className={B.h2} id="pay-1">{w.t("1. Choose a plan", "1. Pilih paket")}</h2>
        <PlanPicker w={w} choice={choice} onPick={setChoice} />
        <p className={B.fine}>{w.t("Already paying for Practice? Open the status link from your first payment to upgrade. You pay only the difference, and the end date stays the same.", "Sudah bayar Practice? Buka link status dari pembayaran pertama Anda untuk upgrade. Anda cukup bayar selisihnya, dan tanggal berakhirnya tetap sama.")}</p>
        {tried && !choice && <p className={B.err} role="alert">{w.t("Choose a plan first.", "Pilih paket dulu.")}</p>}
        <label className={B.fld}>{w.t("Your child's birth month", "Bulan lahir anak Anda")}
          <input className={B.input} type="month" placeholder="2013-05" value={f.birthMonth} onChange={set("birthMonth")} />
        </label>
        {tooYoung && <p className={B.err} role="alert">{w.t(`Students must be at least ${MIN_AGE}, so we can't take a payment for this child yet. Nothing has been paid.`, `Siswa minimal berusia ${MIN_AGE} tahun, jadi pembayaran untuk anak ini belum bisa diterima. Belum ada yang dibayar.`)}</p>}
      </section>

      {ready && choice && (
        <section className={B.card} aria-labelledby="pay-2">
          <h2 className={B.h2} id="pay-2">{staffMethod === "bank_transfer" ? w.t("2. Pay by bank transfer", "2. Bayar dengan transfer bank") : w.t("2. Pay with QRIS", "2. Bayar dengan QRIS")}</h2>
          <p className="font-semibold">{planLabel(w, choice.tier, choice.length)}</p>
          <PayInstructions w={w} method={staffMethod} amount={amount} />
          <Overseas w={w} amount={amount} on={overseas} setOn={setOverseas} />
        </section>
      )}

      {ready && (
        <section className={B.card} aria-labelledby="pay-3">
          <h2 className={B.h2} id="pay-3">{w.t("3. Tell us who it's for", "3. Untuk siapa paket ini")}</h2>
          <label className={B.fld}>{w.t("Your child's email (the Google account they will sign in with)", "Email anak Anda (akun Google yang dipakai untuk masuk)")}
            <input className={B.input} type="email" inputMode="email" autoCapitalize="none" autoComplete="off" maxLength={320} value={f.childEmail} onChange={set("childEmail")} />
          </label>
          <label className={B.fld}>{w.t("Type your child's email again", "Ketik ulang email anak Anda")}
            <input className={B.input} type="email" inputMode="email" autoCapitalize="none" autoComplete="off" maxLength={320} value={f.childEmail2} onChange={set("childEmail2")} />
          </label>
          <label className={B.fld}>{w.t("Your name", "Nama Anda")}<input className={B.input} autoComplete="name" maxLength={80} value={f.parentName} onChange={set("parentName")} /></label>
          <label className={B.fld}>{w.t("Your WhatsApp number", "Nomor WhatsApp Anda")}<input className={B.input} type="tel" inputMode="tel" autoComplete="tel" maxLength={24} placeholder="+6281234567890" value={f.whatsapp} onChange={set("whatsapp")} /></label>
          <label className={B.fld}>{w.t("Your email (optional)", "Email Anda (opsional)")}
            <input className={B.input} type="email" inputMode="email" autoCapitalize="none" autoComplete="email" maxLength={320} value={f.parentEmail} onChange={set("parentEmail")} />
          </label>
          <fieldset className="m-0 flex flex-col gap-3 rounded-[16px] border border-[#e4e1d8] p-4">
            <legend className="px-1 text-[15px] font-bold">{w.t("Parent agreement", "Persetujuan orang tua")}</legend>
            <p>{w.t("I am the parent or legal guardian of this child.", "Saya orang tua atau wali sah dari anak ini.")}</p>
            <label className={box}>
              <input type="checkbox" className="mt-1 size-5 flex-none" checked={f.privacy} onChange={set("privacy")} />
              <span>{w.t("I have read the privacy notice, and I agree that my child may use the NextScholar beta and that NextScholar may use their data as described.", "Saya sudah membaca pemberitahuan privasi, dan saya setuju anak saya memakai NextScholar versi beta serta NextScholar memakai datanya sesuai penjelasan tersebut.")}</span>
            </label>
            <label className={box}>
              <input type="checkbox" className="mt-1 size-5 flex-none" checked={f.tutor} onChange={set("tutor")} />
              <span>{w.t("I understand that the beta includes an AI tutor, that it can make mistakes, and that my child's messages to it are sent to Google (Gemini).", "Saya paham bahwa versi beta ini punya tutor AI, tutor AI bisa keliru, dan pesan anak saya ke tutor AI dikirim ke Google (Gemini).")}</span>
            </label>
            <p className={B.fine}>{w.t(`Students must be at least ${MIN_AGE}.`, `Siswa minimal berusia ${MIN_AGE} tahun.`)}</p>
          </fieldset>
          <ScreenshotPick w={w} label={w.t("Screenshot or receipt of your payment (JPEG, PNG or WebP, up to 2 MB)", "Screenshot atau bukti bayar (JPEG, PNG, atau WebP, maks. 2 MB)")} onFile={setShot} />
          {tried && problems.length > 0 && (
            <div className={B.err} role="alert">
              <b>{w.t("Before you send:", "Sebelum dikirim:")}</b>
              <ul className="m-0 mt-1 pl-5">{problems.map((p) => <li key={p}>{PROBLEM(w, p)}</li>)}</ul>
            </div>
          )}
          <button type="button" className={B.btnWide} onClick={submit}>{w.t("I've paid", "Saya sudah bayar")}</button>
          <p className={B.fine}>{w.t(`Only the NextScholar team sees your screenshot. We delete it ${SCREENSHOT_KEEP_DAYS} days after we check it. Payments can't be refunded.`, `Hanya tim NextScholar yang melihat screenshot Anda. Kami hapus ${SCREENSHOT_KEEP_DAYS} hari setelah dicek. Pembayaran tidak bisa dikembalikan.`)}</p>
        </section>
      )}
      <ContactLine w={w} />
    </div>
  );
}

/** "practice_tutor-monthly" to a choice. */
export function choiceFrom(arg?: string): Choice | null {
  const m = /^(practice|practice_tutor)-(monthly|until_test)$/.exec(arg ?? "");
  return m ? { tier: m[1] as Tier, length: m[2] as Length } : null;
}

/** The public pay page (targets "pay", "pay:practice-monthly", "pay:bank", "pay:closed"; a last ":en" for English). */
export function PayPage({ arg, lang, today, onClose, onAction }: { arg?: string; lang?: Lang; today: Date; onClose: () => void; onAction: (t: string) => string | void }) {
  const bank = arg === "bank", closed = arg === "closed";
  const choice = choiceFrom(arg);
  return (
    <SeasonFrame title="Pay (public page)" sub="William's manual QRIS or bank transfer. Bahasa first." url={`nextscholar.id/pay${choice ? `?plan=${choice.tier}&length=${choice.length}` : ""}`} lang={lang ?? "id"} onClose={onClose}
      tag={(w) => w.t("Pay", "Bayar")}
      notes={[`Staff pick one way to pay in Admin: the QRIS image, or a bank account. Demo: "pay" shows QRIS, "pay:bank" a bank transfer, "pay:closed" before payments open.`, "The amount ends in a unique 3-digit code (held 3 days) so a founder can match the bank line. The QRIS and bank details here are samples.", "No payment is taken. The screenshot is shown on this device only. \"I've paid\" opens the private status page.", `Plans: ${TIER_NAME.practice} and ${TIER_NAME.practice_tutor}, one month or until the April test.`]}>
      {(w) => <div className="mx-auto w-full max-w-[640px]"><PayView w={w} today={today} initial={choice} method={bank ? "bank_transfer" : "qris"} open={!closed} onDone={(p) => onAction(`pay-status:${p.ref}:${w.lang}`)} /></div>}
    </SeasonFrame>
  );
}
