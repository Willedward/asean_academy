"use client";

/* Adds a free lesson to a signed-in student's progress, from a save code in the link, typed in, or kept on
 * this device. The API decides whether the code is real; a wrong code and someone else's code look the same. */

import { Check, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { NsLogo } from "@/living-islands/components/ns-logo";
import { ApiRequestError } from "@/lib/api/errors";
import { claimTryLesson, cleanClaimCode, TRY_CLAIM_KEY, TRY_STORAGE_KEY, type TryLang, type TryLessonClaim as Claim } from "@/lib/api/try-lesson";

import { withLang } from "./copy";

const WORDS = {
  en: {
    title: "Save your free lesson",
    lead: "Type the save code from the free lesson. It looks like NS-ABCD-EFGH.",
    label: "Save code",
    save: "Save the lesson",
    saving: "Saving…",
    doneTitle: "Your free lesson is saved",
    done: (title: string) => `"${title}" is now in your progress. You can carry on from where you stopped.`,
    notCounted: "The code worked, but this lesson isn't part of your course yet, so it wasn't counted.",
    open: "Open the lesson",
    home: "Go to my home",
    invalid: "We couldn't find that code. Check it and try again.",
    expired: "This code has expired. Codes last 7 days.",
    signIn: "Sign in first, then open this link again.",
    notReady: "Your account isn't ready for lessons yet. Ask your parent to finish signing up.",
    error: "We couldn't reach NextScholar. Check your connection and try again.",
    banner: (title: string) => `Your free lesson "${title}" is saved to your progress.`,
    dismiss: "Close",
  },
  id: {
    title: "Simpan pelajaran gratismu",
    lead: "Ketik kode simpan dari pelajaran gratis. Bentuknya seperti NS-ABCD-EFGH.",
    label: "Kode simpan",
    save: "Simpan pelajaran",
    saving: "Menyimpan…",
    doneTitle: "Pelajaran gratismu sudah tersimpan",
    done: (title: string) => `"${title}" sekarang ada di progresmu. Kamu bisa lanjut dari bagian terakhir.`,
    notCounted: "Kodenya benar, tetapi pelajaran ini belum ada di kursusmu, jadi belum dihitung.",
    open: "Buka pelajaran",
    home: "Ke beranda",
    invalid: "Kode itu tidak ditemukan. Periksa lalu coba lagi.",
    expired: "Kode ini sudah kedaluwarsa. Kode berlaku 7 hari.",
    signIn: "Masuk dulu, lalu buka tautan ini lagi.",
    notReady: "Akunmu belum siap untuk pelajaran. Minta orang tua menyelesaikan pendaftaran.",
    error: "Tidak bisa terhubung ke NextScholar. Periksa koneksi lalu coba lagi.",
    banner: (title: string) => `Pelajaran gratismu "${title}" sudah tersimpan di progresmu.`,
    dismiss: "Tutup",
  },
} as const;

function claimError(words: (typeof WORDS)["en"] | (typeof WORDS)["id"], error: unknown) {
  if (error instanceof ApiRequestError) {
    if (error.status === 404 || error.status === 422) return words.invalid;
    if (error.status === 410) return words.expired;
    if (error.status === 401) return words.signIn;
    if (error.status === 403) return words.notReady;
  }
  return words.error;
}

function forget() {
  try {
    window.localStorage.removeItem(TRY_CLAIM_KEY);
    window.localStorage.removeItem(TRY_STORAGE_KEY);
  } catch {
    /* nothing kept */
  }
}

export function TryLessonClaim({ lang, code }: { lang: TryLang; code: string | null }) {
  const words = WORDS[lang];
  const [value, setValue] = useState(code ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [claimed, setClaimed] = useState<Claim | null>(null);
  const tried = useRef(false);

  const submit = async (raw: string) => {
    const clean = cleanClaimCode(raw);
    if (!clean) {
      setError(words.invalid);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await claimTryLesson(clean);
      forget();
      setClaimed(result);
    } catch (caught) {
      setError(claimError(words, caught));
    } finally {
      setBusy(false);
    }
  };

  /* A code in the link (from the parent's page or the sign-in redirect) is tried once without a click. */
  useEffect(() => {
    if (tried.current || !code) return;
    tried.current = true;
    void submit(code);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once for the code in the link
  }, [code]);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void submit(value);
  };

  return (
    <div className="nst nst-auto nst-page" lang={lang}>
      <header className="nst-top">
        <div className="nst-top-in">
          <a href="/home" className="nst-icon-btn nst-logo-link">
            <NsLogo />
          </a>
        </div>
      </header>
      <main id="main-content" className="nst-main nst-narrow" style={{ paddingBottom: 48 }}>
        {claimed ? (
          <div className="nst-enter" role="status">
            <span className="nst-option-badge" style={{ background: "var(--nst-right)", color: "var(--nst-page)" }} aria-hidden>
              <Check size={22} />
            </span>
            <h1 className="nst-title" style={{ marginTop: 16 }}>{words.doneTitle}</h1>
            <p className="nst-lead">{claimed.counted ? words.done(claimed.lesson_title) : words.notCounted}</p>
            <div className="nst-actions">
              {claimed.counted ? <a className="nst-btn nst-btn-main" href={claimed.lesson_href}>{words.open}</a> : null}
              <a className={`nst-btn ${claimed.counted ? "nst-btn-line" : "nst-btn-main"}`} href="/home">{words.home}</a>
            </div>
          </div>
        ) : (
          <form onSubmit={onSubmit} noValidate>
            <h1 className="nst-title">{words.title}</h1>
            <p className="nst-lead">{words.lead}</p>
            <div className="nst-card" style={{ marginTop: 22 }}>
              <label className="nst-label" htmlFor="claim-code">{words.label}</label>
              <input
                id="claim-code"
                className="nst-input"
                style={{ textTransform: "uppercase", letterSpacing: "0.06em" }}
                autoComplete="one-time-code"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={20}
                placeholder="NS-ABCD-EFGH"
                value={value}
                onChange={(event) => setValue(event.target.value)}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? "claim-error" : undefined}
              />
              {error ? <p className="nst-field-msg" id="claim-error" role="alert">{error}</p> : null}
            </div>
            <div className="nst-actions">
              <button type="submit" className="nst-btn nst-btn-main" disabled={busy}>{busy ? words.saving : words.save}</button>
              <a className="nst-btn nst-btn-line" href={withLang("/home", lang)}>{words.home}</a>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}

/* On the student's home: a code this device kept from the free lesson is saved by itself after sign-up. */
export function TryLessonAutoClaim({ lang = "en" }: { lang?: TryLang }) {
  const words = WORDS[lang];
  const [title, setTitle] = useState<string | null>(null);
  useEffect(() => {
    let code: string | null = null;
    try {
      code = cleanClaimCode(window.localStorage.getItem(TRY_CLAIM_KEY));
    } catch {
      return;
    }
    if (!code) return;
    let live = true;
    claimTryLesson(code)
      .then((result) => {
        forget();
        if (live && result.counted) setTitle(result.lesson_title);
      })
      .catch((caught) => {
        /* A code that can never work is dropped; a network blip keeps it for next time. */
        if (caught instanceof ApiRequestError && [404, 410, 422].includes(caught.status)) forget();
      });
    return () => {
      live = false;
    };
  }, []);
  useEffect(() => {
    if (!title) return;
    const timer = window.setTimeout(() => setTitle(null), 8000);
    return () => window.clearTimeout(timer);
  }, [title]);
  if (!title) return null;
  return (
    <div className="nst">
      <div className="nst-toast" role="status">
        <Check size={18} aria-hidden /> {words.banner(title)}
        <button type="button" className="nst-icon-btn" style={{ width: 44, height: 44, margin: "-6px -10px -6px 0" }} aria-label={words.dismiss} onClick={() => setTitle(null)}>
          <X size={16} aria-hidden />
        </button>
      </div>
    </div>
  );
}
