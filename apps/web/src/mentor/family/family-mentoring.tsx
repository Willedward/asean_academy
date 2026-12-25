"use client";

/* Mentoring on the parent page (25 Dec 2026): sessions left in the pack, booking a mentor's free time, moving or
 * cancelling up to 24 hours before, "the mentor didn't come", reports, homework, a short private rating now and
 * then, and a review. Drawn in the parent page's own look (B). Shown only when mentoring is switched on. */
import { useCallback, useEffect, useState } from "react";

import { B } from "@/living-islands/screens/signup/signup-parts";

import { type Homework, type Lang, type Pair, type ProfileFields, type Report, type Session, SUBJECTS, zoneName } from "../lib";

type Pack = { pack_id: string; kind: "try1" | "pack4" | "pack8" | "pack12" | "interview"; starts_on: string; ends_on: string;
  total: number; used: number; left: number; ended: boolean; started: boolean };
type FamilyChild = { student_id: string; name: string | null; packs: Pack[]; sessions: Session[]; reports: Report[];
  homework: Homework[]; rating_due: string[] };
type Family = { children: FamilyChild[]; family_time_zone: string };
type PublicMentor = Partial<ProfileFields> & { mentor_id: string; name: string; subjects: ProfileFields["subjects"];
  sessions_taught: number; reviews: { body: string; by_line: string }[]; taking_bookings?: boolean; free?: string[] };

const T = (lang: Lang) => (en: string, id: string) => (lang === "id" ? id : en);

async function call<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const r = await fetch(`/api/v1/${path}`, { method, cache: "no-store", headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body) });
  const data = await r.json().catch(() => null);
  if (!r.ok) throw new Error(data?.error?.message ?? "Something went wrong. Try again.");
  return data as T;
}

function when(iso: string, zone: string, lang: Lang, withDay = true) {
  return new Intl.DateTimeFormat(lang === "id" ? "id-ID" : "en-GB", {
    ...(withDay ? { weekday: "short", day: "numeric", month: "short" } : {}), hour: "2-digit", minute: "2-digit", hour12: false, timeZone: zone,
  }).format(new Date(iso)) + ` ${zoneName(zone)}`;
}
const dateOnly = (iso: string, lang: Lang) => new Intl.DateTimeFormat(lang === "id" ? "id-ID" : "en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

const PACK_NAMES: Record<Pack["kind"], Pair> = {
  try1: ["Try one session", "Coba satu sesi"], pack4: ["4 sessions", "4 sesi"], pack8: ["8 sessions", "8 sesi"],
  pack12: ["12 sessions", "12 sesi"], interview: ["Interview practice", "Latihan wawancara"],
};

export function FamilyMentoring({ lang }: { lang: Lang }) {
  const w = T(lang);
  const [data, setData] = useState<Family | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let gone = false;
    call<Family>("parent/mentoring").then((d) => { if (!gone) setData(d); }, (e: unknown) => { if (!gone) setError(e instanceof Error ? e.message : String(e)); });
    return () => { gone = true; };
  }, []);
  const run = useCallback(async (work: () => Promise<Family>) => {
    setError(null);
    try { setData(await work()); return true; } catch (e) { setError(e instanceof Error ? e.message : String(e)); return false; }
  }, []);
  if (!data) return error ? <p className={B.err} role="alert">{error}</p> : null;
  return (
    <>
      {error && <p className={B.err} role="alert">{error}</p>}
      {data.children.map((c) => <ChildMentoring key={c.student_id} c={c} zone={data.family_time_zone} lang={lang} w={w} run={run} />)}
    </>
  );
}

type Run = (work: () => Promise<Family>) => Promise<boolean>;

