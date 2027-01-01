"use client";

/* One parent home (missing screens list 22 Dec 2026, row 3; built 23 Dec). A returning parent signs in, then one page:
 * this week in numbers, plan and payment, the consent switches in short, the child's "Show my parent" requests, and
 * links to the pages we already have (monthly report, tutoring, live hour, mock day, shared links) plus "Need help?".
 * One parent, several children (William's /parent allows that), with a child picker.
 * Targets it sends: "billing" (the dashboard with the consent switches), "parent-view:email", "tutoring",
 * "live-hour-parent:<lang>", "mock-day-parent[:id]", "shared-links", "pay" / "pay:<plan>[:until_test]", "help-parent".
 * No switch for AI essay feedback: AI marks every essay, and there is no parent switch for it (founder decision). */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

import { Avatar } from "../../components/brand-ui";
import { BP, BrandHead } from "../parent/parent-brand";
import { words, type Lang, type Words } from "../parent/parent-data";
import { Frame, consentText, type Dev } from "../signup/signup-parts";
import { familyStore, useFamily } from "../signup/signup-store";
import {
  HOME_CONSENTS, PAYMENT_WORDS, SAMPLE_CHILDREN, SAMPLE_REQUESTS, SAMPLE_WEEK, covered, dayText, lastDay, planOf, planWords, waiting,
  type ParentChild, type UnlockRequest,
} from "./parent-home-data";
import { ParentSignIn } from "./parent-sign-in";
import { RequestList, RequestPage } from "./parent-request";

export type ParentHomeView = "sign-in" | "home" | "request";
export const HELP_TARGET = "help-parent";

