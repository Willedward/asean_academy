"use client";

/* ------------------------------------------------------------------------------------------------
 * Changing a tutoring session, for the family (brand look, EN / ID; 23 Dec 2026). The Tutoring page's "Coming up"
 * gets Move and Cancel on each session, plus three states it had no screen for:
 *   late      less than 24 hours to go: ask in the WhatsApp group instead
 *   no-show   10 minutes after the start: "The mentor hasn't come", the session goes back to the pack
 *   used-up   every session in the pack is booked or done (and "ended" when the last day has passed)
 * Works on its own copy of the sample sessions, so the main Tutoring page is not changed. Rules in
 * session-change-rules.ts. // NEW (tutoring API: bookings, changes, no-show reports).
 * ---------------------------------------------------------------------------------------------- */
import { useEffect, useRef, useState } from "react";

import { words, type Lang, type Words } from "../parent/parent-data";
import { BP as B, BrandHead, PAGE } from "../parent/parent-brand";
import { Frame, type Dev } from "../signup/signup-parts";
import { useFamily } from "../signup/signup-store";
import { NOW, TODAY, TUTORS, dateLabel, sampleTutoring, tutorById, whenLabel } from "./tutoring-data";
import { groupName, meetingLink, packStatus, upcoming, type FamilyPack } from "./tutoring-rules";
import {
  FREE_CHANGE_HOURS, canChange, cancelSession, moveChoices, moveSession, packState, unusedAtEnd, waitingIn, type ChangedSession,
} from "./session-change-rules";
import { Avatar, Chip, LinkLine, Sheet, packWords } from "./tutoring-ui";

export type SessionChangeView = "list" | "move" | "cancel" | "late" | "no-show" | "used-up" | "ended";
export const SESSION_CHANGE_VIEWS: SessionChangeView[] = ["list", "move", "cancel", "late", "no-show", "used-up", "ended"];

const PACK8: FamilyPack = { packId: "pack8", bought: "2026-10-20" };
/** The sample for each demo state, on top of the Tutoring page's sessions (s1 to s5, the 8 session pack). */
function sample(view: SessionChangeView): { pack: FamilyPack; sessions: ChangedSession[]; today: string; now: string } {
  const base: ChangedSession[] = sampleTutoring().sessions.map((s) => ({ ...s }));
  const late: ChangedSession = { id: "s6", tutorId: "bayu", at: "2026-11-04T10:00", state: "booked", pack: PACK8.bought };
  if (view === "no-show") return { pack: PACK8, today: TODAY, now: NOW, sessions: [...base, { id: "s7", tutorId: "bayu", at: "2026-11-03T15:45", state: "booked", pack: PACK8.bought }] };
  if (view === "used-up") return { pack: PACK8, today: TODAY, now: NOW, sessions: [...base, late,
    { id: "s7", tutorId: "rina", at: "2026-11-10T16:00", state: "booked", pack: PACK8.bought }, { id: "s8", tutorId: "rina", at: "2026-11-14T10:00", state: "booked", pack: PACK8.bought }] };
  /* ended: the same pack seen on 21 Dec, the day after its last day, with 2 sessions never booked */
  if (view === "ended") return { pack: PACK8, today: "2026-12-21", now: "2026-12-21T10:00", sessions: [...base.map((s) => ({ ...s, state: "done" as const })), { ...late, state: "done" }] };
  return { pack: PACK8, today: TODAY, now: NOW, sessions: [...base, late] };
}