function ChildMentoring({ c, zone, lang, w, run }: { c: FamilyChild; zone: string; lang: Lang; w: ReturnType<typeof T>; run: Run }) {
  const name = c.name ?? w("Your child", "Anak Anda");
  const live = c.packs.filter((p) => p.started && !p.ended && p.left > 0);
  const left = live.reduce((n, p) => n + p.left, 0);
  const coming = c.sessions.filter((s) => s.status === "booked").sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const [booking, setBooking] = useState(false);
  const [moving, setMoving] = useState<Session | null>(null);
  const [cancelling, setCancelling] = useState<string | null>(null);
  const rateId = c.rating_due[0];
  const rateSession = c.sessions.find((s) => s.session_id === rateId);
  const taughtMentors = [...new Map(c.sessions.filter((s) => s.status === "taught").map((s) => [s.mentor_id, s.mentor_name])).entries()];

  return (
    <section className={B.card} aria-labelledby={`mt-${c.student_id}`} data-testid="family-mentoring">
      <span className={B.eye}>{w("Mentor sessions", "Sesi mentor")}</span>
      <h2 className={B.h2} id={`mt-${c.student_id}`}>{w(`${name}'s mentor`, `Mentor ${name}`)}</h2>
      {live.length ? (
        <p>{w(`${left} session${left === 1 ? "" : "s"} left`, `Sisa ${left} sesi`)} · {live.map((p) => `${lang === "id" ? PACK_NAMES[p.kind][1] : PACK_NAMES[p.kind][0]}, ${w("until", "sampai")} ${dateOnly(p.ends_on, lang)}`).join(" · ")}</p>
      ) : (
        <p>{w("No sessions left. Ask us in your WhatsApp group to add a pack, then book here.", "Tidak ada sesi tersisa. Minta kami di grup WhatsApp Anda untuk menambah paket, lalu pesan di sini.")}</p>
      )}

      {rateSession && <RateCard s={rateSession} w={w} run={run} />}

      {coming.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className={B.h2}>{w("Coming up", "Akan datang")}</h3>
          {coming.map((s) => (
            <div key={s.session_id} className={B.soft}>
              <p><b>{when(s.starts_at, zone, lang)}</b> · {s.mentor_name}{s.kind === "interview" ? ` · ${w("Interview practice", "Latihan wawancara")}` : ""}</p>
              {s.room_open && s.room_link
                ? <a className={`${B.btnWide}`} href={s.room_link} target="_blank" rel="noreferrer">{w("Join the session", "Masuk ke sesi")}</a>
                : <p className={B.fine}>{w(`The join button appears here 10 minutes before. Your child joins with you nearby.`, `Tombol masuk muncul di sini 10 menit sebelumnya. Anak Anda masuk dengan Anda di dekatnya.`)}</p>}
              {cancelling === s.session_id ? (
                <div className="flex flex-col gap-2">
                  <p>{w("Cancel this session? It goes back into your pack.", "Batalkan sesi ini? Sesi kembali ke paket Anda.")}</p>
                  <div className={B.row}>
                    <button type="button" className={B.btnRed} onClick={() => void run(() => call(`parent/mentoring/sessions/${s.session_id}/cancel`, "POST")).then(() => setCancelling(null))}>{w("Yes, cancel it", "Ya, batalkan")}</button>
                    <button type="button" className={B.btnG} onClick={() => setCancelling(null)}>{w("Keep it", "Tetap")}</button>
                  </div>
                </div>
              ) : (
                <div className={B.row}>
                  {s.can_change === "ok" ? (
                    <>
                      <button type="button" className={B.btnG} onClick={() => { setMoving(s); setBooking(false); }}>{w("Move", "Pindahkan")}</button>
                      <button type="button" className={B.link} onClick={() => setCancelling(s.session_id)}>{w("Cancel", "Batalkan")}</button>
                    </>
                  ) : s.can_change === "late" ? (
                    <p className={B.fine}>{w("Less than 24 hours to go. To change it, ask in your WhatsApp group.", "Kurang dari 24 jam lagi. Untuk mengubahnya, tanyakan di grup WhatsApp Anda.")}</p>
                  ) : null}
                  {s.can_say_mentor_absent && (
                    <button type="button" className={B.link} onClick={() => void run(() => call(`parent/mentoring/sessions/${s.session_id}/mentor-absent`, "POST"))}>{w("The mentor didn't come", "Mentor tidak datang")}</button>
                  )}
                </div>
              )}
              {moving?.session_id === s.session_id && (
                <TimePicker lang={lang} w={w} zone={zone} studentId={c.student_id} mentorId={s.mentor_id}
                  confirm={w("Move to this time", "Pindah ke waktu ini")} onClose={() => setMoving(null)}
                  onPick={(starts_at) => run(() => call(`parent/mentoring/sessions/${s.session_id}/move`, "POST", { starts_at })).then((ok) => { if (ok) setMoving(null); return ok; })} />
              )}
            </div>
          ))}
        </div>
      )}

      {left > 0 && !booking && <button type="button" className={`${B.btn} self-start`} onClick={() => { setBooking(true); setMoving(null); }}>{w("Book a session", "Pesan sesi")}</button>}
      {booking && <BookPanel c={c} zone={zone} lang={lang} w={w} run={run} onClose={() => setBooking(false)} interviewPack={live.some((p) => p.kind === "interview")} />}

      {c.reports.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className={B.h2}>{w("Reports from the mentor", "Laporan dari mentor")}</h3>
          {c.reports.slice(0, 3).map((r) => (
            <div key={r.report_id} className={B.soft}>
              <p className={B.fine}>{r.session_at ? when(r.session_at, zone, lang) : ""} · {r.mentor_name}</p>
              <dl className={B.dl}>
                {r.did && <><dt>{w("We did", "Yang dikerjakan")}</dt><dd>{r.did}</dd></>}
                {r.went_well && <><dt>{w("Went well", "Berjalan baik")}</dt><dd>{r.went_well}</dd></>}
                {r.practise && <><dt>{w("To practise", "Perlu dilatih")}</dt><dd>{r.practise}</dd></>}
                {r.next_step && <><dt>{w("Next time", "Berikutnya")}</dt><dd>{r.next_step}</dd></>}
              </dl>
            </div>
          ))}
        </div>
      )}

      {c.homework.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className={B.h2}>{w("Homework from the mentor", "PR dari mentor")}</h3>
          <ul className="m-0 flex list-none flex-col gap-1 p-0 text-[15px]">
            {c.homework.slice(0, 5).map((h) => <li key={h.homework_id}>{h.done ? "✓ " : "○ "}{h.title}{h.done ? "" : ` · ${w("not done yet", "belum selesai")}`}</li>)}
          </ul>
        </div>
      )}

      {taughtMentors.length > 0 && <ReviewBox studentId={c.student_id} mentors={taughtMentors} lang={lang} w={w} />}
      <p className={B.fine}>{w("Mentors are NextScholar alumni, checked by our team. Sessions are 60 minutes on video. Your child's mentor sees only their first name and progress in the app.", "Mentor adalah alumni NextScholar yang diperiksa tim kami. Sesi 60 menit lewat video. Mentor hanya melihat nama depan dan kemajuan anak Anda di aplikasi.")}</p>
    </section>
  );
}

