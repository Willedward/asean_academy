"use client";

import { type FormEvent, useCallback, useEffect, useRef, useState } from "react";

import { fetchOrOffline, OfflineError } from "@/lib/api/errors";
import type { components } from "@/lib/api/schema";
import { words, type Lang } from "@/living-islands/screens/parent/parent-data";
import { FamilyMentoring } from "@/mentor/family/family-mentoring";
import { B, ConsentSwitch } from "@/living-islands/screens/signup/signup-parts";
import { CONSENTS, type ConsentKey } from "@/living-islands/screens/signup/signup-rules";
import { rememberLang } from "@/living-islands/lib/lang-url";

type Child = {
  student_id: string;
  display_name: string | null;
  linked_at: string;
  consents: Record<ConsentKey, boolean>;
  progress: { lessons_started: number; lessons_learned: number; last_active_on: string | null; latest_readiness_percent: number | null };
  deletion_requested: boolean;
  access: ChildAccess;
};

type ChildAccess = components["schemas"]["ChildAccess"];
type Words = ReturnType<typeof words>;

const PAYMENT_STATUS: Record<NonNullable<ChildAccess["latest_payment_status"]>, [string, string]> = {
  awaiting_approval: ["Waiting for us to check it", "Menunggu kami periksa"],
  approved: ["Approved", "Disetujui"],
  rejected: ["Not approved: open your status link to send a new screenshot", "Belum disetujui: buka tautan status Anda untuk mengirim tangkapan layar baru"],
  refunded: ["Refunded", "Dikembalikan"],
  expired: ["Closed", "Ditutup"],
};