export function SessionChanges({ view: view0 = "list", lang: lang0, onClose }: { view?: SessionChangeView; lang?: Lang; onClose: () => void }) {
  const fam = useFamily();
  const child = fam.child?.name ?? "Dimas";
  const [lang, setLang] = useState<Lang>(lang0 ?? "en");
  const [dev, setDev] = useState<Dev>("desk");
  const [{ pack, today, now }] = useState(() => sample(view0));
  const [sessions, setSessions] = useState<ChangedSession[]>(() => sample(view0).sessions);
  const [sheet, setSheet] = useState<null | { kind: "move" | "cancel" | "late"; id: string } | { kind: "rebook"; tutorId: string }>(() =>
    view0 === "move" || view0 === "cancel" ? { kind: view0, id: "s5" } : view0 === "late" ? { kind: "late", id: "s6" } : null);
  const [missed, setMissed] = useState<string | null>(null);
  const [toast, setToast] = useState("");
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { closeRef.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => { if (!toast) return; const x = setTimeout(() => setToast(""), 3600); return () => clearTimeout(x); }, [toast]);
  const w = words(lang);

  const st = packStatus(pack, sessions, today), ps = packState(st);
  const next = upcoming(sessions, now) as ChangedSession[]; // the same objects, filtered and sorted
  const waiting = waitingIn(sessions, now);
  const byId = (id: string) => sessions.find((s) => s.id === id)!;
  const openLink = () => setToast(w.t("In the preview the link doesn't open. In the app it opens Zoom or Google Meet.", "Di pratinjau tautan tidak dibuka. Di aplikasi tautan membuka Zoom atau Google Meet."));
  const myGroup = groupName(child, tutorById("rina").name);

  const notes = { title: "Changing a session (parent)", items: [
    `Move or cancel is free up to ${FREE_CHANGE_HOURS} hours before. A cancelled session goes back to the pack. The 24 hours is our assumption, to confirm with Alvaro.`,
    "Later than that, the family asks in their WhatsApp group, so the mentor hears it from a person.",
    "\"The mentor hasn't come\" shows 10 minutes after the start. The session goes back to the pack and the team writes the same day.",
    "Used up: every session is booked or done. Cancelling one early gives it back. Ended: sessions not booked by the last day are gone.",
    "Sample data, on its own copy: the main Tutoring page doesn't change.",
  ] };

  let sheetEl = null;
  if (sheet?.kind === "rebook") {
    const tu = tutorById(sheet.tutorId);
    const times = moveChoices(pack, sessions, "", tu.slots, now, today);
    sheetEl = <Sheet label={w.t("Book another time", "Pesan waktu lain")} onClose={() => setSheet(null)}>
      <h2 className={B.h2}>{w.t(`Book another time with ${tu.name}`, `Pesan waktu lain dengan ${tu.name}`)}</h2>
      <Times w={w} lang={lang} times={times} onPick={(at) => { setSessions((l) => [...l, { id: `r-${at}`, tutorId: tu.id, at, state: "booked", pack: pack.bought }]); setSheet(null); setMissed(null); setToast(w.t(`Booked: ${whenLabel(at, "en")}.`, `Sudah dipesan: ${whenLabel(at, "id")}.`)); }} />
      <button type="button" className={B.btnG} onClick={() => setSheet(null)}>{w.t("Not now", "Nanti saja")}</button>
    </Sheet>;
  } else if (sheet) {
    const s = byId(sheet.id), tu = tutorById(s.tutorId);
    const head = <div className="flex items-center gap-3"><Avatar name={tu.name} i={TUTORS.indexOf(tu)} size={38} /><div className="flex min-w-0 flex-col"><b className="text-[16px] font-semibold">{whenLabel(s.at, lang)}</b><span className="text-[13px] font-medium text-[#4e6667]">{tu.name} · {w.t("1 hour", "1 jam")}</span></div></div>;
    if (sheet.kind === "late") sheetEl = <Sheet label={w.t("Less than 24 hours to go", "Kurang dari 24 jam lagi")} onClose={() => setSheet(null)}>
      <h2 className={B.h2}>{w.t("Less than 24 hours to go", "Kurang dari 24 jam lagi")}</h2>
      {head}
      <p>{w.t(`${tu.name} has already set this time aside, so changes this late go through a person. Write in your WhatsApp group and we'll sort it out with ${tu.name}.`, `${tu.name} sudah menyiapkan waktu ini, jadi perubahan mendadak kami urus langsung. Silakan tulis di grup WhatsApp, nanti kami bicarakan dengan ${tu.name}.`)}</p>
      <p className={B.fine}>{w.t(`If the session can't be moved, it still counts as used. Your group: "${myGroup}".`, `Kalau sesi tidak bisa dipindah, sesi tetap terhitung terpakai. Grup Anda: "${myGroup}".`)}</p>
      <button type="button" className={B.btn} onClick={() => setSheet(null)}>{w.t("OK", "Oke")}</button>
    </Sheet>;
    else if (sheet.kind === "cancel") sheetEl = <Sheet label={w.t("Cancel this session?", "Batalkan sesi ini?")} onClose={() => setSheet(null)}>
      <h2 className={B.h2}>{w.t("Cancel this session?", "Batalkan sesi ini?")}</h2>
      {head}
      <p>{w.t("The session goes back to your pack, so you can book it again later. We let the mentor know.", "Sesi akan kembali ke paket Anda, jadi bisa dipesan lagi nanti. Kami yang memberi tahu mentornya.")}</p>
      <div className={B.row}>
        <button type="button" className={B.btn} onClick={() => { setSessions((l) => cancelSession(l, s.id)); setSheet(null); setToast(w.t("Cancelled. The session is back in your pack.", "Sudah dibatalkan. Sesi kembali ke paket Anda.")); }}>{w.t("Cancel session", "Batalkan sesi")}</button>
        <button type="button" className={B.btnG} onClick={() => setSheet(null)}>{w.t("Keep it", "Tetap ikut")}</button>
      </div>
    </Sheet>;
    else {
      const times = moveChoices(pack, sessions, s.id, tu.slots, now, today).filter((at) => at !== s.at);
      sheetEl = <Sheet label={w.t("Move this session", "Pindah jadwal sesi")} onClose={() => setSheet(null)}>
        <h2 className={B.h2}>{w.t("Move this session", "Pindah jadwal sesi")}</h2>
        {head}
        <p>{w.t(`Pick another time with ${tu.name}. The meeting link stays the same.`, `Pilih waktu lain dengan ${tu.name}. Tautan pertemuannya tetap sama.`)}</p>
        <Times w={w} lang={lang} times={times} onPick={(at) => { setSessions((l) => moveSession(l, s.id, at)); setSheet(null); setToast(w.t(`Moved to ${whenLabel(at, "en")}. We let ${tu.name} know.`, `Sudah dipindah ke ${whenLabel(at, "id")}. Kami yang memberi tahu ${tu.name}.`)); }} />
        <button type="button" className={B.btnG} onClick={() => setSheet(null)}>{w.t("Keep the same time", "Tetap di waktu ini")}</button>
      </Sheet>;
    }
  }

  return (
    <Frame title="Changing a session (parent)" sub="Move, cancel, a mentor who didn't come, a used-up pack" lang={lang} setLang={setLang} dev={dev} setDev={setDev} url="nextscholar.id/tutoring" toast={toast} onClose={onClose} closeRef={closeRef} notes={notes} sheet={sheetEl}>
      <BrandHead w={w} setLang={setLang} />
      <main className="mx-auto box-border flex w-full max-w-[760px] flex-col gap-[14px] p-4 in-[.pv-desk]:px-6 in-[.pv-desk]:py-7">
        <h1 className={B.h1}>{w.t("Tutoring", "Les privat")}</h1>

        {missed && (
          <section className={`${B.card} border-[#1b7f88]!`} role="status">
            <h2 className={B.h2}>{w.t("Sorry, that shouldn't happen", "Mohon maaf, seharusnya ini tidak terjadi")}</h2>
            <p>{w.t(`The session is back in your pack. Our team will write to you in WhatsApp today and check with ${tutorById(byId(missed).tutorId).name}.`, `Sesinya sudah kami kembalikan ke paket Anda. Tim kami akan menghubungi Anda lewat WhatsApp hari ini dan menanyakan ke ${tutorById(byId(missed).tutorId).name}.`)}</p>
            <div className={B.row}>
              <button type="button" className={B.btn} onClick={() => setSheet({ kind: "rebook", tutorId: byId(missed).tutorId })}>{w.t("Book another time", "Pesan waktu lain")}</button>
              <button type="button" className={B.btnG} onClick={() => setMissed(null)}>{w.t("Later", "Nanti saja")}</button>
            </div>
          </section>
        )}

        {waiting && !missed && (
          <section className={`${B.card} border-[#1b7f88]! shadow-[inset_0_0_0_1px_#1b7f88]`} aria-label={w.t("Session now", "Sesi sekarang")}>
            <span className={B.eye}>{w.t("Happening now", "Sedang berlangsung")}</span>
            <h2 className={B.h2}>{w.t(`${child}'s session with ${tutorById(waiting.tutorId).name}`, `Sesi ${child} dengan ${tutorById(waiting.tutorId).name}`)}</h2>
            <p>{w.t(`It started at ${waiting.at.slice(11, 16)}. If the link is open and nobody is there, tell us here.`, `Mulai pukul ${waiting.at.slice(11, 16).replace(":", ".")}. Kalau tautan sudah dibuka tapi belum ada yang masuk, beri tahu kami di sini.`)}</p>
            <LinkLine w={w} provider={tutorById(waiting.tutorId).provider} link={meetingLink(waiting.id, tutorById(waiting.tutorId).provider)} onOpen={openLink} />
            <button type="button" className={B.btnG} onClick={() => { setSessions((l) => cancelSession(l, waiting.id, "mentor-missed")); setMissed(waiting.id); }}>{w.t("The mentor hasn't come", "Mentor belum datang")}</button>
          </section>
        )}

        <section className={B.card} aria-label={w.t("Your pack", "Paket Anda")}>
          <span className={B.eye}>{w.t("Your pack", "Paket Anda")}</span>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className={B.h2}>{packWords(w, st.pack.id).name}</h2>
            {ps === "used-up" && <Chip tone="teal">{w.t("All booked", "Semua sudah dipesan")}</Chip>}
            {ps === "ended" && <Chip>{w.t("Ended", "Berakhir")}</Chip>}
          </div>
          {ps === "ok" && <p>{w.t(`${st.left} of ${st.pack.sessions} sessions left to book, until ${dateLabel(st.ends, lang)}.`, `${st.left} dari ${st.pack.sessions} sesi tersisa untuk dipesan, sampai ${dateLabel(st.ends, lang)}.`)}</p>}
          {ps === "used-up" && <>
            <p className="font-semibold">{w.t(`All ${st.pack.sessions} sessions are booked or done.`, `Semua ${st.pack.sessions} sesi sudah dipesan atau selesai.`)}</p>
            <p>{w.t(`The booked ones still happen. A new pack starts the day you buy it, so you can buy it now or after the last session. Cancel a session more than ${FREE_CHANGE_HOURS} hours ahead and it comes back to this pack.`, `Sesi yang sudah dipesan tetap berjalan. Paket baru mulai dihitung sejak hari dibeli, jadi bisa dibeli sekarang atau setelah sesi terakhir. Kalau sesi dibatalkan lebih dari ${FREE_CHANGE_HOURS} jam sebelumnya, sesi kembali ke paket ini.`)}</p>
            <button type="button" className={B.btn} onClick={() => setToast(w.t("In the app this opens the packs.", "Di aplikasi ini membuka daftar paket."))}>{w.t("See packs", "Lihat paket")}</button>
          </>}
          {ps === "ended" && <>
            <p className="font-semibold">{w.t(`This pack ended on ${dateLabel(st.ends, lang)}.`, `Paket ini berakhir pada ${dateLabel(st.ends, lang)}.`)}</p>
            <p>{unusedAtEnd(st) > 0
              ? w.t(`${child} used ${st.used} of ${st.pack.sessions} sessions. The other ${unusedAtEnd(st)} weren't booked in time, so they can't be used now. App access from this pack has ended too.`, `${child} memakai ${st.used} dari ${st.pack.sessions} sesi. ${unusedAtEnd(st)} sesi lainnya tidak dipesan tepat waktu, jadi sudah tidak bisa dipakai. Akses aplikasi dari paket ini juga sudah berakhir.`)
              : w.t(`${child} used all ${st.pack.sessions} sessions. App access from this pack has ended too.`, `${child} sudah memakai semua ${st.pack.sessions} sesi. Akses aplikasi dari paket ini juga sudah berakhir.`)}</p>
            <p className={B.fine}>{w.t("If something stopped you from booking, write in your WhatsApp group and we'll take a look.", "Kalau ada kendala sehingga tidak sempat memesan, silakan tulis di grup WhatsApp, nanti kami bantu cek.")}</p>
            <button type="button" className={B.btn} onClick={() => setToast(w.t("In the app this opens the packs.", "Di aplikasi ini membuka daftar paket."))}>{w.t("Get a new pack", "Beli paket baru")}</button>
          </>}
        </section>

        <section className={B.card}>
          <h2 className={B.h2}>{w.t("Coming up", "Jadwal berikutnya")}</h2>
          {next.length === 0 && <p>{w.t("Nothing booked.", "Belum ada yang dipesan.")}</p>}
          {next.map((s) => {
            const tu = tutorById(s.tutorId), c = canChange(s, now);
            return (
              <div key={s.id} className="flex flex-col gap-2 border-b border-[#e4e1d8] pb-3 last:border-b-0 last:pb-0">
                <div className="flex items-center gap-3">
                  <Avatar name={tu.name} i={TUTORS.indexOf(tu)} size={38} />
                  <div className="flex min-w-0 flex-col">
                    <b className="text-[15px] font-semibold text-[#0f3d40]">{whenLabel(s.at, lang)}</b>
                    <span className="text-[13px] font-medium text-[#4e6667]">{tu.name} · {w.t("1 hour", "1 jam")}{s.movedFrom ? ` · ${w.t(`moved from ${whenLabel(s.movedFrom, "en")}`, `dipindah dari ${whenLabel(s.movedFrom, "id")}`)}` : ""}</span>
                  </div>
                </div>
                <LinkLine w={w} provider={tu.provider} link={meetingLink(s.id, tu.provider)} onOpen={openLink} />
                <div className={B.row}>
                  <button type="button" className={B.link} aria-label={w.t(`Move the session on ${whenLabel(s.at, "en")}`, `Pindah sesi ${whenLabel(s.at, "id")}`)} onClick={() => setSheet({ kind: c.ok ? "move" : "late", id: s.id })}>{w.t("Move", "Pindah jadwal")}</button>
                  <span aria-hidden="true" className="text-[#7f9292]">·</span>
                  <button type="button" className={B.link} aria-label={w.t(`Cancel the session on ${whenLabel(s.at, "en")}`, `Batalkan sesi ${whenLabel(s.at, "id")}`)} onClick={() => setSheet({ kind: c.ok ? "cancel" : "late", id: s.id })}>{w.t("Cancel", "Batalkan")}</button>
                  {!c.ok && c.why === "late" && <span className={B.fine}>{w.t("Less than 24 hours to go", "Kurang dari 24 jam lagi")}</span>}
                </div>
              </div>
            );
          })}
          <p className={B.fine}>{w.t(`Free to move or cancel up to ${FREE_CHANGE_HOURS} hours before.`, `Bisa dipindah atau dibatalkan tanpa biaya sampai ${FREE_CHANGE_HOURS} jam sebelumnya.`)}</p>
        </section>

        <ChangedList w={w} lang={lang} sessions={sessions} />
      </main>
    </Frame>
  );
}

