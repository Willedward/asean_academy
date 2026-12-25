import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { tryCopy, withLang } from "@/components/try-lesson/copy";
import { NsLogo } from "@/living-islands/components/ns-logo";
import { cleanClaimCode } from "@/lib/api/try-lesson";
import { tryLessonEnabled } from "@/lib/features/try-lesson";

export const metadata: Metadata = { title: "Save your child's free lesson" };
export const dynamic = "force-dynamic";

const WORDS = {
  en: {
    title: "Your child tried a free NextScholar lesson",
    lead: "They did one short maths lesson for the ASEAN Scholarship test. It's kept for 7 days so it isn't lost.",
    code: "Save code",
    steps: [
      "Create the account: join the waiting list for free, or choose a plan.",
      "When your child signs in on the same device, the lesson is added. On another device, they type the code.",
    ],
    plans: "See plans and sign up",
    join: "Join the waiting list",
    signIn: "Already have an account? Sign in to save it",
    missing: "This link is missing its save code. Ask your child to send it again.",
    tryIt: "Try the lesson yourself",
  },
  id: {
    title: "Anak Anda mencoba 1 pelajaran gratis NextScholar",
    lead: "Anak Anda mengerjakan satu pelajaran matematika singkat untuk tes Beasiswa ASEAN. Pelajaran ini disimpan 7 hari agar tidak hilang.",
    code: "Kode simpan",
    steps: [
      "Buat akunnya: gabung daftar tunggu secara gratis, atau pilih paket.",
      "Saat anak Anda masuk di perangkat yang sama, pelajarannya ditambahkan. Di perangkat lain, ketik kodenya.",
    ],
    plans: "Lihat paket dan daftar",
    join: "Gabung daftar tunggu",
    signIn: "Sudah punya akun? Masuk untuk menyimpan",
    missing: "Tautan ini tidak memuat kode simpan. Minta anak Anda mengirim ulang.",
    tryIt: "Coba sendiri pelajarannya",
  },
} as const;

/* Where "Show my parent" lands. It shows no child data: only the save code that is in the link. */
export default async function TrySavedPage({ searchParams }: PageProps<"/try/saved">) {
  if (!tryLessonEnabled()) notFound();
  const query = await searchParams;
  const lang = query.lang === "id" ? "id" : "en";
  const words = WORDS[lang];
  const code = cleanClaimCode(typeof query.code === "string" ? query.code : null);
  const claim = code ? `/try/claim?code=${encodeURIComponent(code)}` : "/home";
  return (
    <div className="nst nst-auto nst-page" lang={lang}>
      <header className="nst-top">
        <div className="nst-top-in">
          <a href={withLang("/", lang)} className="nst-icon-btn" style={{ width: "auto", padding: "0 6px", fontSize: 19 }}>
            <NsLogo />
          </a>
        </div>
      </header>
      <main id="main-content" className="nst-main nst-narrow" style={{ paddingBottom: 48 }}>
        <h1 className="nst-title">{words.title}</h1>
        <p className="nst-lead">{words.lead}</p>
        {code ? (
          <div className="nst-card" style={{ marginTop: 22 }}>
            <p className="nst-label" id="saved-code" style={{ marginBottom: 10 }}>{words.code}</p>
            <div className="nst-code" aria-labelledby="saved-code"><span>{code}</span></div>
            <ol className="nst-numbered">
              {words.steps.map((item) => <li key={item}>{item}</li>)}
            </ol>
          </div>
        ) : (
          <p className="nst-banner" style={{ marginTop: 22 }}>{words.missing}</p>
        )}
        <div className="nst-actions-col">
          <a className="nst-btn nst-btn-main" href={withLang("/plans?source=try-lesson", lang)}>{words.plans}</a>
          <a className="nst-btn nst-btn-line" href={withLang("/join?source=try-lesson#nx-join", lang)}>{words.join}</a>
          <a className="nst-btn nst-btn-text" href={withLang(`/login?next=${encodeURIComponent(claim)}`, lang)}>{words.signIn}</a>
        </div>
        <p className="nst-small" style={{ marginTop: 24 }}>
          <a href={withLang("/try", lang)} style={{ color: "inherit" }}>{words.tryIt}</a> · {tryCopy(lang).englishNote}
        </p>
      </main>
    </div>
  );
}