export function ParentHome({ view: view0 = "sign-in", lang: lang0 = "id", oneChild, help, onClose, onAction }: {
  view?: ParentHomeView; lang?: Lang;
  /** Demo: a family with one child (no picker). */
  oneChild?: boolean;
  /** The "Need help?" slot (screens/support draws the real card). Left out: a small card that opens "help-parent". */
  help?: ReactNode;
  onClose: () => void;
  onAction: (target: string) => string | void;
}) {
  useLayoutEffect(() => { familyStore.ensureSample(); }, []);
  const fam = useFamily();
  const [lang, setLang] = useState<Lang>(lang0);
  const [dev, setDev] = useState<Dev>("desk");
  const [view, setView] = useState<ParentHomeView>(view0);
  const [toast, setToast] = useState("");
  const [reqs, setReqs] = useState<UnlockRequest[]>(SAMPLE_REQUESTS);
  const [openId, setOpenId] = useState<string>(SAMPLE_REQUESTS[0]?.id ?? "");
  const scrollRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { closeRef.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => { scrollRef.current?.scrollTo({ top: 0 }); }, [view]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(""), 3000); return () => clearTimeout(t); }, [toast]);
  const w = words(lang);

  /* the first child is the sign-up family's, so a switch changed on the dashboard shows here too */
  const kids: ParentChild[] = (oneChild ? SAMPLE_CHILDREN.slice(0, 1) : SAMPLE_CHILDREN).map((k, i) =>
    i === 0 && fam.child ? { ...k, display_name: fam.child.name, track: fam.child.track, consents: fam.choices } : k);
  const [pick, setPick] = useState(0);
  const child = kids[Math.min(pick, kids.length - 1)];
  const ids = new Set(kids.map((k) => k.student_id));
  const open = waiting(reqs).filter((r) => ids.has(r.student_id) && !covered(kids.find((k) => k.student_id === r.student_id)!.access, r.feature));
  const req = reqs.find((r) => r.id === openId) ?? open[0];

  const go = (target: string) => { const msg = onAction(target); if (typeof msg === "string" && msg) setToast(msg); };
  const parentName = fam.parent?.name ?? "Rahma Sari", email = fam.parent?.email ?? "ibu.rahma@example.com";
  const helpSlot = help ?? <HelpCard w={w} onOpen={() => go(HELP_TARGET)} />;

  const notes = {
    title: "Parent home",
    items: [
      "One page that ties the parent pages together. Reached by signing in as a returning parent (email code or Google).",
      "Sample sign-in: any email, then any 6 digits.",
      "Two sample children: Dimas (Sec 1, Practice + AI Tutor, the same plan as billing) and Alya (Sec 3, free plan, two open requests from \"Show my parent\").",
      "Shape follows William's /parent page: progress, access (plan, last payment) and consents per child. The week numbers and requests are new.",
      "Pay opens \"pay:<plan>\". Not now keeps the request on the list. No switch for AI essay feedback.",
    ],
  };
  const url = view === "sign-in" ? "nextscholar.app/parent/sign-in" : view === "request" ? `nextscholar.app/parent/requests/${req?.id ?? ""}` : "nextscholar.app/parent";

  let body: ReactNode;
  if (view === "sign-in") body = <ParentSignIn w={w} email0={email} onDone={() => setView("home")} onHelp={() => go(HELP_TARGET)} />;
  else if (view === "request" && req) {
    const who = kids.find((k) => k.student_id === req.student_id);
    body = <RequestPage w={w} req={req} child={who} onPay={go} onBack={() => setView("home")} onHelp={() => go(HELP_TARGET)}
      onLater={() => {
        setReqs((rs) => rs.map((r) => (r.id === req.id ? { ...r, status: "later" } : r)));
        setView("home");
        setToast(w.t(`OK. ${who?.display_name ?? "Your child"} stays on the free plan. The request stays on your home.`, `Baik. ${who?.display_name ?? "Anak Anda"} tetap di paket gratis. Permintaannya tetap ada di beranda Anda.`));
      }} />;
  } else if (child) body = (
    <main className="mx-auto box-border flex w-full max-w-[920px] flex-col gap-[14px] px-4 py-6 animate-[li-pvfade_.35s_ease_both] motion-reduce:animate-none in-[.pv-desk]:px-6 in-[.pv-desk]:py-8" data-parent-home="">
      <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-[13px] font-semibold text-[#4e6667]">{w.t("Signed in as ", "Masuk sebagai ")}{email}</span>
          <h1 className={BP.h1}>{w.t(`Hello, ${parentName.split(" ")[0]}`, `Halo, ${parentName.split(" ")[0]}`)}</h1>
        </div>
        <button className={BP.link} type="button" onClick={() => setView("sign-in")}>{w.t("Sign out", "Keluar")}</button>
      </div>

      {kids.length > 1 && <ChildPicker w={w} kids={kids} pick={pick} setPick={setPick} />}

      <RequestList w={w} reqs={open} kids={kids} onOpen={(id) => { setOpenId(id); setView("request"); }} />

      <div className="grid grid-cols-1 gap-[14px] in-[.pv-desk]:grid-cols-[1.25fr_1fr] in-[.pv-desk]:items-start">
        <div className="flex flex-col gap-[14px]">
          <WeekCard w={w} c={child} />
          <MoreCard w={w} c={child} go={go} />
        </div>
        <div className="flex flex-col gap-[14px]">
          <PlanCard w={w} c={child} go={go} />
          <ConsentCard w={w} c={child} onChange={() => go("billing")} />
          {helpSlot}
          <section className={BP.soft}>
            <p><b>{w.t("Link another child", "Hubungkan anak lain")}</b></p>
            <p>{w.t("On your child's account, open Me, then Settings, then Share a code with your parent. Codes work once, for 24 hours.", "Di akun anak, buka Saya, lalu Pengaturan, lalu Bagikan kode ke orang tua. Kodenya hanya bisa dipakai sekali, selama 24 jam.")}</p>
            <button className={BP.link} type="button" onClick={() => setToast(w.t("Sample only: here you type the code from your child's app.", "Contoh saja: di sini Anda memasukkan kode dari aplikasi anak."))}>{w.t("I have a code", "Saya punya kode")}</button>
          </section>
        </div>
      </div>
    </main>
  );

  return (
    <Frame title="Parent home" sub="A returning parent. Brand look, EN / ID." lang={lang} setLang={setLang} dev={dev} setDev={setDev} url={url} notes={notes} toast={toast} onClose={onClose} closeRef={closeRef} scrollRef={scrollRef}>
      <BrandHead w={w} setLang={setLang} tag={w.t("Parent", "Orang tua")} />
      {body}
    </Frame>
  );
}

/* ---------------- the parts ---------------- */

const trackWords = (c: ParentChild, w: Words) => (c.track === "sec1" ? w.t("Sec 1 entry", "Jalur Sec 1") : w.t("Sec 3 entry", "Jalur Sec 3"));

function ChildPicker({ w, kids, pick, setPick }: { w: Words; kids: ParentChild[]; pick: number; setPick: (i: number) => void }) {
  return (
    <div role="radiogroup" aria-label={w.t("Which child", "Pilih anak")} className="flex flex-wrap gap-2" data-child-picker="">
      {kids.map((k, i) => (
        <button key={k.student_id} type="button" role="radio" aria-checked={pick === i} onClick={() => setPick(i)} className={`${BP.pick} flex-row! items-center gap-3! py-2!`}>
          <Avatar name={k.display_name ?? "?"} size={36} />
          <span className="flex flex-col"><b>{k.display_name}</b><small>{trackWords(k, w)}</small></span>
        </button>
      ))}
    </div>
  );
}

