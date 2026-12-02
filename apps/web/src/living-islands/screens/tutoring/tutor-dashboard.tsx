"use client";

/* ------------------------------------------------------------------------------------------------
 * The tutor's dashboard (phase 21, brand look, English only). Approved by Alvaro on 2 Nov 2026: tutor tools only
 * work inside the app.
 *   Home        today's and next sessions (links NextScholar made), reports still to write, the tutor's students
 *   Student     weak topics (5-level mastery), the Try again list, recent reports, homework set so far, and
 *               "Set homework": a lesson, a practice paper or a Try again set. It shows on the student's
 *               Me > Tutors tab straight away.
 *   Report      "After the session": what we did, what went well, what to practise, next session. It shows on
 *               the parent's Tutoring page.
 *   Agreement   the tutor agreement lines (the 12 month rule is only shown to tutors, never to families)
 * // NEW: tutor accounts, rosters and the tutoring API don't exist yet.
 * ---------------------------------------------------------------------------------------------- */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { ISLANDS } from "../../course";
import { words } from "../parent/parent-data";
import { Frame, type Dev } from "../signup/signup-parts";
import { BP as B, BrandHead, PAGE } from "../parent/parent-brand";
import type { MasteryLog } from "../review/mastery";
import type { MathsSpot } from "../review/retry-rules";
import { codeOf, lessonTitle, samplePool, siblingFor } from "../review/review-data";
import { SAMPLE_TODAY, ladderLaterSample, ladderToday } from "../review/spaced-ladder";
import { FAMILY_ID, ME_TUTOR, NOW, RINA_STUDENTS, dayLabel, tutorById, tutoringStore, useTutoring, whenLabel, type TutorStudent } from "./tutoring-data";
import {
  homeworkChoices, homeworkTarget, meetingLink, reportReady, upcoming, weakTopics, type HomeworkKind, type HomeworkPick, type TutorSession,
} from "./tutoring-rules";
import { Avatar, Chip, H3, LinkLine } from "./tutoring-ui";
import { FOCUS } from "../../components/brand-ui";

export type TutorView = "home" | "student" | "report" | "agreement";
const COUNTS = ISLANDS.map((x) => x.lessons.length);
const w = words("en");

