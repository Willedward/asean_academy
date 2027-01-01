"use client";

/* ------------------------------------------------------------------------------------------------
 * The family's Tutoring page (phase 21, parent view: brand look, EN / ID). Approved by Alvaro on 2 Nov 2026.
 *   Home      the pack (sessions left, last day, app access), the private rating prompt when it is due,
 *             upcoming sessions with the meeting link NextScholar makes, the family's tutor (switch any time),
 *             reports from tutors, how sessions stay safe, and "Report a problem" (always there)
 *   Packs     the line-up: Try 1, 4, 8, 12 "to test day", Interview pack 2 or 3; "Price to be set"
 *   Checkout  a sample: payment methods through the gateway, "This is a preview: no payment is taken"
 *   Mentors   the mentor list and one mentor's profile (mentors.tsx, shared with the public page)
 *   Book      any tutor, a free time, then the link and the WhatsApp group note
 * Reads and writes tutoringStore (tutoring-data.ts), so what the tutor sends shows here. // NEW (tutoring API).
 * ---------------------------------------------------------------------------------------------- */
import { useEffect, useRef, useState, type ReactNode } from "react";

import { words, type Lang } from "../parent/parent-data";
import { Frame, type Dev } from "../signup/signup-parts";
import { BP as B, BrandHead, PAGE } from "../parent/parent-brand";
import { useFamily } from "../signup/signup-store";
import { FamilyLiveHour } from "../live-hour/family-live-hour";
import { NOW, TODAY, TUTORS, dateLabel, dayLabel, tutorById, tutoringStore, useTutoring, whenLabel, type Tutor } from "./tutoring-data";
import {
  PACKS, PRICE_TBC, canBook, groupName, isSafetyFlag, meetingLink, packById, packEnds, packStatus, ratingDue, replyWithin,
  upcoming, type PackId, type ProblemKind, type RatingAnswer,
} from "./tutoring-rules";
import { BookSide, MentorList, MentorProfile } from "./mentors";
import { Avatar, Chip, LinkLine, Sheet, packWords, subjectWord } from "./tutoring-ui";

/** "reports": the home page, scrolled to the reports from tutors. */
export type FamilyView = "home" | "packs" | "checkout" | "mentors" | "mentor" | "book" | "rate" | "problem" | "reports";