function Num({ n, label, sub }: { n: string; label: string; sub?: string }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-[16px] bg-[#f2f0e9] px-4 py-3">
      <b className="text-[28px] font-bold leading-[1.1] tabular-nums text-[#0f3d40]">{n}</b>
      <span className="text-[14px] font-semibold leading-[1.35] text-[#0f3d40]">{label}</span>
      {sub && <span className="text-[13px] leading-[1.35] text-[#4e6667]">{sub}</span>}
    </div>
  );
}

function WeekCard({ w, c }: { w: Words; c: ParentChild }) {
  const name = c.display_name ?? w.t("Your child", "Anak Anda"), wk = c.week, m = wk.lastMock;
  return (
    <section className={BP.card} aria-labelledby="ph-week" data-week-card="">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 className={BP.h2} id="ph-week">{w.t(`${name}'s week`, `Minggu ini, ${name}`)}</h2>
        <span className={BP.sub}>{dayText(SAMPLE_WEEK.from, w)} {w.t("to", "–")} {dayText(SAMPLE_WEEK.to, w)}</span>
      </div>
      <div className="grid grid-cols-2 gap-2 in-[.pv-desk]:grid-cols-4">
        <Num n={String(wk.lessons)} label={w.t("lessons done", "pelajaran selesai")} />
        <Num n={String(wk.minutes)} label={w.t("minutes", "menit belajar")} />
        <Num n={`${wk.days}/7`} label={w.t("days practised", "hari belajar")} />
        <Num n={m ? `${m.score}` : "–"} label={m ? w.t(`of ${m.outOf}, last mock`, `dari ${m.outOf}, simulasi terakhir`) : w.t("no mock yet", "belum ada simulasi")}
          sub={m ? `${w.t(m.en, m.id)}, ${dayText(m.on, w)}` : undefined} />
      </div>
      <dl className={BP.dl}>
        <dt>{w.t("Last practised", "Terakhir belajar")}</dt><dd>{c.progress.last_active_on ? dayText(c.progress.last_active_on, w) : w.t("Not yet", "Belum")}</dd>
        <dt>{w.t("Lessons learned so far", "Pelajaran yang sudah dikuasai")}</dt><dd>{c.progress.lessons_learned} {w.t(`of ${c.progress.lessons_started} started`, `dari ${c.progress.lessons_started} yang dimulai`)}</dd>
        <dt>{w.t("Readiness check", "Cek kesiapan")}</dt><dd>{c.progress.latest_readiness_percent == null ? w.t("Not taken yet", "Belum dikerjakan") : `${Math.round(c.progress.latest_readiness_percent)}%`}</dd>
      </dl>
      <p className={BP.fine}>{w.t("Scores only. You never see your child's answers or AI tutor chats.", "Hanya nilai. Jawaban anak dan obrolan dengan Tutor AI tidak ditampilkan.")}</p>
    </section>
  );
}

function PlanCard({ w, c, go }: { w: Words; c: ParentChild; go: (t: string) => void }) {
  const a = c.access, plan = planOf(a), name = c.display_name ?? w.t("your child", "anak Anda");
  return (
    <section className={BP.card} aria-labelledby="ph-plan-card" data-plan-card="">
      <h2 className={BP.h2} id="ph-plan-card">{w.t("Plan and payment", "Paket dan pembayaran")}</h2>
      <dl className={BP.dl}>
        <dt>{w.t("Plan", "Paket")}</dt><dd>{planWords(a, w)}</dd>
        {a.active && <><dt>{w.t("Access until", "Aktif sampai")}</dt><dd>{a.ends_at ? lastDay(a.ends_at, w) : w.t("No end date yet", "Belum ada tanggal akhir")}</dd></>}
        {a.latest_payment_status && <><dt>{w.t("Last payment", "Pembayaran terakhir")}</dt><dd>{a.latest_payment_reference} · {w.t(...PAYMENT_WORDS[a.latest_payment_status])}</dd></>}
      </dl>
      {a.renewal_due && <p className={BP.soft} role="status">{w.t("Access ends soon. Renew so learning doesn't stop.", "Akses segera berakhir. Perpanjang supaya belajarnya tidak terputus.")}</p>}
      {!a.active && <p>{w.t(`${name} is on the free plan: lesson 1 of every island, hints and 5 worked solutions a week.`, `${name} masih di paket gratis: pelajaran 1 di setiap pulau, petunjuk, dan 5 pembahasan soal per minggu.`)}</p>}
      <div className={BP.row}>
        {plan === null && <button className={BP.btn} type="button" onClick={() => go("pay")}>{w.t("Choose a plan", "Pilih paket")}</button>}
        {(plan === "practice" || plan === "practice_tutor") && <button className={BP.btnG} type="button" onClick={() => go(`pay:${plan}`)}>{w.t("Renew or change plan", "Perpanjang atau ganti paket")}</button>}
      </div>
    </section>
  );
}