export function TutorDashboard({ view: view0 = "home", spot, mastery, testDay, onClose, onSeeParent, onSeeStudent }: {
  view?: TutorView;
  /** The live student's (Dimas's) place on the maths islands and this session's mastery log. */
  spot: MathsSpot; mastery?: MasteryLog; testDay?: number;
  onClose: () => void;
  /** Open the parent's Tutoring page (to see the report arrive). */
  onSeeParent?: () => void;
  /** Open the student's Me > Tutors tab (to see the homework arrive). */
  onSeeStudent?: () => void;
}) {
  const t = useTutoring();
  const me = tutorById(ME_TUTOR);
  const [view, setView] = useState<TutorView>(view0);
  const [dev, setDev] = useState<Dev>("desk");
  const [stu, setStu] = useState(FAMILY_ID);
  const [toast, setToast] = useState("");
  const [sent, setSent] = useState<null | "report" | "homework">(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => { closeRef.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => { if (!toast) return; const x = setTimeout(() => setToast(""), 3200); return () => clearTimeout(x); }, [toast]);
  useEffect(() => { scrollRef.current?.scrollTo({ top: 0 }); }, [view, stu]);
  const go = (v: TutorView, s?: string) => { if (s) setStu(s); setSent(null); setView(v); };

  /* Dimas's sessions are the family's live ones; the other students have one sample session each */
  const live = t.sessions.filter((s) => s.tutorId === ME_TUTOR);
  const others: (TutorSession & { student: string })[] = RINA_STUDENTS.filter((s) => s.next).map((s) => ({ id: `x-${s.id}`, tutorId: ME_TUTOR, at: s.next!, state: "booked", student: s.id }));
  const all = [...live.map((s) => ({ ...s, student: FAMILY_ID })), ...others];
  const soon = upcoming(all, NOW) as (TutorSession & { student: string })[];
  const toWrite = live.filter((s) => s.state === "done" && !t.reports.some((r) => r.sessionId === s.id));
  const studentOf = (id: string) => RINA_STUDENTS.find((s) => s.id === id)!;
  const spotOf = (s: TutorStudent) => (s.id === FAMILY_ID ? spot : s.spot);
  const openLink = () => setToast("In the preview the link doesn't open. In the app it opens the meeting NextScholar made.");

  const notes = { title: "Tutor dashboard", items: [
    "A sample tutor (Kak Rina) and her three students. Dimas is the live student: his weak topics and Review list follow what you do in the app.",
    "Set homework: a lesson, a practice paper or a Review set. It shows on Dimas's Me > Tutors tab straight away and opens the real screen.",
    "After the session: the report shows on the parent's Tutoring page.",
    "Tutor tools only work inside the app. The 12 month rule is in the tutor's agreement only, not shown to families.",
  ] };

  let body: ReactNode;
  if (view === "student") body = <StudentView key={stu} st={studentOf(stu)} spot={spotOf(studentOf(stu))} mastery={stu === FAMILY_ID ? mastery : undefined} testDay={testDay}
    back={<button type="button" className={`${B.link} self-start`} onClick={() => go("home")}>‹ My students</button>}
    sent={sent === "homework"} onSeeStudent={onSeeStudent}
    onSet={(p, note) => { tutoringStore.setHomework(stu, p, note); setSent("homework"); setToast(`Set for ${studentOf(stu).name}. It shows in the app now.`); }}
    onReport={() => go("report", stu)} />;
  else if (view === "report") body = <ReportForm sessions={toWrite} student={studentOf(FAMILY_ID)} sent={sent === "report"} onSeeParent={onSeeParent}
    back={<button type="button" className={`${B.link} self-start`} onClick={() => go("home")}>‹ My students</button>}
    onSend={(sessionId, r) => { tutoringStore.sendReport({ sessionId, tutorId: ME_TUTOR, studentId: FAMILY_ID, ...r }); setSent("report"); setToast("Sent to Rahma. It shows on her Tutoring page."); }} />;
  else if (view === "agreement") body = <Agreement back={<button type="button" className={`${B.link} self-start`} onClick={() => go("home")}>‹ My students</button>} />;
  else body = (
    <div className="grid grid-cols-1 gap-[14px] in-[.pv-desk]:grid-cols-[1fr_1fr]">
      <div className="flex flex-col gap-[14px]">
        <section className={B.card}>
          <h2 className={B.h2}>Coming up</h2>
          {soon.map((s) => (
            <div key={s.id} className="flex flex-col gap-2 border-b border-[#e4e1d8] pb-3 last:border-b-0 last:pb-0">
              <div className="flex flex-wrap items-baseline justify-between gap-2"><b className="text-[15px] font-semibold text-[#0f3d40]">{whenLabel(s.at)}</b><span className="text-[14px] font-medium text-[#4e6667]">{studentOf(s.student).name}</span></div>
              <LinkLine w={w} provider={me.provider} link={meetingLink(s.id, me.provider)} onOpen={openLink} />
              <button type="button" className={`${B.link} self-start`} onClick={() => go("student", s.student)}>Get ready: see {studentOf(s.student).name}'s weak topics</button>
            </div>
          ))}
          <p className={B.fine}>Use only the links shown here. Message families only in their WhatsApp group.</p>
        </section>
        <section className={B.card}>
          <h2 className={B.h2}>Reports to write</h2>
          {toWrite.length === 0 ? <p>All done. Thank you!</p> : toWrite.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[15px] font-semibold text-[#0f3d40]">Dimas · {whenLabel(s.at)}</span>
              <button type="button" className={B.btn} onClick={() => go("report")}>Write the report</button>
            </div>
          ))}
          <p className={B.fine}>Please send it within 24 hours. The parent reads it on their Tutoring page.</p>
        </section>
      </div>
      <div className="flex flex-col gap-[14px]">
        <section className={B.card}>
          <h2 className={B.h2}>My students</h2>
          {RINA_STUDENTS.map((s, i) => {
            const weak = weakTopics(spotOf(s), COUNTS, s.id === FAMILY_ID ? mastery : undefined, 1)[0];
            const hw = t.homework.filter((h) => h.studentId === s.id && !h.done).length;
            return (
              <button key={s.id} type="button" onClick={() => go("student", s.id)} className={`flex cursor-pointer items-center gap-3 rounded-[12px] border border-[#e4e1d8] bg-white px-3 py-[10px] text-left transition-colors hover:border-[#1b7f88] motion-reduce:transition-none ${FOCUS}`}>
                <Avatar name={s.name} i={i + 1} size={40} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <b className="text-[16px] font-semibold text-[#0f3d40]">{s.name} <span className="text-[13px] font-medium text-[#4e6667]">· {s.track}</span></b>
                  <span className="truncate text-[13px] font-medium text-[#4e6667]">{weak ? `Weakest: ${weak.title} (${weak.level})` : "No weak topics yet"}</span>
                </span>
                {hw > 0 && <Chip tone="amber">{hw} homework</Chip>}
                <span aria-hidden="true" className="text-[20px] text-[#4e6667]">›</span>
              </button>
            );
          })}
        </section>
        <section className={B.card}>
          <h2 className={B.h2}>Your agreement</h2>
          <p>Sessions, messages, homework and reports stay inside NextScholar.</p>
          <button type="button" className={`${B.link} self-start`} onClick={() => go("agreement")}>Read the tutor agreement</button>
        </section>
      </div>
    </div>
  );

  return (
    <Frame title="Tutor dashboard" sub="Signed in as a tutor (Kak Rina). Brand look, English." lang="en" setLang={() => {}} langs={false} dev={dev} setDev={setDev}
      url="nextscholar.id/tutor" notes={notes} toast={toast} onClose={onClose} closeRef={closeRef} scrollRef={scrollRef}>
      <div className={PAGE}>
      <BrandHead tag="Tutor" />
      <main className="mx-auto box-border flex w-full max-w-[900px] flex-col gap-4 p-4 animate-[li-pvfade_.35s_ease_both] motion-reduce:animate-none in-[.pv-desk]:px-6 in-[.pv-desk]:py-6">
        <div className="flex items-center gap-3">
          {view === "home" && <Avatar name={me.name} i={0} size={48} />}
          <div className="flex min-w-0 flex-col gap-1">
            <span className="text-[13px] font-medium text-[#4e6667]">{view === "home" ? `${me.sessionsTaught} sessions taught` : view === "student" ? `${studentOf(stu).track} · parent: ${studentOf(stu).parent}` : view === "report" ? "For the parent" : "What you agreed to"}</span>
            <h1 className={B.h1}>{view === "home" ? `Hello, ${me.name}` : view === "student" ? studentOf(stu).name : view === "report" ? "After the session" : "Tutor agreement"}</h1>
          </div>
        </div>
        {body}
      </main>
      </div>
    </Frame>
  );
}