export function FamilyTutoring({ view: view0 = "home", lang: lang0, onClose }: { view?: FamilyView; lang?: Lang; onClose: () => void }) {
  const t = useTutoring();
  const fam = useFamily();
  const child = fam.child?.name ?? "Dimas";
  const [lang, setLang] = useState<Lang>(lang0 ?? "en");
  const [dev, setDev] = useState<Dev>("desk");
  const [view, setView] = useState<FamilyView>(view0 === "rate" || view0 === "problem" || view0 === "reports" ? "home" : view0);
  const [sheet, setSheet] = useState<null | "rate" | "problem">(view0 === "rate" ? "rate" : view0 === "problem" ? "problem" : null);
  const [toast, setToast] = useState("");
  const [pick, setPick] = useState<PackId>("pack4");
  const [bookTutor, setBookTutor] = useState(t.tutorId);
  const [bookAt, setBookAt] = useState<string | null>(null);
  const [fromProfile, setFromProfile] = useState(false);
  const [booked, setBooked] = useState<string | null>(null);
  const [liveHour, setLiveHour] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const repRef = useRef<HTMLElement>(null);
  useEffect(() => {
    /* scroll only the page's own scroller (scrollIntoView would move the whole preview too) */
    const sc = scrollRef.current, el = repRef.current;
    if (view0 === "reports" && sc && el) sc.scrollTop = el.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop - 12;
  }, [view0]);
  useEffect(() => { closeRef.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => { if (!toast) return; const x = setTimeout(() => setToast(""), 3200); return () => clearTimeout(x); }, [toast]);
  useEffect(() => { if (view !== "home" || view0 !== "reports") scrollRef.current?.scrollTo({ top: 0 }); }, [view]); // eslint-disable-line react-hooks/exhaustive-deps
  const w = words(lang);
  const go = (v: FamilyView) => { setBooked(null); setBookAt(null); setFromProfile(false); setView(v); };

  const st = t.pack ? packStatus(t.pack, t.sessions, TODAY) : null;
  const due = ratingDue(t.sessions, new Set(Object.keys(t.rated)));
  const next = upcoming(t.sessions, NOW);
  const myTutor = tutorById(t.tutorId);
  const reports = t.reports.filter((r) => r.studentId === "dimas").sort((a, b) => b.at.localeCompare(a.at));
  /* the times this family can really book with a mentor */
  const taken = t.sessions.filter((s) => s.state === "booked").map((s) => s.at);
  const free = (tu: Tutor) => (st ? tu.slots.filter((at) => canBook(st, at, NOW, taken).ok) : []);
  const openLink = () => setToast(w.t("In the preview the link doesn't open. In the app it opens Zoom or Google Meet.", "Di pratinjau tautan tidak dibuka. Di aplikasi tautan membuka Zoom atau Google Meet."));
  const back = (to: FamilyView = "home", label = w.t("‹ Tutoring", "‹ Les privat")) => <button type="button" className={`${B.link} self-start`} onClick={() => go(to)}>{label}</button>;

  const notes = { title: "Tutoring (parent)", items: [
    "Live 1:1 sessions with former ASEAN scholars, sold as packs. Prices are not set yet, so every pack says \"Price to be set\".",
    "Pack sessions belong to the family: any mentor on the list, switch any time. Each pack includes app access for its period.",
    "Links are made by NextScholar (Zoom or Google Meet). Messages go in one WhatsApp group per family: parent, mentor and a NextScholar number.",
    "The rating prompt shows after the first session with each new mentor, then about every 4th session. Scores are private: only NextScholar sees them.",
    "Sample data: the 8 session pack bought on 20 Oct. Checkout takes no payment.",
  ] };

  let body: ReactNode;
  if (view === "packs") body = <Packs w={w} child={child} current={t.pack?.packId} onPick={(id) => { setPick(id); go("checkout"); }} back={back()} />;
  else if (view === "checkout") body = <Checkout w={w} id={pick} back={back("packs", w.t("‹ Packs", "‹ Paket"))} onPay={() => { tutoringStore.buy(pick); go("home"); setToast(w.t("Preview: the pack is on your account. No payment was taken.", "Pratinjau: paket sudah ada di akun Anda. Tidak ada pembayaran.")); }} />;
  else if (view === "mentors") body = <>
    {back()}
    <p className="m-0 max-w-[62ch] text-[15px] leading-[1.5] text-[#0f3d40]">{w.t(`Your sessions work with any mentor. ${child} can stay with one or try a few.`, `Sesi Anda bisa dipakai dengan mentor mana pun. ${child} bisa tetap dengan satu mentor atau mencoba beberapa.`)}</p>
    <MentorList w={w} current={t.tutorId} free={free} onOpen={(id) => { setBookTutor(id); go("mentor"); }} />
  </>;
  else if (view === "mentor") body = <MentorProfile w={w} tu={tutorById(bookTutor)} back={back("mentors", w.t("‹ All mentors", "‹ Semua mentor"))}
    side={<BookSide w={w} tu={tutorById(bookTutor)} times={free(tutorById(bookTutor))} left={st && !st.ended ? st.left : 0} mine={bookTutor === t.tutorId} onPacks={() => go("packs")}
      onBook={(at) => { go("book"); setBookAt(at ?? null); setFromProfile(true); }}
      onMakeMine={() => { const id = bookTutor; tutoringStore.switchTutor(id); setToast(w.t(`${tutorById(id).name} is your mentor now. We add them to your WhatsApp group and take ${myTutor.name} out.`, `${tutorById(id).name} sekarang mentor Anda. Kami menambahkannya ke grup WhatsApp dan mengeluarkan ${myTutor.name}.`)); }} />} />;
  else if (view === "book") body = booked
    ? <Booked w={w} id={booked} child={child} onOpen={openLink} onHome={() => go("home")} />
    : <Book w={w} child={child} st={st} tutorId={bookTutor} setTutor={setBookTutor} taken={taken} slot0={bookAt} back={fromProfile ? back("mentor", `‹ ${tutorById(bookTutor).name}`) : back()} onPacks={() => go("packs")}
        onBook={(id, at) => { const s = tutoringStore.book(id, at); setBooked(s.id); }} />;
  else body = (
    <div className="grid grid-cols-1 gap-[14px] in-[.pv-desk]:grid-cols-[1.1fr_1fr]">
      <div className="flex flex-col gap-[14px]">
        {due && (
          <section className={`${B.card} border-[#1b7f88]! shadow-[inset_0_0_0_1px_#1b7f88]`} aria-label={w.t("Quick questions", "Pertanyaan singkat")}>
            <div className="flex items-center gap-3">
              <Avatar name={tutorById(due.tutorId).name} i={TUTORS.indexOf(tutorById(due.tutorId))} />
              <div className="flex min-w-0 flex-col">
                <b className="text-[16px] font-semibold text-[#0f3d40]">{w.t(`How was ${child}'s session with ${tutorById(due.tutorId).name}?`, `Bagaimana sesi ${child} dengan ${tutorById(due.tutorId).name}?`)}</b>
                <span className="text-[13px] font-medium text-[#4e6667]">{whenLabel(due.at, lang)} · {w.t("3 quick questions, all optional", "3 pertanyaan singkat, semua boleh dilewati")}</span>
              </div>
            </div>
            <p>{w.t("Only NextScholar sees your answers. Mentors never see scores.", "Hanya NextScholar yang melihat jawaban Anda. Mentor tidak pernah melihat nilai.")}</p>
            <div className={B.row}>
              <button type="button" className={B.btn} onClick={() => setSheet("rate")}>{w.t("Answer", "Jawab")}</button>
              <button type="button" className={B.btnG} onClick={() => tutoringStore.rate(due.id, "skipped")}>{w.t("Skip", "Lewati")}</button>
            </div>
          </section>
        )}
        <section className={B.card}>
          <span className={B.eye}>{w.t("Your pack", "Paket Anda")}</span>
          {st ? (
            <>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className={B.h2}>{packWords(w, st.pack.id).name}</h2>
                {st.ended && <Chip>{w.t("Ended", "Berakhir")}</Chip>}
              </div>
              <div className="flex items-end gap-2">
                <b className="text-[40px] font-semibold leading-none tracking-[-0.02em] tabular-nums text-[#0f3d40]">{st.left}</b>
                <span className="pb-1 text-[15px] font-semibold text-[#0f3d40]">{w.t(`of ${st.pack.sessions} session${st.pack.sessions > 1 ? "s" : ""} left to book`, `dari ${st.pack.sessions} sesi tersisa untuk dipesan`)}</span>
              </div>
              <div className="h-[10px] overflow-hidden rounded-full bg-[#e6f0ef]" aria-hidden="true"><i className="block h-full rounded-full bg-[#1b7f88]" style={{ width: `${(st.used / st.pack.sessions) * 100}%` }} /></div>
              {/* U-16: one end date, said once for booking and once for the app (no countdown chip) */}
              {!st.ended && st.left > 0 && <p className="font-semibold">{w.t(`Book your ${st.left} remaining session${st.left > 1 ? "s" : ""} by ${dateLabel(st.ends, lang)}.`, `Pesan ${st.left} sesi yang tersisa paling lambat ${dateLabel(st.ends, lang)}.`)}</p>}
              {!st.ended && <p>{w.t(`Your pack also includes the full app until ${dateLabel(st.ends, lang)}.`, `Paket Anda juga sudah termasuk aplikasi lengkap sampai ${dateLabel(st.ends, lang)}.`)}</p>}
              <dl className={B.dl}>
                <dt>{w.t("Used", "Terpakai")}</dt><dd>{w.t(`${st.used} booked or done`, `${st.used} dipesan atau selesai`)}</dd>
              </dl>
              <div className={B.row}>
                <button type="button" className={B.btn} disabled={st.left === 0} onClick={() => go("book")}>{w.t("Book a session", "Pesan sesi")}</button>
                <button type="button" className={B.btnG} onClick={() => go("packs")}>{st.left === 0 ? w.t("Get a new pack", "Beli paket baru") : w.t("See packs", "Lihat paket")}</button>
              </div>
              {st.left === 0 && <p className={B.fine}>{st.ended ? w.t("This pack has ended.", "Paket ini sudah berakhir.") : w.t("Every session in this pack is booked.", "Semua sesi di paket ini sudah dipesan.")}</p>}
            </>
          ) : (
            <>
              <p>{w.t(`No pack yet. Start with Try 1 to see if it suits ${child}.`, `Belum ada paket. Mulai dengan Coba 1 untuk melihat apakah cocok untuk ${child}.`)}</p>
              <button type="button" className={`${B.btn} self-start`} onClick={() => go("packs")}>{w.t("See packs", "Lihat paket")}</button>
            </>
          )}
        </section>
        <section className={B.card}>
          <h2 className={B.h2}>{w.t("Coming up", "Jadwal berikutnya")}</h2>
          {next.length === 0 && <p>{w.t("Nothing booked yet.", "Belum ada yang dipesan.")}</p>}
          {next.map((s) => {
            const tu = tutorById(s.tutorId);
            return (
              <div key={s.id} className="flex flex-col gap-2 border-b border-[#e4e1d8] pb-3 last:border-b-0 last:pb-0">
                <div className="flex items-center gap-3">
                  <Avatar name={tu.name} i={TUTORS.indexOf(tu)} size={38} />
                  <div className="flex min-w-0 flex-col"><b className="text-[15px] font-semibold text-[#0f3d40]">{whenLabel(s.at, lang)}</b><span className="text-[13px] font-medium text-[#4e6667]">{tu.name} · {w.t("1 hour", "1 jam")}</span></div>
                </div>
                <LinkLine w={w} provider={tu.provider} link={meetingLink(s.id, tu.provider)} onOpen={openLink} />
              </div>
            );
          })}
          <p className={B.fine}>{w.t(`Messages about sessions go in your family WhatsApp group: "${groupName(child, myTutor.name)}". You, the mentor and a NextScholar number are in it.`, `Pesan tentang sesi ada di grup WhatsApp keluarga: "${groupName(child, myTutor.name)}". Isinya Anda, mentor, dan nomor NextScholar.`)}</p>
        </section>
        <section className={B.card}>
          <h2 className={B.h2}>{w.t("Weekly live hour", "Sesi langsung mingguan")}</h2>
          <p>{w.t(`One hour a week online with a mentor and other students. ${child} can ask questions or just listen.`, `Satu jam seminggu secara online bersama mentor dan siswa lain. ${child} boleh bertanya atau hanya mendengarkan.`)}</p>
          <button type="button" className={B.btnG} onClick={() => setLiveHour(true)}>{w.t("See the dates", "Lihat tanggalnya")}</button>
        </section>
        <section className={B.card}>
          <h2 className={B.h2}>{w.t("Your mentor", "Mentor Anda")}</h2>
          <div className="flex items-center gap-3">
            <Avatar name={myTutor.name} i={TUTORS.indexOf(myTutor)} />
            <div className="flex min-w-0 flex-col"><b className="text-[16px] font-semibold text-[#0f3d40]">{myTutor.name}</b><span className="text-[13px] font-medium text-[#4e6667]">{myTutor.school} · {w.t(`ASEAN Scholar from ${myTutor.year}`, `Penerima Beasiswa ASEAN sejak ${myTutor.year}`)}</span></div>
          </div>
          <p>{w.t("Pack sessions can be used with any mentor on our list. You can switch at any time.", "Sesi paket bisa dipakai dengan mentor mana pun di daftar kami. Anda bisa ganti kapan saja.")}</p>
          <div className={B.row}><button type="button" className={B.btnG} onClick={() => { setBookTutor(t.tutorId); go("mentor"); }}>{w.t("See profile", "Lihat profil")}</button><button type="button" className={B.btnG} onClick={() => go("mentors")}>{w.t("See all mentors or switch", "Lihat semua mentor atau ganti")}</button></div>
        </section>
      </div>
      <div className="flex flex-col gap-[14px]">
        <section ref={repRef} className={`${B.card} scroll-mt-3`}>
          <h2 className={B.h2}>{w.t("Reports from mentors", "Laporan dari mentor")}</h2>
          <p className={B.fine}>{w.t("After every session the mentor writes what you need to know.", "Setelah setiap sesi, mentor menulis hal yang perlu Anda ketahui.")}</p>
          {reports.length === 0 && <p>{w.t("No reports yet.", "Belum ada laporan.")}</p>}
          {reports.map((r, i) => {
            const ses = t.sessions.find((s) => s.id === r.sessionId);
            return (
              <details key={r.id} open={i === 0} className="rounded-[12px] border border-[#e4e1d8] bg-white px-[14px] py-[10px] [&_p]:text-[14px]!">
                <summary className="flex min-h-9 cursor-pointer flex-wrap items-center gap-x-2 text-[15px] font-semibold text-[#0f3d40]">
                  {tutorById(r.tutorId).name} · {dayLabel(ses?.at ?? r.at, lang)}{r.at === NOW && <Chip tone="amber">{w.t("New", "Baru")}</Chip>}
                </summary>
                {/* U-17: the notes are only in English, so the label says so in both languages */}
                <span className={`${B.eye} mt-2 block`}>{w.t("Mentor's notes (in English)", "Catatan mentor (dalam bahasa Inggris)")}</span>
                <dl className={`${B.dl} mt-1`}>
                  <dt>{w.t("What we did", "Yang dikerjakan")}</dt><dd lang="en">{r.did}</dd>
                  <dt>{w.t("Went well", "Yang berjalan baik")}</dt><dd lang="en">{r.wentWell}</dd>
                  <dt>{w.t("To practise", "Untuk dilatih")}</dt><dd lang="en">{r.practise}</dd>
                  <dt>{w.t("Next time", "Sesi berikutnya")}</dt><dd lang="en">{r.next}</dd>
                </dl>
              </details>
            );
          })}
        </section>
        <section className={B.card}>
          <h2 className={B.h2}>{w.t("How sessions stay safe", "Cara sesi tetap aman")}</h2>
          <ul className="m-0 flex list-disc flex-col gap-[6px] pl-[18px] text-[15px] leading-[1.45] text-[#0f3d40]">
            <li>{w.t("Sessions run on Zoom or Google Meet, with links NextScholar makes. They are shown here.", "Sesi lewat Zoom atau Google Meet, dengan tautan buatan NextScholar. Tautannya ada di sini.")}</li>
            <li>{w.t("Messages go in one WhatsApp group: you, the mentor and NextScholar.", "Pesan lewat satu grup WhatsApp: Anda, mentor, dan NextScholar.")}</li>
            <li>{w.t(`Mentors never chat with ${child} on their own. If a mentor contacts ${child} privately, please tell us.`, `Mentor tidak pernah mengobrol sendiri dengan ${child}. Jika mentor menghubungi ${child} secara pribadi, mohon beri tahu kami.`)}</li>
          </ul>
          <button type="button" className={`${B.link} self-start`} onClick={() => setSheet("problem")}>{w.t("Report a problem", "Laporkan masalah")}</button>
        </section>
      </div>
    </div>
  );

  const titles: Record<FamilyView, [string, string]> = {
    home: [`Tutoring for ${child}`, `Les privat untuk ${child}`], packs: ["Packs", "Paket"], checkout: ["Checkout", "Pembayaran"],
    mentors: ["Our mentors", "Mentor kami"], mentor: ["", ""], book: ["Book a session", "Pesan sesi"], rate: ["", ""], problem: ["", ""], reports: ["", ""],
  };
  const sheetEl = sheet === "rate" && due ? <RateSheet w={w} child={child} tutor={tutorById(due.tutorId)} at={due.at} onClose={() => setSheet(null)} onSkip={() => { tutoringStore.rate(due.id, "skipped"); setSheet(null); }}
      onSend={(a0) => { const a = { ...a0, sessionId: due.id }; tutoringStore.rate(due.id, a); setSheet(null); if (isSafetyFlag(a)) tutoringStore.report({ kind: "safety", text: a.note ?? "", at: NOW, sessionId: due.id }); setToast(isSafetyFlag(a) ? w.t("Thank you. Our team reads this today and will call you.", "Terima kasih. Tim kami membacanya hari ini dan akan menelepon Anda.") : w.t("Thank you. Only NextScholar sees this.", "Terima kasih. Hanya NextScholar yang melihat ini.")); }} />
    : sheet === "problem" ? <ProblemSheet w={w} child={child} onClose={() => setSheet(null)} onSend={(k, text) => { tutoringStore.report({ kind: k, text, at: NOW }); setSheet(null); setToast(replyWithin(k) === "same-day" ? w.t("Sent. Our team reads safety reports the same day.", "Terkirim. Tim kami membaca laporan keamanan di hari yang sama.") : w.t("Sent. We reply within 2 working days.", "Terkirim. Kami membalas dalam 2 hari kerja.")); }} />
    : null;

  if (liveHour) return <FamilyLiveHour lang={lang} onClose={onClose} onBack={() => setLiveHour(false)} onProblem={() => { setLiveHour(false); setSheet("problem"); }} />;
  return (
    <Frame title="Tutoring (parent)" sub="Signed in as the parent. Brand look, EN / ID." lang={lang} setLang={setLang} dev={dev} setDev={setDev}
      url="nextscholar.id/parent/tutoring" notes={notes} toast={toast} onClose={onClose} closeRef={closeRef} scrollRef={scrollRef} sheet={sheetEl}>
      <div className={PAGE}>
      <BrandHead w={w} setLang={setLang} tag={w.t("Parent", "Orang tua")} />
      <main className="mx-auto box-border flex w-full max-w-[900px] flex-col gap-4 p-4 animate-[li-pvfade_.35s_ease_both] motion-reduce:animate-none in-[.pv-desk]:px-6 in-[.pv-desk]:py-6">
        {view !== "mentor" && <div className="flex flex-col gap-1">
          {view === "home" && <span className={B.eye}>{w.t("Live 1:1 sessions with former ASEAN scholars", "Sesi langsung 1:1 dengan alumni Beasiswa ASEAN")}</span>}
          <h1 className={B.h1}>{w.t(...titles[view])}</h1>
        </div>}
        {body}
        {view !== "home" && <button type="button" className={`${B.link} self-start text-[14px]!`} onClick={() => setSheet("problem")}>{w.t("Report a problem", "Laporkan masalah")}</button>}
      </main>
      </div>
    </Frame>
  );
}

/* ---------------- packs and checkout ---------------- */

function Packs({ w, child, current, onPick, back }: { w: ReturnType<typeof words>; child: string; current?: PackId; onPick: (id: PackId) => void; back: ReactNode }) {
  const [iv, setIv] = useState<PackId>("interview3");
  const lessons = PACKS.filter((p) => p.kind === "lessons");
  const card = (id: PackId, extra?: ReactNode) => {
    const p = packById(id), pw = packWords(w, id);
    return (
      <section key={id} className={`${B.card} ${id === "pack12" ? "border-[#1b7f88]! shadow-[inset_0_0_0_1px_#1b7f88]" : ""}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className={B.h2}>{pw.name}</h2>
          {current === id && <Chip tone="teal">{w.t("Your pack", "Paket Anda")}</Chip>}
        </div>
        {extra}
        <p>{pw.line}</p>
        <ul className="m-0 flex list-disc flex-col gap-1 pl-[18px] text-[14px] leading-[1.45] text-[#0f3d40]">
          <li>{p.kind === "interview" ? w.t(`${p.sessions} mock interviews with a former scholar`, `${p.sessions} wawancara latihan dengan alumni`) : w.t(`${p.sessions} live 1:1 session${p.sessions > 1 ? "s" : ""}, 1 hour each`, `${p.sessions} sesi langsung 1:1, masing-masing 1 jam`)}</li>
          <li>{pw.within}</li>
          <li>{w.t("App access for the same period", "Akses aplikasi untuk periode yang sama")}</li>
          <li>{w.t("Any mentor on our list, switch any time", "Mentor mana pun di daftar kami, ganti kapan saja")}</li>
          <li>{w.t("A report for you after every session", "Laporan untuk Anda setelah setiap sesi")}</li>
        </ul>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-[#e4e1d8] pt-3">
          <b className="text-[15px] font-semibold text-[#4e6667]">{PRICE_TBC[w.lang]}</b>
          <button type="button" className={B.btn} onClick={() => onPick(id)}>{w.t("Choose", "Pilih")}</button>
        </div>
      </section>
    );
  };
  return (
    <>
      {back}
      <p className="m-0 text-[15px] leading-[1.5] text-[#0f3d40]">{w.t(`Sessions belong to your family, not to one mentor. ${child} can learn with any mentor on our list.`, `Sesi adalah milik keluarga Anda, bukan satu mentor. ${child} bisa belajar dengan mentor mana pun di daftar kami.`)}</p>
      <div className="grid grid-cols-1 gap-[14px] in-[.pv-desk]:grid-cols-3">
        {lessons.map((p) => card(p.id))}
        {card(iv, (
          <span className="inline-flex self-start gap-[2px] rounded-full border border-[#e4e1d8] bg-white p-[2px]" role="group" aria-label={w.t("Interviews", "Wawancara")}>
            {(["interview2", "interview3"] as const).map((x) => (
              <button key={x} type="button" aria-pressed={iv === x} onClick={() => setIv(x)} className="min-h-9 cursor-pointer rounded-full px-3 text-[13px] font-semibold text-[#4e6667] in-[[data-compact]]:min-h-11 aria-pressed:bg-[#0f3d40] aria-pressed:text-white">{x === "interview2" ? w.t("2 interviews", "2 wawancara") : w.t("3 interviews", "3 wawancara")}</button>
            ))}
          </span>
        ))}
      </div>
      <p className={B.fine}>{w.t("Prices are still being set. No refunds once a pack is paid, but you can cancel a plan any time.", "Harga masih ditentukan. Tidak ada pengembalian dana setelah paket dibayar, tetapi Anda bisa membatalkan paket kapan saja.")}</p>
    </>
  );
}

const METHODS: { k: string; en: string; id: string; sub: [string, string] }[] = [
  { k: "qris", en: "QRIS", id: "QRIS", sub: ["Scan with any banking or e-wallet app", "Pindai dengan aplikasi bank atau dompet digital apa pun"] },
  { k: "wallet", en: "E-wallet", id: "Dompet digital", sub: ["GoPay, OVO, DANA, ShopeePay", "GoPay, OVO, DANA, ShopeePay"] },
  { k: "bank", en: "Bank transfer", id: "Transfer bank", sub: ["Virtual account: BCA, Mandiri, BNI, BRI", "Virtual account: BCA, Mandiri, BNI, BRI"] },
  { k: "card", en: "Card", id: "Kartu", sub: ["Visa, Mastercard", "Visa, Mastercard"] },
];

function Checkout({ w, id, back, onPay }: { w: ReturnType<typeof words>; id: PackId; back: ReactNode; onPay: () => void }) {
  const [m, setM] = useState("qris");
  const p = packById(id), pw = packWords(w, id), ends = packEnds(p, TODAY);
  return (
    <>
      {back}
      <div className={B.soft} role="note"><p><b>{w.t("This is a preview: no payment is taken.", "Ini pratinjau: tidak ada pembayaran.")}</b></p></div>
      <div className="grid grid-cols-1 gap-[14px] in-[.pv-desk]:grid-cols-[1fr_1fr]">
        <section className={B.card}>
          <span className={B.eye}>{w.t("Your order", "Pesanan Anda")}</span>
          <h2 className={B.h2}>{pw.name}</h2>
          <dl className={B.dl}>
            <dt>{w.t("Sessions", "Sesi")}</dt><dd>{p.sessions}</dd>
            <dt>{w.t("Use by", "Pakai sampai")}</dt><dd>{dateLabel(ends, w.lang)}</dd>
            <dt>{w.t("App access", "Akses aplikasi")}</dt><dd>{w.t(`Included until ${dateLabel(ends, w.lang)}`, `Termasuk sampai ${dateLabel(ends, w.lang)}`)}</dd>
            <dt>{w.t("Price", "Harga")}</dt><dd>{PRICE_TBC[w.lang]}</dd>
          </dl>
          <p className={B.fine}>{w.t("No refunds once paid. You can cancel a plan any time.", "Tidak ada pengembalian dana setelah dibayar. Anda bisa membatalkan paket kapan saja.")}</p>
        </section>
        <section className={B.card}>
          <span className={B.eye}>{w.t("Pay with", "Bayar dengan")}</span>
          <div className="flex flex-col gap-2" role="radiogroup" aria-label={w.t("Payment method", "Metode pembayaran")}>
            {METHODS.map((x) => (
              <button key={x.k} type="button" role="radio" aria-checked={m === x.k} className={B.pick} onClick={() => setM(x.k)}>
                <b>{w.t(x.en, x.id)}</b><small>{w.t(...x.sub)}</small>
              </button>
            ))}
          </div>
          <button type="button" className={B.btnWide} onClick={onPay}>{w.t("Pay (preview, nothing is charged)", "Bayar (pratinjau, tidak ada tagihan)")}</button>
          <p className={B.fine}>{w.t("Payments go through our payment partner. NextScholar never sees your card or bank details.", "Pembayaran lewat mitra pembayaran kami. NextScholar tidak pernah melihat data kartu atau bank Anda.")}</p>
        </section>
      </div>
    </>
  );
}

/* ---------------- booking ---------------- */

function Book({ slot0, w, child, st, tutorId, setTutor, taken, back, onBook, onPacks }: {
  /** A time already picked on the mentor's profile. */
  slot0?: string | null;
  w: ReturnType<typeof words>; child: string; st: ReturnType<typeof packStatus> | null; tutorId: string; setTutor: (id: string) => void; taken: string[];
  back: ReactNode; onBook: (tutorId: string, at: string) => void; onPacks: () => void;
}) {
  const [slot, setSlot] = useState<string | null>(slot0 ?? null);
  const tu = tutorById(tutorId);
  if (!st || st.left === 0) return (
    <>
      {back}
      <section className={B.card}><p>{!st ? w.t("Get a pack first, then book any mentor.", "Beli paket dulu, lalu pesan mentor mana pun.") : st.ended ? w.t("Your pack has ended. A new pack starts from the day you get it.", "Paket Anda sudah berakhir. Paket baru mulai dari hari Anda membelinya.") : w.t("Every session in your pack is booked.", "Semua sesi di paket Anda sudah dipesan.")}</p>
        <button type="button" className={`${B.btn} self-start`} onClick={onPacks}>{w.t("See packs", "Lihat paket")}</button></section>
    </>
  );
  const why = (at: string) => { const c = canBook(st, at, NOW, taken); return c.ok ? null : c.why; };
  return (
    <>
      {back}
      <p className="m-0 text-[15px] font-bold text-[#0f3d40]">{w.t(`${st.left} sessions left · use by ${dateLabel(st.ends, w.lang)}`, `${st.left} sesi tersisa · pakai sampai ${dateLabel(st.ends, w.lang)}`)}</p>
      <section className={B.card}>
        <span className={B.eye}>{w.t("1. Mentor", "1. Mentor")}</span>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={w.t("Mentor", "Mentor")}>
          {TUTORS.map((x, i) => (
            <button key={x.id} type="button" role="radio" aria-checked={x.id === tutorId} onClick={() => { setTutor(x.id); setSlot(null); }}
              className={`${B.pick} flex-row! items-center gap-2!`}>
              <Avatar name={x.name} i={i} size={30} /><b>{x.name}</b>
            </button>
          ))}
        </div>
        <span className="text-[13px] font-medium text-[#4e6667]">{tu.subjects.map((s) => subjectWord(w, s)).join(", ")} · {w.t(`${tu.sessionsTaught} sessions taught`, `${tu.sessionsTaught} sesi diajar`)}</span>
      </section>
      <section className={B.card}>
        <span className={B.eye}>{w.t("2. Time (1 hour, Jakarta time)", "2. Waktu (1 jam, WIB)")}</span>
        <div className="grid grid-cols-2 gap-2 in-[.pv-desk]:grid-cols-3" role="radiogroup" aria-label={w.t("Time", "Waktu")}>
          {tu.slots.map((at) => {
            const no = why(at);
            return (
              <button key={at} type="button" role="radio" aria-checked={slot === at} disabled={!!no} onClick={() => setSlot(at)} className={`${B.pick} disabled:cursor-not-allowed disabled:opacity-50`}>
                <b>{dayLabel(at, w.lang)}</b><small>{at.slice(11, 16).replace(":", w.lang === "id" ? "." : ":")} WIB{no === "taken" ? ` · ${w.t("already yours", "sudah dipesan")}` : no === "after-end" ? ` · ${w.t("after your pack ends", "setelah paket berakhir")}` : ""}</small>
              </button>
            );
          })}
        </div>
      </section>
      <section className={B.card}>
        <p>{w.t(`NextScholar makes the ${tu.provider === "meet" ? "Google Meet" : "Zoom"} link and shows it here and in ${child}'s app. Messages go in your family WhatsApp group.`, `NextScholar membuat tautan ${tu.provider === "meet" ? "Google Meet" : "Zoom"} dan menampilkannya di sini dan di aplikasi ${child}. Pesan lewat grup WhatsApp keluarga.`)}</p>
        <button type="button" className={B.btnWide} disabled={!slot} onClick={() => slot && onBook(tu.id, slot)}>{slot ? w.t(`Book ${whenLabel(slot, "en")} with ${tu.name}`, `Pesan ${whenLabel(slot, "id")} dengan ${tu.name}`) : w.t("Pick a time", "Pilih waktu")}</button>
        <p className={B.fine}>{w.t("Uses 1 session from your pack.", "Memakai 1 sesi dari paket Anda.")}</p>
      </section>
    </>
  );
}

function Booked({ w, id, child, onOpen, onHome }: { w: ReturnType<typeof words>; id: string; child: string; onOpen: () => void; onHome: () => void }) {
  const t = useTutoring();
  const s = t.sessions.find((x) => x.id === id);
  if (!s) return null;
  const tu = tutorById(s.tutorId);
  return (
    <section className={B.card} role="status">
      <span className={B.eye}>{w.t("Booked", "Sudah dipesan")}</span>
      <h2 className={B.h2}>{whenLabel(s.at, w.lang)} · {tu.name}</h2>
      <LinkLine w={w} provider={tu.provider} link={meetingLink(s.id, tu.provider)} onOpen={onOpen} />
      <ul className="m-0 flex list-disc flex-col gap-[6px] pl-[18px] text-[15px] leading-[1.45] text-[#0f3d40]">
        <li>{w.t(`${child} sees the same link in the app, under Me > Mentors. It works from 10 minutes before.`, `${child} melihat tautan yang sama di aplikasi, di Saya > Mentor. Bisa dipakai 10 menit sebelumnya.`)}</li>
        <li>{w.t(`We posted the time in your WhatsApp group "${groupName(child, tu.name)}" (you, ${tu.name} and NextScholar).`, `Kami mengirim jadwal ke grup WhatsApp "${groupName(child, tu.name)}" (Anda, ${tu.name}, dan NextScholar).`)}</li>
        <li>{w.t(`${tu.name} never messages ${child} privately. If that happens, please report it.`, `${tu.name} tidak pernah mengirim pesan pribadi ke ${child}. Jika itu terjadi, mohon laporkan.`)}</li>
      </ul>
      <button type="button" className={`${B.btn} self-start`} onClick={onHome}>{w.t("Done", "Selesai")}</button>
    </section>
  );
}

/* ---------------- the private rating prompt and problem reports ---------------- */

function RateSheet({ w, child, tutor, at, onClose, onSkip, onSend }: { w: ReturnType<typeof words>; child: string; tutor: Tutor; at: string; onClose: () => void; onSkip: () => void; onSend: (a: RatingAnswer) => void }) {
  const [helpful, setHelpful] = useState<RatingAnswer["helpful"]>();
  const [again, setAgain] = useState<boolean>();
  const [unc, setUnc] = useState<boolean>();
  const [note, setNote] = useState("");
  const yn = (v: boolean | undefined, set: (b: boolean) => void, label: string) => (
    <span className="inline-flex gap-2" role="radiogroup" aria-label={label}>
      {[true, false].map((b) => <button key={String(b)} type="button" role="radio" aria-checked={v === b} onClick={() => set(b)} className={`${B.pick} min-w-[84px] items-center py-2!`}><b>{b ? w.t("Yes", "Ya") : w.t("No", "Tidak")}</b></button>)}
    </span>
  );
  return (
    <Sheet label={w.t("Quick questions", "Pertanyaan singkat")} onClose={onClose}>
      <div className="flex items-center justify-between gap-2"><h2 className={B.h2}>{w.t(`${child} with ${tutor.name}`, `${child} dengan ${tutor.name}`)}</h2><button type="button" className={B.link} onClick={onSkip}>{w.t("Skip", "Lewati")}</button></div>
      <p className={B.fine}>{whenLabel(at, w.lang)} · {w.t("Every question is optional. Only NextScholar sees your answers.", "Semua pertanyaan boleh dilewati. Hanya NextScholar yang melihat jawaban Anda.")}</p>
      <div className="flex flex-col gap-2">
        <b className="text-[15px] font-semibold text-[#0f3d40]">{w.t("1. How helpful was the session?", "1. Seberapa membantu sesinya?")}</b>
        <span className="flex flex-wrap gap-2" role="radiogroup" aria-label={w.t("How helpful, 1 to 5", "Seberapa membantu, 1 sampai 5")}>
          {([1, 2, 3, 4, 5] as const).map((n) => <button key={n} type="button" role="radio" aria-checked={helpful === n} onClick={() => setHelpful(n)} className={`${B.pick} h-11 w-11 items-center justify-center p-0!`}><b>{n}</b></button>)}
        </span>
        <span className="flex justify-between text-[12px] font-medium text-[#4e6667] in-[.pv-desk]:w-[260px]"><span>{w.t("Not really", "Kurang")}</span><span>{w.t("Very", "Sangat")}</span></span>
      </div>
      <div className="flex flex-col gap-2"><b className="text-[15px] font-semibold text-[#0f3d40]">{w.t(`2. Would you book ${tutor.name} again?`, `2. Apakah Anda akan memesan ${tutor.name} lagi?`)}</b>{yn(again, setAgain, w.t("Book again", "Pesan lagi"))}</div>
      <div className="flex flex-col gap-2"><b className="text-[15px] font-semibold text-[#0f3d40]">{w.t("3. Was anything uncomfortable?", "3. Apakah ada yang membuat tidak nyaman?")}</b>{yn(unc, setUnc, w.t("Anything uncomfortable", "Ada yang tidak nyaman"))}
        {unc && (
          <label className={B.fld}>{w.t("What happened? Our team reads this today.", "Apa yang terjadi? Tim kami membacanya hari ini.")}
            <textarea className={`${B.input} min-h-[88px]`} value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
        )}
      </div>
      <button type="button" className={B.btnWide} onClick={() => onSend({ sessionId: "", helpful, bookAgain: again, uncomfortable: unc, note: unc ? note : undefined })}>{w.t("Send", "Kirim")}</button>
    </Sheet>
  );
}

function ProblemSheet({ w, child, onClose, onSend }: { w: ReturnType<typeof words>; child: string; onClose: () => void; onSend: (k: ProblemKind, text: string) => void }) {
  const [k, setK] = useState<ProblemKind | null>(null);
  const [text, setText] = useState("");
  const opts: [ProblemKind, string, string][] = [
    ["safety", w.t("A safety worry", "Kekhawatiran keamanan"), w.t(`For example a mentor contacting ${child} privately, or anything that felt wrong. Read the same day.`, `Misalnya mentor menghubungi ${child} secara pribadi, atau hal yang terasa tidak benar. Dibaca di hari yang sama.`)],
    ["session", w.t("A session problem", "Masalah sesi"), w.t("The mentor didn't come, the link didn't work, or the time was wrong.", "Mentor tidak datang, tautan tidak jalan, atau waktunya salah.")],
    ["other", w.t("Something else", "Hal lain"), w.t("Anything else about tutoring or your pack.", "Hal lain tentang les privat atau paket Anda.")],
  ];
  return (
    <Sheet label={w.t("Report a problem", "Laporkan masalah")} onClose={onClose}>
      <div className="flex items-center justify-between gap-2"><h2 className={B.h2}>{w.t("Report a problem", "Laporkan masalah")}</h2><button type="button" className={B.link} onClick={onClose}>{w.t("Cancel", "Batal")}</button></div>
      <p>{w.t("This goes to the NextScholar team, not to the mentor.", "Ini dikirim ke tim NextScholar, bukan ke mentor.")}</p>
      <div className="flex flex-col gap-2" role="radiogroup" aria-label={w.t("What is it about?", "Tentang apa?")}>
        {opts.map(([key, title, line]) => <button key={key} type="button" role="radio" aria-checked={k === key} className={B.pick} onClick={() => setK(key)}><b>{title}</b><small>{line}</small></button>)}
      </div>
      <label className={B.fld}>{w.t("Tell us what happened", "Ceritakan apa yang terjadi")}
        <textarea className={`${B.input} min-h-[88px]`} value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      <button type="button" className={B.btnWide} disabled={!k} onClick={() => k && onSend(k, text)}>{w.t("Send to NextScholar", "Kirim ke NextScholar")}</button>
      <p className={B.fine}>{w.t("If your child is in danger right now, call 112.", "Jika anak Anda dalam bahaya saat ini, hubungi 112.")}</p>
    </Sheet>
  );
}
