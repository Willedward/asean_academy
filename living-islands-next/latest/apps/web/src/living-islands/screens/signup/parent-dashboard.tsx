"use client";

/* The parent dashboard stub (phase 18), brand look, EN / ID: the child's card, the consent switches (each change is a
 * new consent record), the consent history, "Download data" and "Delete account" (sample toasts only).
 * Reads familyStore: what the sign-up flow stored, or the sample family. In the app: // NEW (accounts API). */
import { now, today as appToday } from "../../lib/dates";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { words, type Lang } from "../parent/parent-data";
import { Avatar } from "../../components/brand-ui";
import { B, ConsentSwitch, Frame, Head, RecordCard, consentText, monthNames, type Dev } from "./signup-parts";
import { CONSENTS, ageFrom, changedKeys, setChoice, type ConsentKey } from "./signup-rules";
import { familyStore, useFamily, type Track } from "./signup-store";
import { BillingPage, YourPlanCard, type BillingView } from "./parent-billing";
import { parentSwitchShows } from "../league/league-rules";
import { useLeague } from "../league/league-store";
import { ApplicationCard, FamilyApplication } from "../application/family-application";
import { useProfile } from "../../student-store";
import { CHECK_PARTS } from "../start/readiness-parts";
import { checkStatus, useReadiness } from "../start/readiness-store";
import { ParentGroupCard } from "../group/parent-group-card";