/* ---------------- one student ---------------- */

const KINDS: [HomeworkKind, string][] = [["lesson", "Lesson"], ["paper", "Practice paper"], ["try-again", "Review set"]];
const pickKey = (p: HomeworkPick) => `${p.kind}:${p.island ?? ""}:${p.lesson ?? ""}`;

function StudentView({ st, spot, mastery, testDay, back, sent, onSet, onReport, onSeeStudent }: {
  st: TutorStudent; spot: MathsSpot; mastery?: MasteryLog; testDay?: number; back: ReactNode; sent: boolean;
  onSet: (p: HomeworkPick, note?: string) => void; onReport: () => void; onSeeStudent?: () => void;
}) {
  const t = useTutoring();
  const weak = useMemo(() => weakTopics(spot, COUNTS, mastery), [spot, mastery]);
  const due = useMemo(() => ladderToday(spot, samplePool, codeOf, siblingFor), [spot]);
  const later = useMemo(() => ladderLaterSample(spot, samplePool, SAMPLE_TODAY, testDay), [spot, testDay]);
  const choices = useMemo(() => homeworkChoices(spot, COUNTS), [spot]);
  const weakKeys = new Set(weak.map((x) => `${x.i}:${x.k}`));
  const [kind, setKind] = useState<HomeworkKind>("paper");
  const ofKind = choices.filter((c) => c.kind === kind)
    .sort((a, b) => Number(weakKeys.has(`${b.island}:${b.lesson}`)) - Number(weakKeys.has(`${a.island}:${a.lesson}`)) || (b.island ?? 0) - (a.island ?? 0) || (b.lesson ?? 0) - (a.lesson ?? 0));
  const [sel, setSel] = useState<string>("");
  const [note, setNote] = useState("");
  const chosen = ofKind.find((c) => pickKey(c) === sel) ?? ofKind[0];
  const hw = t.homework.filter((h) => h.studentId === st.id);
  const reports = t.reports.filter((r) => r.studentId === st.id);
  const isl = ISLANDS[spot.island];

  return (
    <>
      {back}
      <p className="m-0 text-[15px] font-bold text-[#0f3d40]">{isl ? `On Island ${isl.n}, ${isl.title}: lesson ${spot.lessonsDone + 1} of ${isl.lessons.length}.` : "Every maths island is done."}</p>
      <div className="grid grid-cols-1 gap-[14px] in-[.pv-desk]:grid-cols-[1fr_1fr]">
        <div className="flex flex-col gap-[14px]">
          <section className={B.card}>
            <h2 className={B.h2}>Weak topics</h2>
            <p className={B.fine}>Finished lessons with the lowest skill level (New, Tried, Familiar, Solid, Mastered). Slipped ones first.</p>
            {weak.length === 0 && <p>Nothing weak yet.</p>}
            <ol className="m-0 flex list-none flex-col gap-2 p-0">
              {weak.map((x) => (
                <li key={`${x.i}:${x.k}`} className="flex flex-col gap-[2px] rounded-[12px] border border-[#e4e1d8] bg-white px-3 py-2">
                  <div className="flex flex-wrap items-center justify-between gap-2"><b className="text-[15px] font-semibold text-[#0f3d40]">{x.title}</b><Chip tone={x.level === "Solid" ? "teal" : "amber"}>{x.level}</Chip></div>
                  <span className="text-[13px] font-medium text-[#4e6667]">{x.island}{x.slip ? ` · ${x.slip}` : ""}</span>
                </li>
              ))}
            </ol>
          </section>
          <section className={B.card}>
            <div className="flex items-center justify-between gap-2"><h2 className={B.h2}>Review list</h2><Chip>{due.length} due today · {later.length} later</Chip></div>
            <ul className="m-0 flex list-none flex-col gap-[6px] p-0">
              {[...due.map((x) => ({ i: x.i, k: x.k, right: "Due today" })), ...later.slice(0, 5).map((x) => ({ i: x.i, k: x.k, right: x.right }))].map((x, j) => (
                <li key={j} className="flex items-center justify-between gap-3 border-b border-[#e4e1d8] pb-[6px] text-[14px] last:border-b-0">
                  <span className="min-w-0 font-bold text-[#0f3d40]"><b className="text-[#0f3d40]">{codeOf(x.i)}</b> {lessonTitle(x.i, x.k)}</span>
                  <span className="flex-none text-[13px] font-semibold text-[#4e6667]">{x.right}</span>
                </li>
              ))}
              {due.length + later.length === 0 && <li className="text-[14px] text-[#0f3d40]">Nothing on the list.</li>}
            </ul>
          </section>
          <section className={B.card}>
            <h2 className={B.h2}>Recent reports</h2>
            {reports.length === 0 && <p>No reports yet.</p>}
            {reports.slice(0, 3).map((r) => (
              <div key={r.id} className="flex flex-col gap-1 border-b border-[#e4e1d8] pb-2 last:border-b-0">
                <b className="text-[14px] font-semibold text-[#0f3d40]">{tutorById(r.tutorId).name} · {dayLabel(r.at)}</b>
                <span className="text-[14px] font-semibold leading-[1.45] text-[#0f3d40]">{r.did} To practise: {r.practise}</span>
              </div>
            ))}
            {st.id === FAMILY_ID && <button type="button" className={`${B.btnG} self-start`} onClick={onReport}>After the session: write a report</button>}
          </section>
        </div>
        <div className="flex flex-col gap-[14px]">
          <section className={B.card} aria-label="Set homework">
            <h2 className={B.h2}>Set homework</h2>
            <p className={B.fine}>It shows in {st.name}'s app under Me &gt; Tutors and opens the real lesson or paper.</p>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Kind">
              {KINDS.map(([k, label]) => <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => { setKind(k); setSel(""); }} className={`${B.pick} py-2!`}><b>{label}</b></button>)}
            </div>
            {kind !== "try-again" ? (
              <label className={B.fld}>{kind === "lesson" ? "Lesson" : "Practice paper for"}
                <select className={B.input} value={chosen ? pickKey(chosen) : ""} onChange={(e) => setSel(e.target.value)}>
                  {ofKind.map((c) => { const h = homeworkTarget(c); return <option key={pickKey(c)} value={pickKey(c)}>{weakKeys.has(`${c.island}:${c.lesson}`) ? "Weak: " : ""}{codeOf(c.island!)} {h.title.replace(/^(Lesson|Practice paper): /, "")}</option>; })}
                </select>
              </label>
            ) : <p>{due.length ? `Today's ${due.length} review questions.` : "The next review questions on the list."}</p>}
            <label className={B.fld}>Note for {st.name} (optional)
              <input className={B.input} value={note} maxLength={120} onChange={(e) => setNote(e.target.value)} placeholder="Take your time on question 4." />
            </label>
            <button type="button" className={B.btnWide} disabled={!chosen} onClick={() => { if (chosen) { onSet(chosen, note); setNote(""); } }}>Set homework</button>
            {sent && st.id === FAMILY_ID && onSeeStudent && <button type="button" className={`${B.link} self-start`} onClick={onSeeStudent}>See it in Dimas's app</button>}
          </section>
          <section className={B.card}>
            <h2 className={B.h2}>Homework set</h2>
            {hw.length === 0 && <p>None yet.</p>}
            {hw.map((h) => (
              <div key={h.id} className="flex flex-col gap-[2px] border-b border-[#e4e1d8] pb-2 last:border-b-0">
                <div className="flex flex-wrap items-center justify-between gap-2"><b className="text-[15px] font-semibold text-[#0f3d40]">{h.title}</b>{h.done ? <Chip tone="teal">Done</Chip> : <Chip>Set {dayLabel(h.set)}</Chip>}</div>
                {h.note && <span className="text-[13px] font-semibold text-[#4e6667]">"{h.note}"</span>}
              </div>
            ))}
          </section>
        </div>
      </div>
    </>
  );
}

