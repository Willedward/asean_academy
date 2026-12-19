"use client";

/* The weekly live hour, student view (English, student look): this week's topic, who and when, what to bring, a question
 * for the mentor, join, and past recordings. The camera and voice line follows the
 * parent's recordings choice. Mentors are the app's sample mentors. */
import { useState } from "react";

import { useCompact } from "../../components/compact";
import { PHEAD, eye, h2, kb, pbadge, small } from "../pages/me/ui";
import { useFamily } from "../signup/signup-store";
import { NOW, dayLabel, tutorById } from "../tutoring/tutoring-data";
import { MentorPhoto } from "../tutoring/tutoring-ui";
import { QUESTIONS_MAX, QUESTION_MAX, childInRecording, endTime, hourState, laterHours, nextHour, pastHours, singaporeTime, type QuestionProblem } from "./live-hour-rules";
import { LIVE_HOURS, liveHourStore, useLiveHour } from "./live-hour-store";
import { BODY, FIELD, FLOW_CARD, StudentShell } from "./student-shell";

const PROBLEM: Record<Exclude<QuestionProblem, null>, string> = {
  empty: "Write your question first.",
  long: `Keep it under ${QUESTION_MAX} letters.`,
  contact: "Take out the phone number, email or username. Mentors don't need it.",
  full: `You've sent ${QUESTIONS_MAX}. Take one back to send another.`,
};