function BookPanel({ c, zone, lang, w, run, onClose, interviewPack }: { c: FamilyChild; zone: string; lang: Lang; w: ReturnType<typeof T>; run: Run; onClose: () => void; interviewPack: boolean }) {
  const [mentors, setMentors] = useState<PublicMentor[] | null>(null);
  const [pick, setPick] = useState<PublicMentor | null>(null);
  const [kind, setKind] = useState<"lesson" | "interview">("lesson");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let gone = false;
    call<{ mentors: PublicMentor[] }>(`parent/mentoring/mentors?student_id=${c.student_id}`).then((d) => { if (!gone) setMentors(d.mentors); }, (e: unknown) => { if (!gone) setError(e instanceof Error ? e.message : String(e)); });
    return () => { gone = true; };
  }, [c.student_id]);
  const L = (x?: Pair | null) => (x ? (lang === "id" ? x[1] || x[0] : x[0] || x[1]) : "");
  return (
    <div className="flex flex-col gap-3 rounded-[16px] border border-[#e4e1d8] p-4" role="group" aria-label={w("Book a session", "Pesan sesi")}>
      <div className="flex items-center justify-between gap-2">
        <h3 className={B.h2}>{pick ? w(`Pick a time with ${pick.name}`, `Pilih waktu dengan ${pick.name}`) : w("Pick a mentor", "Pilih mentor")}</h3>
        <button type="button" className={B.link} onClick={pick ? () => setPick(null) : onClose}>{pick ? w("Other mentors", "Mentor lain") : w("Close", "Tutup")}</button>
      </div>
      {error && <p className={B.err} role="alert">{error}</p>}
      {!mentors ? <p className={B.fine} role="status">{w("Loading", "Memuat")}</p> : !pick ? (
        mentors.length === 0 ? <p>{w("No mentors are taking bookings right now. Ask us in your WhatsApp group.", "Belum ada mentor yang menerima pesanan. Tanyakan di grup WhatsApp Anda.")}</p> : (
          <div className="flex flex-col gap-2">
            {mentors.map((m) => (
              <button key={m.mentor_id} type="button" className={B.pick} disabled={!m.free?.length} onClick={() => setPick(m)}>
                <b>{m.name}{m.school ? ` · ${m.school}` : ""}</b>
                <small>{[m.from_city, m.year, m.subjects.map((s) => (lang === "id" ? SUBJECTS[s][1] : SUBJECTS[s][0])).join(", ")].filter(Boolean).join(" · ")}</small>
                {L(m.hello) && <small>“{L(m.hello)}”</small>}
                <small>{m.free?.length ? w(`Next free: ${when(m.free[0]!, zone, lang)}`, `Waktu luang berikutnya: ${when(m.free[0]!, zone, lang)}`) : w("No free times in the next 3 weeks", "Tidak ada waktu luang 3 minggu ke depan")}{m.sessions_taught ? ` · ${w(`${m.sessions_taught} sessions taught`, `${m.sessions_taught} sesi diajar`)}` : ""}</small>
              </button>
            ))}
          </div>
        )
      ) : (
        <>
          {L(pick.about as Pair | undefined) && <p>{L(pick.about as Pair)}</p>}
          {pick.subjects.includes("interview") && interviewPack && (
            <div className={B.row} role="radiogroup" aria-label={w("Kind of session", "Jenis sesi")}>
              {(["lesson", "interview"] as const).map((k) => (
                <button key={k} type="button" role="radio" aria-checked={kind === k} className={B.pick} onClick={() => setKind(k)}>
                  <b>{k === "lesson" ? w("Lesson", "Pelajaran") : w("Interview practice", "Latihan wawancara")}</b>
                </button>
              ))}
            </div>
          )}
          <label className={B.fld}>{w("Anything the mentor should know? (optional)", "Ada yang perlu diketahui mentor? (opsional)")}
            <input className={B.input} maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} placeholder={w("She finds ratio questions hard.", "Dia kesulitan di soal perbandingan.")} />
          </label>
          <FreeTimes times={pick.free ?? []} zone={zone} lang={lang} w={w} confirm={w("Book this time", "Pesan waktu ini")}
            onPick={(starts_at) => run(() => call("parent/mentoring/sessions", "POST", { student_id: c.student_id, mentor_id: pick.mentor_id, starts_at, kind, family_note: note.trim() || null })).then((ok) => { if (ok) onClose(); return ok; })} />
        </>
      )}
    </div>
  );
}

