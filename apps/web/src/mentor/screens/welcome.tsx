"use client";

/* The first screen for an invited alumnus: their full name, then the mentor account is made. */
import { type FormEvent, useState } from "react";

import { api, ApiError, type Lang, t } from "../lib";
import { Btn, Card, cx, Field, Input, Muted, Notice } from "../ui";

export function Welcome({ lang, setLang, onDone }: { lang: Lang; setLang: (l: Lang) => void; onDone: () => Promise<void> }) {
  const w = t(lang);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ code: string; text: string } | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api("mentor/accept-invite", { method: "POST", body: { full_name: name } });
      await onDone();
    } catch (caught) {
      setError(caught instanceof ApiError ? { code: caught.code, text: caught.message } : { code: "x", text: String(caught) });
    } finally {
      setBusy(false);
    }
  }

  const noInvite = error?.code === "mentor_invite_missing";
  return (
    <main className="mx-auto box-border flex min-h-dvh w-full max-w-[560px] flex-col justify-center gap-5 px-5 py-10">
      <div className="flex items-center justify-between gap-3">
        <span className="mt-title text-[22px] font-semibold">NextScholar</span>
        <div role="group" aria-label={w("Language", "Bahasa")} className="inline-flex rounded-full border border-[var(--mt-line-strong)] p-[3px]">
          {(["en", "id"] as const).map((l) => (
            <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)}
              className={cx("min-h-9 cursor-pointer rounded-full border-0 px-3 text-[14px] font-semibold",
                lang === l ? "bg-[var(--mt-ink)] text-[var(--mt-page)]" : "bg-transparent text-[var(--mt-muted)]")}>
              {l === "en" ? "English" : "Bahasa"}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <h1 className="mt-title m-0 text-[32px] leading-[1.15] font-semibold">{w("Welcome, mentor", "Selamat datang, mentor")}</h1>
        <Muted>{w(
          "You were invited to mentor children who are getting ready for the ASEAN Scholarship. First, tell us your full name. Families won't see it: they see the name on your profile.",
          "Anda diundang untuk mendampingi anak-anak yang bersiap untuk Beasiswa ASEAN. Pertama, tulis nama lengkap Anda. Keluarga tidak melihatnya: mereka melihat nama di profil Anda.",
        )}</Muted>
      </div>
      <Card>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <Field label={w("Your full name", "Nama lengkap Anda")} hint={w("As on your ID, for the team only.", "Sesuai KTP atau paspor, hanya untuk tim.")}>
            <Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required minLength={2} maxLength={80} />
          </Field>
          <Btn kind="gold" type="submit" disabled={busy || name.trim().length < 2}>{busy ? w("Opening", "Membuka") : w("Start", "Mulai")}</Btn>
        </form>
      </Card>
      {noInvite && (
        <Notice tone="error">
          {w("We have no mentor invite for this email. Sign in with the email the team wrote to, or ask them to invite this one.",
            "Kami tidak punya undangan mentor untuk email ini. Masuk dengan email yang dihubungi tim, atau minta mereka mengundang email ini.")}
        </Notice>
      )}
      {error && !noInvite && <Notice tone="error">{error.text}</Notice>}
    </main>
  );
}