/* ---------------- after the session ---------------- */

function ReportForm({ sessions, student, sent, back, onSend, onSeeParent }: {
  sessions: TutorSession[]; student: TutorStudent; sent: boolean; back: ReactNode;
  onSend: (sessionId: string, r: { did: string; wentWell: string; practise: string; next: string }) => void; onSeeParent?: () => void;
}) {
  const [f, setF] = useState({ did: "", wentWell: "", practise: "", next: "" });
  const [sid, setSid] = useState(sessions[0]?.id ?? "");
  if (sent) return (
    <>
      {back}
      <section className={B.card} role="status">
        <h2 className={B.h2}>Sent to {student.parent.split(" ")[0]}</h2>
        <p>It shows on the parent's Tutoring page now, under Reports from tutors.</p>
        {onSeeParent && <button type="button" className={`${B.btn} self-start`} onClick={onSeeParent}>See it as the parent</button>}
      </section>
    </>
  );
  if (!sessions.length) return <>{back}<section className={B.card}><p>No reports to write. Thank you!</p></section></>;
  const fld = (k: keyof typeof f, label: string, hint: string) => (
    <label className={B.fld}>{label}
      <textarea className={`${B.input} min-h-[72px]`} value={f[k]} placeholder={hint} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
    </label>
  );
  return (
    <>
      {back}
      <section className={B.card} aria-label="Parent report">
        <div className="flex items-center gap-3"><Avatar name={student.name} i={1} size={40} /><div className="flex flex-col"><b className="text-[16px] font-semibold text-[#0f3d40]">{student.name}</b><span className="text-[13px] font-medium text-[#4e6667]">For {student.parent}. Short and plain is best.</span></div></div>
        {sessions.length > 1 ? (
          <label className={B.fld}>Session
            <select className={B.input} value={sid} onChange={(e) => setSid(e.target.value)}>{sessions.map((s) => <option key={s.id} value={s.id}>{whenLabel(s.at)}</option>)}</select>
          </label>
        ) : <span className="text-[14px] font-semibold text-[#0f3d40]">Session: {whenLabel(sessions[0]!.at)}</span>}
        {fld("did", "What we did", "Percentages greater than 100%, and two review questions.")}
        {fld("wentWell", "What went well", "He checked his answer by estimating first.")}
        {fld("practise", "What to practise", "The lesson 3 practice paper (I set it in the app).")}
        {fld("next", "Next session", "Sat 7 Nov: increasing and decreasing by a percentage.")}
        <button type="button" className={B.btnWide} disabled={!reportReady(f)} onClick={() => onSend(sid, f)}>Send to {student.parent.split(" ")[0]}</button>
        <p className={B.fine}>Please don't include the child's answers word for word, or any contact details.</p>
      </section>
    </>
  );
}

/* ---------------- the agreement ---------------- */

const AGREEMENT: string[] = [
  "I teach only in sessions booked through NextScholar, on the Zoom or Google Meet link NextScholar makes.",
  "I message families only in their NextScholar WhatsApp group (parent, me and a NextScholar number). I never chat with a child on my own, on any app.",
  "I don't share my phone number, social media or email with families or children.",
  "I set homework and write reports only inside the NextScholar app.",
  "I write a short report for the parent after every session, within 24 hours.",
  "I tell NextScholar the same day about anything that worries me about a child's safety.",
  "For 12 months after I last teach a NextScholar family, I don't teach them privately outside NextScholar.",
];

function Agreement({ back }: { back: ReactNode }) {
  return (
    <>
      {back}
      <section className={B.card}>
        <h3 className={H3}>Agreed on 20 Oct 2026</h3>
        <ol className="m-0 flex list-decimal flex-col gap-2 pl-[20px] text-[15px] leading-[1.5] text-[#0f3d40]">{AGREEMENT.map((x) => <li key={x}>{x}</li>)}</ol>
        <p className={B.fine}>Questions about the agreement: ask the NextScholar tutor team.</p>
      </section>
    </>
  );
}