function TimePicker({ lang, w, zone, studentId, mentorId, confirm, onPick, onClose }: {
  lang: Lang; w: ReturnType<typeof T>; zone: string; studentId: string; mentorId: string; confirm: string;
  onPick: (iso: string) => Promise<boolean>; onClose: () => void;
}) {
  const [times, setTimes] = useState<string[] | null>(null);
  useEffect(() => {
    let gone = false;
    call<{ mentors: PublicMentor[] }>(`parent/mentoring/mentors?student_id=${studentId}`).then((d) => { if (!gone) setTimes(d.mentors.find((m) => m.mentor_id === mentorId)?.free ?? []); }, () => { if (!gone) setTimes([]); });
    return () => { gone = true; };
  }, [studentId, mentorId]);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between"><b className="text-[15px]">{w("Pick a new time", "Pilih waktu baru")}</b><button type="button" className={B.link} onClick={onClose}>{w("Close", "Tutup")}</button></div>
      {!times ? <p className={B.fine} role="status">{w("Loading", "Memuat")}</p> : <FreeTimes times={times} zone={zone} lang={lang} w={w} confirm={confirm} onPick={onPick} />}
    </div>
  );
}

function FreeTimes({ times, zone, lang, w, confirm, onPick }: { times: string[]; zone: string; lang: Lang; w: ReturnType<typeof T>; confirm: string; onPick: (iso: string) => Promise<boolean> }) {
  const [chosen, setChosen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!times.length) return <p>{w("No free times in the next 3 weeks.", "Tidak ada waktu luang 3 minggu ke depan.")}</p>;
  const days = new Map<string, string[]>();
  for (const t of times) {
    const d = new Intl.DateTimeFormat(lang === "id" ? "id-ID" : "en-GB", { weekday: "long", day: "numeric", month: "short", timeZone: zone }).format(new Date(t));
    days.set(d, [...(days.get(d) ?? []), t]);
  }
  return (
    <div className="flex flex-col gap-3">
      {[...days.entries()].slice(0, 8).map(([d, list]) => (
        <fieldset key={d} className="m-0 flex flex-col gap-2 border-0 p-0">
          <legend className="mb-1 text-[14px] font-semibold">{d}</legend>
          <div className="flex flex-wrap gap-2">
            {list.map((t) => (
              <button key={t} type="button" aria-pressed={chosen === t} onClick={() => setChosen(t)}
                className={`min-h-11 cursor-pointer rounded-full border px-4 text-[15px] font-semibold ${chosen === t ? "border-[#1b7f88] bg-[#e6f0ef] text-[#0f3d40]" : "border-[#7f9292] bg-white text-[#0f3d40]"}`}>
                {when(t, zone, lang, false)}
              </button>
            ))}
          </div>
        </fieldset>
      ))}
      <button type="button" className={`${B.btn} self-start`} disabled={!chosen || busy}
        onClick={() => { if (!chosen) return; setBusy(true); void onPick(chosen).finally(() => setBusy(false)); }}>{confirm}</button>
      <p className={B.fine}>{w("You can move or cancel up to 24 hours before.", "Anda bisa memindah atau membatalkan sampai 24 jam sebelumnya.")}</p>
    </div>
  );
}

