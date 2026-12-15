"use client";

/* The parent dashboard's Group card (phase 22), brand look, EN / ID.
 *   none      what groups are, and that join requests show up here
 *   waiting   the join request: group name, code, friends already in (first names); Approve or Decline
 *   member    members (first names), this week's bridge, cheers sent and received, Remove from the group
 * Reads and writes group-store.ts. In the app: // NEW (groups API; the parent's approval is stored like a consent). */
import { useState } from "react";

import { SAMPLE_TODAY_DATE } from "../../student-store";
import { cheerById } from "../../lib/cheers";
import type { Lang } from "../parent/parent-data";
import { B } from "../signup/signup-parts";
import { MAX_MEMBERS, MIN_MEMBERS, REWARD_XP, approved, dayLabel, questState } from "./group-rules";
import { ME } from "./group-data";
import { groupStore, myGroup, myStatus, useGroup } from "./group-store";

type W = { t: (en: string, id: string) => string; lang: Lang };

/** The preset cheers in Bahasa Indonesia, for the parent's view. */
const CHEER_ID: Record<string, string> = {
  nice: "Kerja bagus!", keep: "Terus semangat!", bridge: "Ayo selesaikan jembatannya!", wave: "Hai, semoga lancar hari ini!", high5: "Tos!", proud: "Minggu yang hebat!",
};
const DAY_ID: Record<string, string> = { today: "hari ini", yesterday: "kemarin", Mon: "Sen", Tue: "Sel", Wed: "Rab", Thu: "Kam", Fri: "Jum", Sat: "Sab", Sun: "Min" };