export function StudentLiveHour({ now = NOW, onBack, backLabel = "Back to Mentors" }: { now?: string; onBack: () => void; backLabel?: string }) {
  const cc = useCompact();
  const { questions } = useLiveHour();
  const allowed = childInRecording(useFamily().choices.recordings);
  const [text, setText] = useState(""), [problem, setProblem] = useState<QuestionProblem>(null);
  const [said, setSaid] = useState(""), [watched, setWatched] = useState("");
  const hour = nextHour(LIVE_HOURS, now);
  const past = pastHours(LIVE_HOURS, now).slice(0, 3), later = laterHours(LIVE_HOURS, now).slice(0, 2);
  const row = "flex items-center gap-3 border-t border-[#e4e1d8] py-3 first:border-t-0 first:pt-0 last:pb-0";

  let main = <section className={FLOW_CARD}><h2 className={h2()}>No hour planned yet</h2><p className={BODY}>The next one shows here when it has a date.</p></section>;
  if (hour) {
    const tu = tutorById(hour.mentorId), open = hourState(hour.at, now) === "open";
    const mine = questions.filter((q) => q.hourId === hour.id);
    const send = () => { const p = liveHourStore.send(hour.id, text); setProblem(p); if (!p) setText(""); };
    main = (
      <div className={`grid items-start gap-4 ${cc ? "" : "grid-cols-[1.12fr_1fr] gap-5"}`}>
        <section className={`${FLOW_CARD} gap-4!`} aria-label="This week">
          <div className="flex flex-col gap-1">
            <span className={eye()}>{open ? "Open now" : "This week"}</span>
            <h2 className={`li-title font-ns font-bold text-ns-ink leading-[1.2] ${cc ? "text-[24px]" : "text-[28px]"}`}>{hour.topic[0]}</h2>
          </div>
          <div className="flex flex-col gap-1 rounded-[12px] bg-[#e6f0ef] px-4 py-3">
            <b className="text-[18px] font-bold text-ns-ink">{dayLabel(hour.at)}, {hour.at.slice(11)} to {endTime(hour.at)} WIB</b>
            <span className="text-[14px] font-medium text-ns-ink">{singaporeTime(hour.at)} in Singapore</span>
          </div>
          <div className="flex items-center gap-4">
            <MentorPhoto tu={tu} className="h-[84px] w-[68px] rounded-[12px]" letter="text-[36px]" />
            <div className="flex min-w-0 flex-col gap-[2px]">
              <b className="text-[17px] font-bold text-ns-ink">{tu.name} <span className={`${pbadge("soft")} ml-1 align-[2px]`}>Sample mentor</span></b>
              <span className={small("text-[14px]", "font-medium")}>{tu.school} · from {tu.from}</span>
            </div>
          </div>
          <div className={`grid gap-4 ${cc ? "" : "grid-cols-2"}`}>
            <div className="flex flex-col gap-2"><h3 className="m-0 text-[16px] font-bold text-ns-ink">What we'll do</h3>
              <ol className="m-0 flex list-decimal flex-col gap-1 pl-5 text-[15px] font-medium leading-[1.45] text-ns-ink">{hour.plan.map((x) => <li key={x}>{x}</li>)}</ol></div>
            <div className="flex flex-col gap-2"><h3 className="m-0 text-[16px] font-bold text-ns-ink">Bring</h3>
              <ul className="m-0 flex list-disc flex-col gap-1 pl-5 text-[15px] font-medium leading-[1.45] text-ns-ink">{hour.bring.map((x) => <li key={x}>{x}</li>)}</ul></div>
          </div>
          <div className="flex flex-col gap-2 border-t border-[#e4e1d8] pt-4">
            <p className={BODY}>{allowed.camera
              ? "Your parent said your camera and voice can be in the recording, so you choose if you turn them on."
              : "Your camera and microphone are off. You can type to the mentor. Your parent can change this."}</p>
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" className={kb("p")} disabled={!open} onClick={() => setSaid("This is a preview, so no call opens.")}>Join the hour</button>
              {!open && <span className={small("text-[14px]", "font-medium")}>Opens 10 minutes before it starts.</span>}
            </div>
            {said && <p role="status" className="m-0 text-[14px] font-bold text-[#176f77]">{said}</p>}
          </div>
        </section>
        <div className="flex min-w-0 flex-col gap-4">
          <section className={FLOW_CARD} aria-label="Send a question first">
            <div className={PHEAD}><h2 className={h2()}>Send a question first</h2>{mine.length > 0 && <span className={pbadge("ok")}>{mine.length} sent</span>}</div>
            <p className={BODY}>It goes to {tu.name}. NextScholar and your parent can read it too.</p>
            {mine.map((q) => (
              <div key={q.id} className="flex items-start gap-3 rounded-[12px] bg-[#f3f1ea] px-4 py-3">
                <span className="min-w-0 flex-1 text-[15px] font-medium leading-[1.45] text-ns-ink [overflow-wrap:anywhere]">{q.text}</span>
                <button type="button" className={kb("g", "sm", cc ? "min-h-11!" : "")} aria-label={`Take back: ${q.text}`} onClick={() => liveHourStore.takeBack(q.id)}>Take back</button>
              </div>
            ))}
            {mine.length < QUESTIONS_MAX ? (
              <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); send(); }}>
                <label className="flex flex-col gap-1 text-[14px] font-bold text-ns-ink">Your question
                  <textarea className={`${FIELD} min-h-[96px]! resize-none`} value={text} maxLength={QUESTION_MAX} aria-invalid={!!problem} aria-describedby={problem ? "li-lh-err" : undefined}
                    placeholder="How do I know which number goes first in a ratio?" onChange={(e) => { setText(e.target.value); setProblem(null); }} />
                </label>
                {problem && <p id="li-lh-err" role="alert" className="m-0 text-[14px] font-bold text-[#a3291d]">{PROBLEM[problem]}</p>}
                <button type="submit" className={kb("s", "md", "self-start")}>Send</button>
              </form>
            ) : <p className={small("text-[14px]", "font-medium")}>{PROBLEM.full}</p>}
          </section>
          <section className={FLOW_CARD} aria-label="Watch again">
            <h2 className={h2()}>Watch again</h2>
            <ul className="m-0 flex list-none flex-col p-0">
              {past.map((h) => (
                <li key={h.id} className={row}>
                  <div className="flex min-w-0 flex-1 flex-col gap-[2px]">
                    <b className="text-[16px] font-bold leading-[1.3] text-ns-ink">{h.topic[0]}</b>
                    <span className={small("text-[14px]", "font-medium")}>{dayLabel(h.at)} · {tutorById(h.mentorId).name} · {h.watch} min</span>
                    {watched === h.id && <span role="status" className="text-[14px] font-bold text-[#176f77]">This is a sample, so there's no video yet.</span>}
                  </div>
                  <button type="button" className={kb("g", "sm", cc ? "min-h-11!" : "")} aria-label={`Watch: ${h.topic[0]}`} onClick={() => setWatched(h.id)}>Watch</button>
                </li>
              ))}
            </ul>
          </section>
          <section className={FLOW_CARD} aria-label="Next weeks">
            <h2 className={h2()}>Next weeks</h2>
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {later.map((h) => <li key={h.id} className="flex flex-col text-[15px] leading-[1.4] text-ns-ink"><b className="font-bold">{h.topic[0]}</b><span className={small("text-[14px]", "font-medium")}>{dayLabel(h.at)}, {h.at.slice(11)} WIB · {tutorById(h.mentorId).name}</span></li>)}
            </ul>
          </section>
        </div>
      </div>
    );
  }
  return <StudentShell pageKey="hour" title="Live hour" intro="One hour a week with a mentor and other students. Come and listen, or bring a question." backLabel={backLabel} onBack={onBack}>{main}</StudentShell>;
}
