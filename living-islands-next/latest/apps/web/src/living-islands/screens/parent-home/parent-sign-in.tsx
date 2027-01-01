"use client";

/* A returning parent signs in: email, then a 6-digit code (sample only: any 6 digits work). Google is offered too,
 * because William's app signs in with Google as well. In the app: his requireVerifiedSession("/parent"). */
import { useState } from "react";

import { BP } from "../parent/parent-brand";
import type { Words } from "../parent/parent-data";
import { isEmail, isSixDigits, maskEmail } from "../signup/signup-rules";

export function ParentSignIn({ w, email0, onDone, onHelp }: { w: Words; email0?: string; onDone: (email: string) => void; onHelp: () => void }) {
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState(email0 ?? "");
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const [sent, setSent] = useState(false);

  const send = () => {
    if (!isEmail(email)) { setErr(w.t("Check the email address. It should look like nama@email.com.", "Cek lagi alamat emailnya. Contohnya nama@email.com.")); return; }
    setErr(""); setStep("code"); setSent(false);
  };
  const check = () => {
    if (!isSixDigits(code)) { setErr(w.t("The code has 6 numbers. Check the email we just sent.", "Kodenya 6 angka. Cek email yang baru kami kirim.")); return; }
    setErr(""); onDone(email.trim());
  };

  return (
    <main className="mx-auto box-border flex w-full max-w-[440px] flex-col gap-4 px-4 py-8 in-[.pv-desk]:py-12">
      <div className="flex flex-col gap-1">
        <span className={BP.eye}>{w.t("For parents", "Untuk orang tua")}</span>
        <h1 className={BP.h1}>{step === "email" ? w.t("Sign in to see your child's week", "Masuk untuk lihat perkembangan anak") : w.t("Check your email", "Cek email Anda")}</h1>
      </div>
      <section className={BP.card}>
        {step === "email" ? (
          <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); send(); }} noValidate>
            <p>{w.t("Use the email you signed up with. We send you a code, so there's no password to remember.", "Pakai email yang Anda gunakan saat mendaftar. Kami kirim kode, jadi tidak perlu ingat kata sandi.")}</p>
            <label className={BP.fld}>{w.t("Email", "Email")}
              <input className={BP.input} type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!err} aria-describedby={err ? "ph-err" : undefined} />
            </label>
            {err && <p id="ph-err" className={BP.err} role="alert">{err}</p>}
            <button className={BP.btnWide} type="submit">{w.t("Send me a code", "Kirim kode")}</button>
            <div className="flex items-center gap-3 text-[13px] font-semibold text-[#4e6667] before:h-px before:flex-1 before:bg-[#e4e1d8] before:content-[''] after:h-px after:flex-1 after:bg-[#e4e1d8] after:content-['']">{w.t("or", "atau")}</div>
            <button className={`${BP.btnG} w-full self-stretch`} type="button" onClick={() => onDone(email0 ?? "ibu.rahma@example.com")}>{w.t("Continue with Google", "Lanjut dengan Google")}</button>
          </form>
        ) : (
          <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); check(); }} noValidate>
            <p>{w.t(`We sent a 6-digit code to ${maskEmail(email)}.`, `Kami sudah kirim kode 6 angka ke ${maskEmail(email)}.`)}</p>
            <label className={BP.fld}>{w.t("Code", "Kode")}
              <input className={`${BP.input} tracking-[0.3em]`} inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} aria-invalid={!!err} aria-describedby={err ? "ph-err" : undefined} />
            </label>
            {err && <p id="ph-err" className={BP.err} role="alert">{err}</p>}
            {sent && <p className={BP.fine} role="status">{w.t("Sent again. Look in Spam or Promotions too.", "Sudah dikirim ulang. Cek juga folder Spam atau Promosi.")}</p>}
            <button className={BP.btnWide} type="submit">{w.t("Sign in", "Masuk")}</button>
            <div className={BP.row}>
              <button className={BP.link} type="button" onClick={() => setSent(true)}>{w.t("Send the code again", "Kirim ulang kode")}</button>
              <span aria-hidden="true" className="text-[#7f9292]">·</span>
              <button className={BP.link} type="button" onClick={() => { setStep("email"); setCode(""); setErr(""); }}>{w.t("Use another email", "Ganti email")}</button>
            </div>
          </form>
        )}
      </section>
      <p className={BP.fine}>
        {w.t("New here? You need an invitation from our team first. ", "Baru pertama kali? Anda perlu undangan dulu dari tim kami. ")}
        <button className={`${BP.link} text-[13px]!`} type="button" onClick={onHelp}>{w.t("Can't sign in?", "Tidak bisa masuk?")}</button>
      </p>
    </main>
  );
}