function Times({ w, lang, times, onPick }: { w: Words; lang: Lang; times: string[]; onPick: (at: string) => void }) {
  if (times.length === 0) return <p className={B.err}>{w.t("No free times left before the pack ends. Write in your WhatsApp group and we'll help.", "Tidak ada waktu kosong sebelum paket berakhir. Silakan tulis di grup WhatsApp, nanti kami bantu.")}</p>;
  return (
    <div className="grid grid-cols-1 gap-2 in-[.pv-desk]:grid-cols-2" role="group" aria-label={w.t("Free times", "Waktu kosong")}>
      {times.map((at) => <button key={at} type="button" className={B.pick} onClick={() => onPick(at)}><b>{whenLabel(at, lang)}</b></button>)}
    </div>
  );
}

function ChangedList({ w, lang, sessions }: { w: Words; lang: Lang; sessions: ChangedSession[] }) {
  const gone = sessions.filter((s) => s.state === "cancelled");
  if (gone.length === 0) return null;
  return (
    <section className={B.card}>
      <h2 className={B.h2}>{w.t("Cancelled", "Dibatalkan")}</h2>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {gone.map((s) => (
          <li key={s.id} className="flex flex-col text-[15px] text-[#0f3d40]">
            <b className="font-semibold">{whenLabel(s.at, lang)} · {tutorById(s.tutorId).name}</b>
            <span className={B.sub}>{s.why === "mentor-missed" ? w.t("The mentor didn't come. Back in your pack.", "Mentor tidak datang. Sudah kembali ke paket.") : w.t("You cancelled. Back in your pack.", "Anda batalkan. Sudah kembali ke paket.")}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