/** The child's access and latest payment. Read-only; renewing goes through the public payment page. */
export function ChildAccessSummary({ access, lang, w }: { access: ChildAccess; lang: Lang; w: Words }) {
  // Access ends at the start of ends_at, so the last day with access is the day before that moment.
  const lastDay = access.ends_at
    ? new Intl.DateTimeFormat(lang === "id" ? "id-ID" : "en-GB", { dateStyle: "medium" }).format(new Date(Date.parse(access.ends_at) - 1))
    : null;
  const plan = access.source === "free_beta"
    ? w.t("Free beta", "Beta gratis")
    : access.source === "staff" ? w.t("Staff", "Staf") : access.plan_label;
  return (
    <>
      <h3 className={B.h2}>{w.t("Access", "Akses")}</h3>
      <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[15px] [&_dd]:m-0 [&_dt]:text-[#4e6667]" data-testid="child-access">
        <dt>{w.t("Plan", "Paket")}</dt>
        <dd>{access.active ? plan ?? w.t("Active", "Aktif") : w.t("No active plan", "Tidak ada paket aktif")}</dd>
        {access.active && <><dt>{w.t("Access until", "Akses sampai")}</dt><dd>{lastDay ?? w.t("No end date yet", "Belum ada tanggal akhir")}</dd></>}
        {access.latest_payment_status && (
          <><dt>{w.t("Latest payment", "Pembayaran terakhir")}</dt>
            <dd>{access.latest_payment_reference} · {w.t(...PAYMENT_STATUS[access.latest_payment_status])}</dd></>
        )}
      </dl>
      {access.renewal_due && (
        <p className={B.soft} role="status">{w.t("Access ends soon. Renew to keep learning without a break.", "Akses segera berakhir. Perpanjang agar belajar tidak terputus.")}</p>
      )}
      <div className={B.row}>
        <a className={B.btnG} href="/pay">{w.t("Subscribe or renew", "Berlangganan atau perpanjang")}</a>
      </div>
    </>
  );
}

/** A pointer to the reading guide: we recommend what and where to read, and never set reading targets. */
export function ReadingAtHomeCard({ lang, w }: { lang: Lang; w: Words }) {
  return (
    <section className={B.card} aria-labelledby="reading-at-home">
      <h2 className={B.h2} id="reading-at-home">{w.t("Reading at home", "Membaca di rumah")}</h2>
      <p>{w.t("Reading for fun is one of the best ways to grow English. Our short guide suggests books by interest, free places to read, and how to encourage it without forcing it.", "Membaca untuk kesenangan adalah salah satu cara terbaik untuk mengembangkan bahasa Inggris. Panduan singkat kami menyarankan buku sesuai minat, tempat membaca gratis, dan cara mendorong anak tanpa memaksa.")}</p>
      <a className={`${B.btnG} self-start`} href={`/reading-at-home${lang === "id" ? "?lang=id" : ""}`}>{w.t("Read the guide", "Baca panduannya")}</a>
    </section>
  );
}

class ParentApiError extends Error {
  constructor(message: string, readonly code?: string) {
    super(message);
  }
}

const OFFLINE = "No connection. Check your internet and try again.";

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/v1/${path}`, {
      ...init,
      cache: "no-store",
      headers: { Accept: "application/json", "Content-Type": "application/json", ...init?.headers },
    });
  } catch {
    // The browser's own text ("Failed to fetch") means nothing to a parent.
    throw new ParentApiError(OFFLINE, "offline");
  }
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new ParentApiError(body?.error?.message ?? "Something went wrong. Try again.", body?.error?.code);
  return body as T;
}

/* The API speaks English; these are the messages a parent can meet here, in Bahasa Indonesia too. */
const ERRORS_ID: Record<string, string> = {
  offline: "Tidak ada koneksi. Periksa internet Anda lalu coba lagi.",
  link_code_invalid: "Kode itu salah atau sudah kedaluwarsa. Minta kode baru dari anak Anda.",
  parent_account_required: "Akun ini adalah akun siswa atau staf. Masuk dengan akun orang tua sendiri.",
  verified_email_required: "Masuk dengan alamat email yang sudah diverifikasi.",
  child_not_linked: "Anak ini tidak terhubung ke akun Anda.",
  consent_required: "Data belajar dibutuhkan agar aplikasi berjalan. Untuk menghentikannya, minta penghapusan akun.",
};

type Account = { email: string | null; canLink: boolean };

/** Sign out, then come back to the parent page (in the same language) after signing in again. */
function SignOut({ lang, label, className }: { lang: Lang; label: string; className: string }) {
  return (
    <form action="/auth/signout" method="post">
      <input type="hidden" name="next" value={`/parent${lang === "id" ? "?lang=id" : ""}`} />
      <button className={className} type="submit">{label}</button>
    </form>
  );
}

/* Consents the beta offers. Recordings belong to human tutoring, which is not offered. */
const SHOWN = CONSENTS.filter((c) => c.key !== "recordings");

export function ParentApp({ lang: startLang, mentoring = false }: { lang: Lang; mentoring?: boolean }) {
  const [lang, setLang] = useState<Lang>(startLang);
  const w = words(lang);
  const [children, setChildren] = useState<Child[] | null>(null);
  const [account, setAccount] = useState<Account | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState<string | null>(null);
  const [note, setNote] = useState("");
  // Consent switches move at once; each change waits its turn so none is dropped (`${student_id}:${key}` -> new value).
  const [saving, setSaving] = useState<Record<string, boolean>>({});
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  const explain = useCallback((caught: unknown) => {
    const message = caught instanceof Error ? caught.message : String(caught);
    const code = caught instanceof ParentApiError ? caught.code : undefined;
    return lang === "id" && code && ERRORS_ID[code] ? ERRORS_ID[code] : message;
  }, [lang]);

  const run = useCallback(async (work: () => Promise<{ children: Child[] }>) => {
    setBusy(true);
    setError(null);
    try {
      setChildren((await work()).children);
      return true;
    } catch (caught) {
      setError(explain(caught));
      return false;
    } finally {
      setBusy(false);
    }
  }, [explain]);
  useEffect(() => {
    let gone = false;
    call<{ children: Child[]; signed_in_email?: string | null; can_link?: boolean }>("parent/children").then(
      (result) => {
        if (gone) return;
        setChildren(result.children);
        setAccount({ email: result.signed_in_email ?? null, canLink: result.can_link ?? true });
      },
      (caught: unknown) => { if (!gone) setError(explain(caught)); },
    );
    return () => { gone = true; };
    // Only on the first load; a language switch must not fetch again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function toggle(child: Child, key: ConsentKey) {
    const id = `${child.student_id}:${key}`;
    const next = !(saving[id] ?? child.consents[key]);
    setSaving((now) => ({ ...now, [id]: next }));
    setError(null);
    queue.current = queue.current.then(async () => {
      try {
        const result = await call<{ children: Child[] }>(`parent/children/${child.student_id}/consents`, {
          method: "PUT",
          body: JSON.stringify({ consents: { [key]: next } }),
        });
        setChildren(result.children);
      } catch (caught) {
        setError(explain(caught));
      } finally {
        // A newer tap on the same switch keeps its own value until its save finishes.
        setSaving((now) => {
          if (now[id] !== next) return now;
          const rest = { ...now };
          delete rest[id];
          return rest;
        });
      }
    });
  }

  function link(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const element = event.currentTarget;
    const form = new FormData(element);
    if (!String(form.get("name") ?? "").trim()) return setError(w.t("Type your name.", "Ketik nama Anda."));
    void run(() => call("parent/links", {
      method: "POST",
      body: JSON.stringify({ code: String(form.get("code") ?? ""), display_name: String(form.get("name") ?? "") }),
    })).then((linked) => { if (linked) element.reset(); }); // The used code is no good for another child.
  }

  async function download(child: Child) {
    setError(null);
    try {
      const response = await fetchOrOffline(`/api/v1/parent/children/${child.student_id}/export`, { cache: "no-store" });
      if (!response.ok) throw new Error(w.t("The download failed. Try again.", "Unduhan gagal. Coba lagi."));
      const url = URL.createObjectURL(await response.blob());
      const a = Object.assign(document.createElement("a"), { href: url, download: `nextscholar-${child.display_name ?? "child"}.json` });
      a.click();
      URL.revokeObjectURL(url);
    } catch (caught) {
      setError(caught instanceof OfflineError ? w.t(OFFLINE, ERRORS_ID.offline ?? OFFLINE) : explain(caught));
    }
  }

  const date = (iso: string | null) =>
    iso ? new Intl.DateTimeFormat(lang === "id" ? "id-ID" : "en-GB", { dateStyle: "medium" }).format(new Date(iso)) : w.t("Not yet", "Belum");

  return (
    <main className={B.main} lang={lang}>
      <div className="flex items-center justify-between gap-3">
        <span className={B.eye}>NextScholar · {w.t("Parent", "Orang tua")}</span>
        <div className={B.row}>
          <button className={B.link} type="button" onClick={() => { const next = lang === "en" ? "id" : "en"; setLang(next); rememberLang(next); }}>{lang === "en" ? "Bahasa Indonesia" : "English"}</button>
          <SignOut lang={lang} className={B.link} label={w.t("Sign out", "Keluar")} />
        </div>
      </div>
      <h1 className={B.h1}>{w.t("Your child's learning", "Belajar anak Anda")}</h1>
      {account && !account.canLink && (
        // A child's account on the family phone: say so before the parent types the code.
        <section className={B.soft} role="alert" data-testid="wrong-account">
          <p>{account.email
            ? w.t(`You're signed in as ${account.email}, a student or staff account.`, `Anda masuk sebagai ${account.email}, akun siswa atau staf.`)
            : w.t("You're signed in with a student or staff account.", "Anda masuk dengan akun siswa atau staf.")}
          {" "}{w.t("To link your child, sign out and sign in with your own Google account.", "Untuk menghubungkan anak Anda, keluar lalu masuk dengan akun Google Anda sendiri.")}</p>
          <div className={B.row}><SignOut lang={lang} className={B.btn} label={w.t("Sign out and continue as parent", "Keluar dan lanjut sebagai orang tua")} /></div>
        </section>
      )}
      {error && <p className={B.err} role="alert">{error}</p>}

      {children?.map((child) => {
        const name = child.display_name ?? w.t("Your child", "Anak Anda");
        return (
          <section className={B.card} key={child.student_id} aria-labelledby={`child-${child.student_id}`}>
            <h2 className={B.h2} id={`child-${child.student_id}`}>{name}</h2>
            <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[15px] [&_dd]:m-0 [&_dt]:text-[#4e6667]">
              <dt>{w.t("Lessons started", "Pelajaran dimulai")}</dt><dd>{child.progress.lessons_started}</dd>
              <dt>{w.t("Lessons learned", "Pelajaran dikuasai")}</dt><dd>{child.progress.lessons_learned}</dd>
              <dt>{w.t("Last practised", "Terakhir berlatih")}</dt><dd>{date(child.progress.last_active_on)}</dd>
              <dt>{w.t("Readiness check", "Tes kesiapan")}</dt>
              <dd>{child.progress.latest_readiness_percent == null ? w.t("Not taken yet", "Belum diambil") : `${Math.round(child.progress.latest_readiness_percent)}%`}</dd>
            </dl>
            <ChildAccessSummary access={child.access} lang={lang} w={w} />
            <h3 className={B.h2}>{w.t("What you agree to", "Yang Anda setujui")}</h3>
            <div>
              {SHOWN.map((c) => (
                <ConsentSwitch key={c.key} w={w} k={c.key} child={name} on={saving[`${child.student_id}:${c.key}`] ?? child.consents[c.key]}
                  lockedNote={w.t("Needed for lessons and progress. To stop it, request deletion below.", "Dibutuhkan untuk pelajaran dan kemajuan. Untuk menghentikannya, minta penghapusan di bawah.")}
                  onToggle={() => { if (!c.required) toggle(child, c.key); }} />
              ))}
            </div>
            {Object.keys(saving).some((id) => id.startsWith(`${child.student_id}:`)) && (
              <p className={B.fine} role="status">{w.t("Saving…", "Menyimpan…")}</p>
            )}
            <h3 className={B.h2}>{w.t("Your data", "Data Anda")}</h3>
            <div className={B.row}>
              <button className={B.btnG} type="button" onClick={() => void download(child)}>{w.t("Download everything we keep", "Unduh semua data kami")}</button>
            </div>
            {child.deletion_requested ? (
              <p className={B.soft} role="status">{w.t("Your deletion request has been sent. The NextScholar team will confirm with you before deleting.", "Permintaan penghapusan sudah dikirim. Tim NextScholar akan mengonfirmasi kepada Anda sebelum menghapus.")}</p>
            ) : asking === child.student_id ? (
              <div className={B.soft}>
                <p>{w.t(`This asks the team to delete ${name}'s account and all of their work. Nothing is deleted until they confirm with you.`, `Ini meminta tim menghapus akun ${name} dan semua pekerjaannya. Tidak ada yang dihapus sebelum tim mengonfirmasi kepada Anda.`)}</p>
                <label className={B.fld}>{w.t("Anything we should know? (optional)", "Ada yang perlu kami ketahui? (opsional)")}
                  <textarea className={B.input} maxLength={500} rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
                </label>
                <div className={B.row}>
                  <button className={B.btnRed} type="button" disabled={busy} onClick={() => void run(async () => {
                    const result = await call<{ children: Child[] }>(`parent/children/${child.student_id}/deletion-request`, { method: "POST", body: JSON.stringify({ note: note.trim() || null }) });
                    setAsking(null); setNote("");
                    return result;
                  })}>{w.t("Send the request", "Kirim permintaan")}</button>
                  <button className={B.btnG} type="button" onClick={() => setAsking(null)}>{w.t("Cancel", "Batal")}</button>
                </div>
              </div>
            ) : (
              <button className={B.link} type="button" onClick={() => setAsking(child.student_id)}>{w.t("Request deletion of this account", "Minta penghapusan akun ini")}</button>
            )}
          </section>
        );
      })}

      {mentoring && children && children.length > 0 && <FamilyMentoring lang={lang} />}

      <ReadingAtHomeCard lang={lang} w={w} />

      {account?.canLink !== false && <section className={B.card} aria-labelledby="link-child">
        <h2 className={B.h2} id="link-child">{children?.length ? w.t("Link another child", "Hubungkan anak lain") : w.t("Link your child", "Hubungkan anak Anda")}</h2>
        <p>{w.t("On your child's account, open Me, then Settings, then Share a code with your parent. Codes work once, for 24 hours.", "Di akun anak Anda, buka Me, lalu Settings, lalu Share a code (aplikasi anak berbahasa Inggris). Kode hanya bisa dipakai sekali, selama 24 jam.")}</p>
        <form className="flex flex-col gap-3" onSubmit={link}>
          <label className={B.fld}>{w.t("Your name", "Nama Anda")}<input className={B.input} name="name" required maxLength={80} autoComplete="name" /></label>
          <label className={B.fld}>{w.t("Your child's code", "Kode anak Anda")}<input className={B.input} name="code" required maxLength={20} placeholder="NS-XXXX-XXXX" autoComplete="off" /></label>
          <button className={B.btn} type="submit" disabled={busy}>{w.t("Link", "Hubungkan")}</button>
        </form>
      </section>}
      <p className={B.fine}>{w.t("Questions or problems: nextscholar1@gmail.com", "Pertanyaan atau masalah: nextscholar1@gmail.com")}</p>
    </main>
  );
}