export function ParentGroupCard({ w, child, id }: { w: W; child: string; id?: string }) {
  const gs = useGroup();
  const g = myGroup(gs), status = myStatus(gs);
  const [ask, setAsk] = useState(false);
  const [msg, setMsg] = useState("");
  const day = (d: string) => { const l = dayLabel(d, SAMPLE_TODAY_DATE); return w.lang === "id" ? DAY_ID[l] ?? l : l; };
  const cheerText = (c: string) => (w.lang === "id" ? CHEER_ID[c] : cheerById(c)?.text) ?? c;

  return (
    <section id={id} className={B.card} aria-label={w.t("Study group", "Kelompok belajar")}>
      <div className="flex items-center justify-between gap-2">
        <h2 className={B.h2}>{w.t("Study group", "Kelompok belajar")}</h2>
        {status === "waiting" && <span className="rounded-full bg-[#fff1d6] px-[10px] py-[3px] text-[13px] font-black text-[#8a5a12]">{w.t("Needs your OK", "Perlu persetujuan Anda")}</span>}
      </div>
      {msg && <p role="status" className="rounded-[10px] bg-[#eef8f5] px-[10px] py-2 text-[14px]! font-extrabold text-[#1b5e63]!">{msg}</p>}

      {(!g || status === "none") && (
        <>
          <p>{w.t(`${child} isn't in a study group. A group is ${MIN_MEMBERS} to ${MAX_MEMBERS} friends who build a bridge together each week from their lessons. There is no chat: only preset cheers.`, `${child} belum ikut kelompok belajar. Satu kelompok berisi ${MIN_MEMBERS} sampai ${MAX_MEMBERS} teman yang bersama-sama membangun jembatan tiap minggu dari pelajaran mereka. Tidak ada obrolan, hanya sorakan yang sudah disediakan.`)}</p>
          <p>{w.t(`When ${child} makes a group or enters a friend's code, you'll see the request here. ${child} is only in the group after you approve.`, `Saat ${child} membuat kelompok atau memasukkan kode teman, permintaannya muncul di sini. ${child} baru masuk kelompok setelah Anda setujui.`)}</p>
        </>
      )}

      {g && status === "waiting" && (() => {
        const made = g.members[0]?.id === ME;
        const friends = approved(g).map((m) => m.nickname);
        return (
          <>
            <p><b>{made ? w.t(`${child} wants to start a group called "${g.name}".`, `${child} ingin membuat kelompok bernama "${g.name}".`) : w.t(`${child} asked to join "${g.name}".`, `${child} meminta bergabung dengan "${g.name}".`)}</b></p>
            <dl className={B.dl}>
              <dt>{w.t("Code", "Kode")}</dt><dd className="font-mono">{g.code}</dd>
              <dt>{w.t("Friends in it", "Teman di dalamnya")}</dt><dd>{friends.length ? friends.join(", ") : w.t("None yet", "Belum ada")}</dd>
              <dt>{w.t("Others see", "Yang dilihat teman")}</dt><dd>{w.t(`Only "${child}" and their hornbill`, `Hanya "${child}" dan burung rangkongnya`)}</dd>
            </dl>
            <p className={B.fine}>{w.t("Each friend's parent approves their own child. There is no typing or chat in groups.", "Orang tua tiap teman menyetujui anaknya sendiri. Di kelompok tidak ada mengetik atau obrolan.")}</p>
            <div className={B.row}>
              <button type="button" className={B.btn} onClick={() => { groupStore.approve(); setMsg(w.t(`Approved. ${child} is in ${g.name}.`, `Disetujui. ${child} masuk ${g.name}.`)); }}>{w.t("Approve", "Setujui")}</button>
              <button type="button" className={B.btnG} onClick={() => { groupStore.decline(); setMsg(w.t(`Declined. ${child} isn't in ${g.name}.`, `Ditolak. ${child} tidak masuk ${g.name}.`)); }}>{w.t("Decline", "Tolak")}</button>
            </div>
          </>
        );
      })()}

      {g && status === "member" && (() => {
        const q = questState(g);
        const members = approved(g);
        const name = (id: string) => (id === ME ? child : g.members.find((m) => m.id === id)?.nickname ?? w.t("A friend", "Teman"));
        const sent = g.cheers.filter((c) => c.from === ME), got = g.cheers.filter((c) => c.to === ME);
        const pct = q.started ? Math.round((q.planks / q.target) * 100) : 0;
        return (
          <>
            <p><b>{g.name}</b> · <span className="font-mono">{g.code}</span></p>
            <dl className={B.dl}>
              <dt>{w.t("Members", "Anggota")}</dt><dd>{members.map((m) => m.nickname).join(", ")}</dd>
              <dt>{w.t("This week", "Minggu ini")}</dt>
              <dd>
                {!q.started ? w.t(`The bridge starts when ${MIN_MEMBERS} friends are in.`, `Jembatan dimulai saat ${MIN_MEMBERS} teman sudah bergabung.`)
                  : q.finished ? w.t(`Bridge finished: ${q.planks} of ${q.target} planks. Everyone got +${REWARD_XP} XP.`, `Jembatan selesai: ${q.planks} dari ${q.target} papan. Semua dapat +${REWARD_XP} XP.`)
                  : w.t(`${q.planks} of ${q.target} planks. ${child} added ${g.members.find((m) => m.id === ME)?.planks ?? 0}.`, `${q.planks} dari ${q.target} papan. ${child} menambah ${g.members.find((m) => m.id === ME)?.planks ?? 0}.`)}
              </dd>
            </dl>
            {q.started && (
              <span className="block h-[10px] overflow-hidden rounded-full bg-[#f1e4c6]" role="img" aria-label={`${pct}%`}><i className="block h-full rounded-full bg-[#1b7f88]" style={{ width: `${pct}%` }} /></span>
            )}
            <div className={B.soft}>
              <p><b>{w.t("Cheers this week", "Sorakan minggu ini")}</b></p>
              {sent.length + got.length === 0 ? <p>{w.t("No cheers yet.", "Belum ada sorakan.")}</p> : (
                <ul className="m-0 flex list-none flex-col gap-1 p-0 text-[14px] font-bold text-[#23484a]">
                  {[...got.map((c) => ({ c, kind: "got" as const })), ...sent.map((c) => ({ c, kind: "sent" as const }))].map(({ c, kind }, i) => (
                    <li key={i}>{kind === "got" ? w.t(`${name(c.from)} to ${child}`, `${name(c.from)} untuk ${child}`) : w.t(`${child} to ${name(c.to)}`, `${child} untuk ${name(c.to)}`)}: "{cheerText(c.cheer)}" · {day(c.day)}</li>
                  ))}
                </ul>
              )}
              <p className={B.fine}>{w.t("Cheers are picked from a short list. Nobody can type messages.", "Sorakan dipilih dari daftar pendek. Tidak ada yang bisa mengetik pesan.")}</p>
            </div>
            {!ask ? (
              <button type="button" className={`${B.link} self-start text-[#a8361f]!`} onClick={() => setAsk(true)}>{w.t(`Remove ${child} from the group`, `Keluarkan ${child} dari kelompok`)}</button>
            ) : (
              <div className={`${B.soft} border-[#f0c4b4]! bg-[#fff1ea]!`} role="alert">
                <p><b>{w.t(`Remove ${child} from ${g.name}?`, `Keluarkan ${child} dari ${g.name}?`)}</b></p>
                <p>{w.t(`${child}'s planks stay on this week's bridge. ${child} can join a group again later with your OK.`, `Papan ${child} tetap ada di jembatan minggu ini. ${child} bisa bergabung lagi nanti dengan persetujuan Anda.`)}</p>
                <div className={B.row}>
                  <button type="button" className={B.btnRed} onClick={() => { setAsk(false); groupStore.remove("parent"); setMsg(w.t(`${child} left ${g.name}.`, `${child} keluar dari ${g.name}.`)); }}>{w.t("Yes, remove", "Ya, keluarkan")}</button>
                  <button type="button" className={B.btnG} onClick={() => setAsk(false)}>{w.t("Cancel", "Batal")}</button>
                </div>
              </div>
            )}
          </>
        );
      })()}
    </section>
  );
}