export function ParentDashboard({ lang: lang0, today: today0, onClose, onOpenChild, billing, focus, onOpen }: {
  /** phase 43: opens the family guides from the application helper */
  onOpen?: (target: string) => void;
  lang?: Lang; today?: Date; onClose: () => void;
  /** Phase 22: open with the Group card in view (Demo: Parent: approve group). */
  focus?: "group";
  /** Phase 21: open on a billing page (Demo: Parent: billing, checkout, cancel plan). */
  billing?: BillingView;
  onOpenChild?: (c: { name: string; track: Track; parent: string }) => void;
}) {
  useLayoutEffect(() => { familyStore.ensureSample(); }, []);
  const fam = useFamily();
  const league = useLeague();
  /* 4 Dec 2026: the readiness check comes after lesson 1 now, so the parent is told while it isn't done */
  const profile = useProfile(), check = checkStatus(useReadiness());
  const [lang, setLang] = useState<Lang>(lang0 ?? "en");
  const [dev, setDev] = useState<Dev>("desk");
  const [toast, setToast] = useState("");
  const [lockMsg, setLockMsg] = useState(false);
  const [del, setDel] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [view, setView] = useState<BillingView>(billing ?? "home");
  /** 4 Dec 2026: the application helper opens over the dashboard */
  const [app, setApp] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = focus === "group" && view === "home" ? scrollRef.current?.querySelector<HTMLElement>("#li-parent-group") : null;
    const sc = scrollRef.current;
    if (el && sc) {
      /* the laptop frame is scaled, so turn screen pixels back into the scroller's own */
      const k = sc.offsetHeight ? sc.getBoundingClientRect().height / sc.offsetHeight : 1;
      sc.scrollTo({ top: Math.max(0, sc.scrollTop + (el.getBoundingClientRect().top - sc.getBoundingClientRect().top) / (k || 1) - 72) });
    } else sc?.scrollTo({ top: 0 });
  }, [view, focus]);
  useEffect(() => { closeRef.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(""), 3000); return () => clearTimeout(t); }, [toast]);
  const w = words(lang);
  const today = today0 ?? appToday(); /* audit F-05: the app's one today (lib/dates) */
  const p = fam.parent, c = fam.child;

  const notes = { title: "Parent dashboard (stub)", items: ["Phase 21: Your plan, Choose a plan, a sample checkout (no payment is taken), cancel (stops renewing, no refunds) and sample receipts. Prices are not set yet.", "Reached after sign-up, or from the Demo menu with the sample family.", "Each switch change adds a new consent record with the time, so the history shows who changed what.", "Learning data can't be switched off here; deleting the account is the way to stop it.", "Download data and Delete account are sample toasts only."] };
  const frame = (body: React.ReactNode) => (
    <Frame title="Parent dashboard" sub="Signed in as the parent. Brand look, EN / ID." lang={lang} setLang={setLang} dev={dev} setDev={setDev}
      url={view === "home" ? "nextscholar.id/parent" : `nextscholar.id/parent/billing${view === "plans" ? "" : `/${view}`}`} notes={notes} toast={toast} onClose={onClose} closeRef={closeRef} scrollRef={scrollRef}>
      <Head w={w} setLang={setLang} step={w.t("Parent", "Orang tua")} />
      {body}
    </Frame>
  );
  if (!p || !c) return frame(null);
  if (app) return <FamilyApplication lang={lang} onClose={onClose} onBack={() => setApp(false)} onOpen={onOpen} />;

  const toggle = (k: ConsentKey) => {
    if (CONSENTS.find((x) => x.key === k)?.required) { setLockMsg(true); return; }
    const next = setChoice(fam.choices, k, !fam.choices[k]);
    familyStore.changeChoices(next, lang, now());
    setToast(w.t(`Saved: ${consentText(w, k, c.name).title} ${next[k] ? "on" : "off"}. Added to your consent record.`, `Tersimpan: ${consentText(w, k, c.name).title} ${next[k] ? "nyala" : "mati"}. Ditambahkan ke catatan persetujuan.`));
  };
  const how = { google: w.t("Google account", "Akun Google"), email: w.t("Email and a 6-digit code", "Email dan kode 6 angka"), code: w.t("Sign-in code", "Kode masuk") }[c.signIn];
  const age = ageFrom(c.month, c.year, today);
  /* phase 22: the League switch (saved as a consent record too) */
  const leagueOn = parentSwitchShows(fam.league, ageFrom(c.month, c.year, today));
  const flipLeague = () => {
    familyStore.setLeague(!leagueOn, lang, now());
    setToast(w.t(`Saved: League ${!leagueOn ? "on" : "off"}. Added to your consent record.`, `Tersimpan: Liga ${!leagueOn ? "nyala" : "mati"}. Ditambahkan ke catatan persetujuan.`));
  };
  if (view !== "home") return frame(<BillingPage view={view} w={w} lang={lang} child={c.name} whatsapp={p.whatsapp} today={today} onGo={setView} toast={setToast} />);

  return frame(
    <main className="mx-auto box-border flex w-full max-w-[860px] flex-col gap-[14px] p-4 animate-[li-pvfade_.35s_ease_both] motion-reduce:animate-none in-[.pv-desk]:px-6 in-[.pv-desk]:py-6">
      <div className="flex flex-col gap-1">
        <span className="text-[13px] font-bold text-[#4e6667]">{w.t("Signed in as ", "Masuk sebagai ")}{p.email}</span>
        <h1 className={B.h1}>{w.t(`Hello, ${p.name.split(" ")[0]}`, `Halo, ${p.name.split(" ")[0]}`)}</h1>
      </div>
      <ApplicationCard w={w} c={c.name} onOpen={() => setApp(true)} />
      <div className="grid grid-cols-1 gap-[14px] in-[.pv-desk]:grid-cols-[1fr_1.15fr]">
        <div className="flex flex-col gap-[14px]">
          <YourPlanCard w={w} lang={lang} child={c.name} whatsapp={p.whatsapp} onGo={setView} />
          <section className={B.card}>
            <div className="flex items-center gap-3">
              <Avatar name={c.name} size={48} />
              <div className="flex min-w-0 flex-col">
                <b className="text-[18px] font-bold text-[#0f3d40]">{c.name}</b>
                <span className="text-[14px] font-bold text-[#4e6667]">{c.track === "sec1" ? w.t("Sec 1 entry", "Jalur masuk Sec 1") : w.t("Sec 3 entry", "Jalur masuk Sec 3")} · {w.t(`${age} years old`, `${age} tahun`)}</span>
              </div>
            </div>
            {profile.fresh && profile.firstName === c.name && check.state !== "done" && (
              <p className="m-0 rounded-[12px] bg-[#fdf0d5] px-3.5 py-2.5 text-[15px] leading-[1.45] text-[#0f3d40]">
                <b>{w.t("Readiness check not finished yet.", "Cek kesiapan belum selesai.")}</b>{" "}
                {w.t(`${check.partsDone} of ${CHECK_PARTS} short parts done. You get the readiness report once ${c.name} finishes all of them.`, `${check.partsDone} dari ${CHECK_PARTS} bagian singkat selesai. Laporan kesiapan muncul setelah ${c.name} menyelesaikan semuanya.`)}
              </p>
            )}
            <dl className={B.dl}>
              <dt>{w.t("Born", "Lahir")}</dt><dd>{monthNames(lang)[c.month - 1]} {c.year}</dd>
              <dt>{w.t("Signs in with", "Masuk dengan")}</dt><dd>{how}</dd>
              {showLogin && <><dt>{c.signIn === "code" ? w.t("Code", "Kode") : w.t("Account", "Akun")}</dt><dd className="font-mono">{c.login}</dd></>}
              <dt>{w.t("Starting test (about 1 hour)", "Tes awal (sekitar 1 jam)")}</dt><dd>{w.t("Not taken yet", "Belum dikerjakan")}</dd>
            </dl>
            <div className={B.row}>
              <button className={B.btnG} type="button" onClick={() => setShowLogin((s) => !s)}>{showLogin ? w.t("Hide sign-in details", "Sembunyikan detail masuk") : w.t("Show sign-in details", "Lihat detail masuk")}</button>
              {onOpenChild && <button className={B.btn} type="button" onClick={() => onOpenChild({ name: c.name, track: c.track, parent: p.email })}>{w.t(`Open ${c.name}'s app`, `Buka aplikasi ${c.name}`)}</button>}
            </div>
          </section>
          <ParentGroupCard id="li-parent-group" w={w} child={c.name} />
          <section className={B.card}>
            <h2 className={B.h2}>{w.t("Your data", "Data Anda")}</h2>
            <p>{w.t(`Download everything we keep about ${c.name}, or delete the account.`, `Unduh semua data yang kami simpan tentang ${c.name}, atau hapus akunnya.`)}</p>
            {!del ? (
              <div className={B.row}>
                <button className={B.btnG} type="button" onClick={() => setToast(w.t("Sample: in the real app we email you a file with all the data within 3 days.", "Contoh: di aplikasi asli kami mengirim file berisi semua data ke email Anda dalam 3 hari."))}>{w.t("Download data", "Unduh data")}</button>
                <button className={`${B.btnG} text-[#a8361f]!`} type="button" onClick={() => setDel(true)}>{w.t("Delete account", "Hapus akun")}</button>
              </div>
            ) : (
              <div className={`${B.soft} border-[#f0c4b4]! bg-[#fff1ea]!`} role="alert">
                <p><b>{w.t(`Delete ${c.name}'s account?`, `Hapus akun ${c.name}?`)}</b></p>
                <p>{w.t("Lessons, scores and reports are deleted for good. We keep only the consent record, as the law asks.", "Pelajaran, nilai, dan laporan dihapus permanen. Kami hanya menyimpan catatan persetujuan, sesuai aturan hukum.")}</p>
                <div className={B.row}>
                  <button className={B.btnRed} type="button" onClick={() => { setDel(false); setToast(w.t("Sample only: in the real app the account is deleted now and the data within 30 days.", "Contoh saja: di aplikasi asli akun langsung dihapus dan datanya dalam 30 hari.")); }}>{w.t("Yes, delete", "Ya, hapus")}</button>
                  <button className={B.btnG} type="button" onClick={() => setDel(false)}>{w.t("Cancel", "Batal")}</button>
                </div>
              </div>
            )}
          </section>
        </div>
        <div className="flex flex-col gap-[14px]">
          <section className={B.card}>
            <h2 className={B.h2}>{w.t("Privacy choices", "Pilihan privasi")}</h2>
            <p>{w.t("Change these any time. Each change is saved with the date and time.", "Ubah kapan saja. Setiap perubahan disimpan dengan tanggal dan jam.")}</p>
            <div className="flex flex-col">
              {CONSENTS.map((x) => (
                <div key={x.key} className="contents">
                  <ConsentSwitch w={w} k={x.key} on={fam.choices[x.key]} child={c.name} onToggle={() => toggle(x.key)} lockedNote={w.t("To stop it, you can delete the account under Your data.", "Untuk menghentikannya, Anda bisa menghapus akun di bagian Data Anda.")} />
                  {x.required && lockMsg && (
                  <div className={`${B.soft} mb-2 border-[#f2d49b]! bg-[#fff7e6]!`} role="alert">
                    <p>{w.t("Learning data is what makes lessons and reports work, so it can't be turned off on its own. To stop it, delete the account.", "Data belajar membuat pelajaran dan laporan berjalan, jadi tidak bisa dimatikan sendiri. Untuk menghentikannya, hapus akun.")}</p>
                    <button className={`${B.link} self-start`} type="button" onClick={() => setLockMsg(false)}>{w.t("OK", "Oke")}</button>
                  </div>
                  )}
                </div>
              ))}
            </div>
          </section>
          <section className={B.card} data-league-parent="">
            <h2 className={B.h2}>{w.t("League", "Liga")}</h2>
            <div className="grid grid-cols-[1fr_auto] items-start gap-x-3 gap-y-1">
              <div className="flex flex-col gap-[3px]">
                <b className="text-[16px] font-bold text-[#0f3d40]">{w.t("Weekly league", "Liga mingguan")}</b>
                <span className="text-[14px] font-semibold leading-[1.45] text-[#4e6667]">{w.t(`A weekly game: ${c.name} earns points for right answers in a group of about 20 students. Other students see only a nickname and a drawn avatar, never a name or a photo.`, `Permainan mingguan: ${c.name} mendapat poin dari jawaban benar dalam kelompok sekitar 20 siswa. Siswa lain hanya melihat nama samaran dan avatar gambar, tidak pernah nama asli atau foto.`)}</span>
                {fam.league === null && !leagueOn && <span className="text-[13px] font-bold text-[#4e6667]">{w.t(`Off until you turn it on, because ${c.name} is under 13.`, `Mati sampai Anda menyalakannya, karena ${c.name} belum 13 tahun.`)}</span>}
              </div>
              <button type="button" role="switch" aria-checked={leagueOn} aria-label={w.t("League", "Liga")} onClick={flipLeague}
                className="group -my-[5px] flex h-11 w-[56px] flex-none cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-0">
                <span className={`relative block h-[30px] w-[52px] rounded-full transition-colors motion-reduce:transition-none ${leagueOn ? "bg-[#1b7f88]" : "bg-[#7f9292]"}`}>
                  <i className={`absolute top-[3px] h-6 w-6 rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,.2)] transition-[left] motion-reduce:transition-none ${leagueOn ? "left-[25px]" : "left-[3px]"}`} />
                </span>
              </button>
            </div>
            <p className={B.fine}>{w.t(`Messages are preset cheers only (like "Nice work!"), so nobody can type to ${c.name}. This week: ${league.sent.length} sent, ${league.received.length} received.`, `Pesan hanya berupa sorakan siap pakai (seperti "Nice work!"), jadi tidak ada yang bisa mengetik pesan ke ${c.name}. Minggu ini: ${league.sent.length} dikirim, ${league.received.length} diterima.`)}</p>
          </section>
          <section className={B.card}>
            <h2 className={B.h2}>{w.t("Consent record", "Catatan persetujuan")}</h2>
            <p>{w.t("Newest first. Who agreed, when, and to what.", "Terbaru di atas. Siapa yang setuju, kapan, dan untuk apa.")}</p>
            {fam.records.map((r, i) => {
              const prev = fam.records[i + 1];
              return <RecordCard key={r.id} w={w} r={r} changed={prev ? changedKeys(prev.choices, r.choices) : undefined} leagueChanged={!!prev && r.league !== undefined && r.league !== prev.league} />;
            })}
          </section>
        </div>
      </div>
    </main>
  );
}