function ConsentCard({ w, c, onChange }: { w: Words; c: ParentChild; onChange: () => void }) {
  const name = c.display_name ?? "";
  return (
    <section className={BP.card} aria-labelledby="ph-consent" data-consent-summary="">
      <h2 className={BP.h2} id="ph-consent">{w.t("What you agreed to", "Yang Anda setujui")}</h2>
      <ul className="m-0 flex list-none flex-col p-0">
        {HOME_CONSENTS.map((k) => {
          const on = c.consents[k];
          return (
            <li key={k} className={`${BP.line} flex items-center justify-between gap-3 py-2 text-[15px]`}>
              <span>{consentText(w, k, name).title}</span>
              <span className={`inline-flex items-center gap-1.5 text-[14px] font-semibold ${on ? "text-[#176f77]" : "text-[#4e6667]"}`}>
                <i aria-hidden="true" className={`block size-2 rounded-full ${on ? "bg-[#1b7f88]" : "bg-[#b9c4c3]"}`} />{on ? w.t("On", "Aktif") : w.t("Off", "Mati")}
              </span>
            </li>
          );
        })}
      </ul>
      <button className={BP.link} type="button" onClick={onChange}>{w.t("Change privacy choices", "Ubah pilihan privasi")}</button>
    </section>
  );
}

function MoreCard({ w, c, go }: { w: Words; c: ParentChild; go: (t: string) => void }) {
  const name = c.display_name ?? w.t("your child", "anak Anda"), id = w.lang === "id";
  const links: [string, string, string][] = [
    [w.t("Monthly report", "Laporan bulanan"), w.t("Time, scores by subject and one thing to work on", "Waktu belajar, nilai per pelajaran, dan satu hal untuk dilatih"), "parent-view:email"],
    [w.t("Mock day", "Hari simulasi tes"), w.t("The date, the day's timetable and what you do at home", "Tanggal, jadwal hari itu, dan yang perlu Anda siapkan di rumah"), id ? "mock-day-parent:id" : "mock-day-parent"],
    [w.t("Live hour", "Sesi live"), w.t("The weekly group hour with a mentor", "Sesi grup mingguan bersama mentor"), `live-hour-parent:${w.lang}`],
    [w.t("Tutoring", "Les privat"), w.t("Book a mentor, see sessions and packs", "Pesan mentor, lihat jadwal sesi dan paket"), "tutoring"],
    [w.t(`Links ${name} shared`, `Link yang dibagikan ${name}`), w.t("Report links sent to you, and when they stop", "Link laporan yang dikirim ke Anda, dan kapan berakhirnya"), "shared-links"],
  ];
  return (
    <section className={BP.card} aria-labelledby="ph-more">
      <h2 className={BP.h2} id="ph-more">{w.t("More for you", "Lainnya untuk Anda")}</h2>
      <ul className="m-0 flex list-none flex-col p-0">
        {links.map(([t, d, target]) => (
          <li key={target} className={BP.line}>
            <button type="button" onClick={() => go(target)} data-target={target}
              className="flex w-full cursor-pointer items-center gap-3 rounded-[12px] border-0 bg-transparent px-1 py-3 text-left text-[#0f3d40] hover:bg-[#f2f0e9] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40]">
              <span className="flex min-w-0 flex-1 flex-col gap-0.5"><b className="text-[16px] font-semibold">{t}</b><span className="text-[14px] leading-[1.4] text-[#4e6667]">{d}</span></span>
              <span aria-hidden="true" className="text-[20px] text-[#176f77]">›</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function HelpCard({ w, onOpen }: { w: Words; onOpen: () => void }) {
  return (
    <section className={BP.card} aria-labelledby="ph-help" data-help-slot="">
      <h2 className={BP.h2} id="ph-help">{w.t("Need help?", "Butuh bantuan?")}</h2>
      <p>{w.t("Questions about payment, sign-in or your child's plan go to our team.", "Pertanyaan soal pembayaran, cara masuk, atau paket anak bisa langsung ke tim kami.")}</p>
      <button className={BP.btnG} type="button" onClick={onOpen}>{w.t("Talk to us", "Hubungi kami")}</button>
    </section>
  );
}
