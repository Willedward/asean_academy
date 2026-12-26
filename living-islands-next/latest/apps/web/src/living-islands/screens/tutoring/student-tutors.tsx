"use client";

/* Me > Mentors (phase 21; called Tutors until 4 Dec, student, game look, English only): the next sessions with the join link NextScholar made,
 * homework the tutor set (opening the real lesson, practice paper or Try again), and "Ask your parent" where
 * booking would be. Children never see prices or packs. Reads tutoringStore (tutoring-data.ts). */
import { useState } from "react";

import { useCompact } from "../../components/compact";
import { FOCUS, PHEAD, eye, h2, kb, pbadge, small, useCard } from "../pages/me/ui";
import { MentorPhoto } from "./tutoring-ui";
import { NOW, dayLabel, tutorById, useTutoring, whenLabel } from "./tutoring-data";
import { meetingLink, upcoming } from "./tutoring-rules";

const ROW = "flex flex-col gap-[6px] rounded-[16px] border-2 border-[#efe4cc] bg-white px-4 py-3";

export function TutorsTab({ act, studentId = "dimas" }: { act: (target: string) => void; studentId?: string }) {
  const t = useTutoring();
  const card = useCard(), cc = useCompact();
  const [said, setSaid] = useState<string | null>(null);
  const next = upcoming(t.sessions, NOW);
  const done = t.sessions.filter((s) => s.state === "done").sort((a, b) => b.at.localeCompare(a.at)).slice(0, next.length > 1 ? 1 : 3);
  const mine = tutorById(t.tutorId);
  const hw = t.homework.filter((h) => h.studentId === studentId);
  const open = hw.filter((h) => !h.done);
  const join = () => setSaid("The link opens 10 minutes before the session. In the preview it doesn't open.");

  return (
    <>
      <div className={card(`left-10 top-[156px] h-[618px] w-[590px] ${cc ? "" : "overflow-y-auto *:flex-none"}`, { gap: "gap-3" })} aria-label="Your sessions">
        <div className={PHEAD}><h2 className={h2()}>Your sessions</h2><span className={pbadge("soft")}>{next.length} coming up</span></div>
        {next.length === 0 && <p className={small("text-[15px]")}>No sessions booked. Ask your parent if you'd like one.</p>}
        {next.map((s, i) => {
          const tu = tutorById(s.tutorId), link = meetingLink(s.id, tu.provider);
          return (
            <div key={s.id} className={`${ROW} ${i === 0 ? "border-[#f2a93b] bg-[#fff8e6]" : ""}`}>
              <span className={eye()}>{i === 0 ? "Next" : "Later"}</span>
              <b className="li-title font-ns text-[20px] font-bold text-ns-ink">{whenLabel(s.at)}</b>
              <span className="text-[15px] font-extrabold text-ns-ink">with {tu.name} · 1 hour on {tu.provider === "meet" ? "Google Meet" : "Zoom"}</span>
              {i === 0 && (
                <div className="flex flex-wrap items-center gap-3">
                  <button type="button" className={kb("s", "md")} onClick={join}>Join session</button>
                  <span className={small("text-[13px]", "[overflow-wrap:anywhere]")}>{link}</span>
                </div>
              )}
            </div>
          );
        })}
        {done.length > 0 && (
          <div className="flex flex-col gap-1">
            <span className={eye()}>Earlier</span>
            {done.map((s) => <span key={s.id} className="text-[14px] font-bold text-ns-ink">{whenLabel(s.at)} · {tutorById(s.tutorId).name}</span>)}
          </div>
        )}
        <div className={`grid gap-2 ${cc ? "" : "mt-auto grid-cols-2"}`}>
          {([["live-hour", "Live hour", "Every week, with other students"], ["interview", "Interview practice", "Questions to answer out loud"]] as const).map(([to, name, line]) => (
            <button key={to} type="button" onClick={() => act(to)} className={`flex min-h-11 cursor-pointer flex-col gap-[2px] rounded-[16px] border border-[#e4e1d8] bg-white px-4 py-3 text-left hover:border-[#1b7f88] ${FOCUS}`}>
              <b className="text-[16px] font-bold text-ns-ink">{name} <span aria-hidden="true">›</span></b><span className={small("text-[14px]")}>{line}</span>
            </button>
          ))}
        </div>
        <div className="rounded-[16px] border-2 border-dashed border-[#cfe3dd] bg-[#eef8f5] px-4 py-3 text-[14px] font-bold leading-[1.45] text-ns-ink">
          Your mentor only meets you with the link here. Messages go to your parent's WhatsApp group. If anyone messages you on your own, tell your parent.
        </div>
        {said && <p role="status" className="m-0 text-[14px] font-extrabold text-[#1b5e63]">{said}</p>}
      </div>
      <div className={card(cc ? "" : "left-[650px] top-[156px] h-[316px] w-[590px]", { gap: "gap-3" })} aria-label="Homework from your mentor">
        <div className={PHEAD}><h2 className={h2()}>Homework from your mentor</h2><span className={pbadge(open.length ? "warn" : "ok")}>{open.length ? `${open.length} to do` : "All done"}</span></div>
        <div className={`flex flex-col gap-2 ${cc ? "" : "min-h-0 flex-1 overflow-y-auto pr-1"}`}>
          {hw.length === 0 && <p className={small("text-[15px]")}>Nothing set yet.</p>}
          {hw.map((h) => (
            <div key={h.id} className={`${ROW} ${h.done ? "opacity-70" : ""}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <b className="text-[16px] font-extrabold text-ns-ink">{h.title}</b>
                <span className={small("text-[13px]")}>{tutorById(h.tutorId).name} · {dayLabel(h.set)}</span>
              </div>
              {h.note && <span className="text-[14px] font-bold text-[#4e6667]">"{h.note}"</span>}
              <button type="button" className={`${kb(h.kind === "try-again" ? "s" : "p", "md")} self-start ${FOCUS}`} onClick={() => act(h.target)}>
                {h.kind === "lesson" ? "Start lesson" : h.kind === "paper" ? "Start paper" : "Start review"}
              </button>
            </div>
          ))}
        </div>
      </div>
      <div className={card(cc ? "" : "left-[650px] top-[488px] h-[286px] w-[590px]", { gap: "gap-2" })} aria-label="Your mentor and more sessions">
        <h2 className={h2("text-[20px]!")}>Your mentor</h2>
        <div className="flex items-center gap-4 rounded-[16px] bg-[#e6f0ef] p-3">
          <MentorPhoto tu={mine} className="h-[84px] w-[68px] rounded-[12px]" letter="text-[36px]" />
          <div className="flex min-w-0 flex-col gap-[2px]">
            <b className="text-[16px] font-extrabold text-ns-ink">{mine.name}</b>
            <span className={small("text-[13px]")}>{mine.school} · from {mine.from}</span>
            <span className="text-[14px] font-bold leading-[1.4] text-ns-ink">{mine.askMe}</span>
          </div>
        </div>
        <h3 className="m-0 text-[16px] font-extrabold text-ns-ink">Want another session?</h3>
        <p className="m-0 text-[15px] font-bold leading-[1.45] text-ns-ink">Ask your parent. They book sessions with any mentor for you.</p>
        <p className={small("text-[13px]")}>Your mentor sees your weak topics and Review list, so sessions start where you need help.</p>
      </div>
    </>
  );
}