function RateCard({ s, w, run }: { s: Session; w: ReturnType<typeof T>; run: Run }) {
  const [helpful, setHelpful] = useState<number | null>(null);
  const [again, setAgain] = useState<boolean | null>(null);
  const [uneasy, setUneasy] = useState<boolean | null>(null);
  const [note, setNote] = useState("");
  const send = (skipped: boolean) => run(() => call(`parent/mentoring/sessions/${s.session_id}/rating`, "PUT",
    skipped ? { skipped: true } : { helpful, book_again: again, uncomfortable: uneasy, note: note.trim() || null }));
  const yesNo = (value: boolean | null, set: (v: boolean) => void, label: string) => (
    <div className="flex flex-col gap-1">
      <span className="text-[14px] font-semibold">{label}</span>
      <div className={B.row} role="radiogroup" aria-label={label}>
        {([true, false] as const).map((v) => <button key={String(v)} type="button" role="radio" aria-checked={value === v} className={B.pick} onClick={() => set(v)}><b>{v ? w("Yes", "Ya") : w("No", "Tidak")}</b></button>)}
      </div>
    </div>
  );
  return (
    <div className={B.soft} role="group" aria-label={w("How was it?", "Bagaimana sesinya?")}>
      <p><b>{w(`How was the session with ${s.mentor_name}?`, `Bagaimana sesi dengan ${s.mentor_name}?`)}</b> {w("Only our team sees this. Three quick taps.", "Hanya tim kami yang melihat ini. Tiga ketukan cepat.")}</p>
      <div className="flex flex-col gap-1">
        <span className="text-[14px] font-semibold">{w("How helpful was it? 1 is not at all, 5 is very", "Seberapa membantu? 1 tidak sama sekali, 5 sangat")}</span>
        <div className={B.row} role="radiogroup" aria-label={w("How helpful", "Seberapa membantu")}>
          {[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" role="radio" aria-checked={helpful === n} className={`${B.pick} min-w-11 items-center`} onClick={() => setHelpful(n)}><b>{n}</b></button>)}
        </div>
      </div>
      {yesNo(again, setAgain, w("Would you book this mentor again?", "Apakah Anda akan memesan mentor ini lagi?"))}
      {yesNo(uneasy, setUneasy, w("Did anything make you or your child uncomfortable?", "Apakah ada yang membuat Anda atau anak Anda tidak nyaman?"))}
      {uneasy && <label className={B.fld}>{w("Tell us what happened. We read it the same day.", "Ceritakan yang terjadi. Kami membacanya di hari yang sama.")}<textarea className={B.input} rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} /></label>}
      <div className={B.row}>
        <button type="button" className={B.btn} disabled={helpful === null || again === null || uneasy === null} onClick={() => void send(false)}>{w("Send", "Kirim")}</button>
        <button type="button" className={B.link} onClick={() => void send(true)}>{w("Skip", "Lewati")}</button>
      </div>
    </div>
  );
}

function ReviewBox({ studentId, mentors, lang, w }: { studentId: string; mentors: [string, string][]; lang: Lang; w: ReturnType<typeof T> }) {
  const [open, setOpen] = useState(false);
  const [mentorId, setMentorId] = useState(mentors[0]![0]);
  const [body, setBody] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (sent) return <p className={B.ok} role="status">{w("Thank you. We'll check your review, then other families can read it.", "Terima kasih. Kami akan memeriksa ulasan Anda, lalu keluarga lain bisa membacanya.")}</p>;
  if (!open) return <button type="button" className={`${B.link} self-start`} onClick={() => setOpen(true)}>{w("Write a review for other families", "Tulis ulasan untuk keluarga lain")}</button>;
  return (
    <div className="flex flex-col gap-2">
      {mentors.length > 1 && (
        <label className={B.fld}>{w("Mentor", "Mentor")}<select className={B.input} value={mentorId} onChange={(e) => setMentorId(e.target.value)}>{mentors.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></label>
      )}
      <label className={B.fld}>{w("Your review", "Ulasan Anda")}<textarea className={B.input} rows={3} maxLength={600} value={body} onChange={(e) => setBody(e.target.value)} placeholder={w("What changed for your child?", "Apa yang berubah pada anak Anda?")} /></label>
      <p className={B.fine}>{w("Shown with \"Parent of a Sec 1 student\", never your name.", "Ditampilkan dengan \"Orang tua siswa Sec 1\", tanpa nama Anda.")}</p>
      {error && <p className={B.err} role="alert">{error}</p>}
      <div className={B.row}>
        <button type="button" className={B.btn} disabled={body.trim().length < 10} onClick={() => {
          setError(null);
          call("parent/mentoring/reviews", "POST", { mentor_id: mentorId, student_id: studentId, body, language: lang }).then(() => setSent(true), (e: unknown) => setError(e instanceof Error ? e.message : String(e)));
        }}>{w("Send review", "Kirim ulasan")}</button>
        <button type="button" className={B.link} onClick={() => setOpen(false)}>{w("Cancel", "Batal")}</button>
      </div>
    </div>
  );
}
