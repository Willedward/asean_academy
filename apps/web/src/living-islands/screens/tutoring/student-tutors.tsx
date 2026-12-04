"use client";

/* Me > Tutors (phase 21, student, game look, English only): the next sessions with the join link NextScholar made,
 * homework the tutor set (opening the real lesson, practice paper or Try again), and "Ask your parent" where
 * booking would be. Children never see prices or packs. Reads tutoringStore (tutoring-data.ts). */
import { useState } from "react";

import { useCompact } from "../../components/compact";
import { FOCUS, PHEAD, eye, h2, kb, pbadge, small, useCard } from "../pages/me/ui";
import { NOW, dayLabel, tutorById, useTutoring, whenLabel } from "./tutoring-data";
import { meetingLink, upcoming } from "./tutoring-rules";

const ROW = "flex flex-col gap-[6px] rounded-[16px] border-2 border-[#efe4cc] bg-white px-4 py-3";

export function TutorsTab({ act, studentId = "dimas" }: { act: (target: string) => void; studentId?: string }) {
  const t = useTutoring();
  const card = useCard(), cc = useCompact();
  const [said, setSaid] = useState<string | null>(null);
  const next = upcoming(t.sessions, NOW);
  const done = t.sessions.filter((s) => s.state === "done").sort((a, b) => b.at.localeCompare(a.at)).slice(0, 3);
  const hw = t.homework.filter((h) => h.studentId === studentId);
  const open = hw.filter((h) => !h.done);
  const join = () => setSaid("The link opens 10 minutes before the session. In the preview it doesn't open.");

  return (
    <>
      <div className={card("left-10 top-[156px] h-[618px] w-[590px]", { gap: "gap-3" })} aria-label="Your sessions">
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
        <div className="mt-auto rounded-[16px] border-2 border-dashed border-[#cfe3dd] bg-[#eef8f5] px-4 py-3 text-[14px] font-bold leading-[1.45] text-ns-ink">
          Your tutor only meets you with the link here. Messages go to your parent's WhatsApp group. If anyone messages you on your own, tell your parent.
        </div>
        {said && <p role="status" className="m-0 text-[14px] font-extrabold text-[#1b5e63]">{said}</p>}
      </div>
      <div className={card(cc ? "" : "left-[650px] top-[156px] h-[420px] w-[590px]", { gap: "gap-3" })} aria-label="Homework from your tutor">
        <div className={PHEAD}><h2 className={h2()}>Homework from your tutor</h2><span className={pbadge(open.length ? "warn" : "ok")}>{open.length ? `${open.length} to do` : "All done"}</span></div>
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
      <div className={card(cc ? "" : "left-[650px] top-[592px] h-[182px] w-[590px]", { gap: "gap-2" })} aria-label="More sessions">
        <h2 className={h2("text-[20px]!")}>Want another session?</h2>
        <p className="m-0 text-[15px] font-bold leading-[1.45] text-ns-ink">Ask your parent. They book sessions with any tutor for you.</p>
        <p className={small("text-[13px]")}>Your tutor sees your weak topics and Review list, so sessions start where you need help.</p>
      </div>
    </>
  );
}
