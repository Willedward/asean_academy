"use client";

/* Sessions: the list (coming up, past, cancelled) and one session: get ready, join, say how it went, write the
 * parent report (with the score sheet for interview practice), set homework, flag a worry. */
import { type ReactNode, useState } from "react";

import { Loading, PageHead, useLoad, useMentor } from "../mentor-app";
import {
  api, both, clock, day, LEVELS, type Report, SCORE_ROWS, type ScoreRowKey, type ScoreSheet, type Session,
  type SessionDetail, type Snapshot, type StudentDetail,
} from "../lib";
import { Area, Avatar, BackLink, Btn, btnClass, Card, Chip, Empty, Field, H2, Icon, Muted, Notice, Row, Select, Tabs } from "../ui";
import { ChildSnapshot, HiddenChild, HomeworkBox, PastReports, ReportText } from "./child";

type Tab = "upcoming" | "past" | "cancelled";

export function StatusChip({ s }: { s: Session }) {
  const { w } = useMentor();
  switch (s.status) {
    case "booked": return <Chip tone="teal">{w("Booked", "Dipesan")}</Chip>;
    case "taught": return s.has_report ? <Chip>{w("Report sent", "Laporan terkirim")}</Chip> : <Chip tone="coral">{w("Report to write", "Laporan belum ditulis")}</Chip>;
    case "child_absent": return <Chip>{w("Child didn't come", "Anak tidak datang")}</Chip>;
    case "mentor_absent": return <Chip tone="coral">{w("You couldn't make it", "Anda berhalangan")}</Chip>;
    default: return <Chip>{w("Cancelled", "Dibatalkan")}</Chip>;
  }
}

export function SessionRow({ s, extra }: { s: Session; extra?: ReactNode }) {
  const { w, lang, mentor, go } = useMentor();
  const mine = mentor.availability.time_zone;
  return (
    <Row onClick={() => go("session", s.session_id)} label={`${s.student_name ?? ""}, ${day(s.starts_at, mine, lang)} ${clock(s.starts_at, mine, lang)}`}>
      <Avatar name={s.student_name ?? "?"} />
      <span className="flex min-w-0 flex-1 flex-col">
        <b className="truncate text-[16px] font-semibold">{s.student_name}{s.kind === "interview" ? ` · ${w("Interview", "Wawancara")}` : ""}</b>
        <span className="mt-num text-[14px] text-[var(--mt-muted)]">{day(s.starts_at, mine, lang)}, {both(s.starts_at, mine, mentor.family_time_zone, lang)}</span>
        <span className="mt-1 flex sm:hidden">{extra ?? <StatusChip s={s} />}</span>
      </span>
      <span className="hidden flex-none sm:inline-flex">{extra ?? <StatusChip s={s} />}</span>
    </Row>
  );
}

/** The full-width join button. Until it opens, it says when it will. */
export function RoomButton({ s }: { s: Session }) {
  const { w, mentor, lang } = useMentor();
  if (s.status !== "booked") return null;
  if (!mentor.room.link) return <Notice>{w("Your meeting room isn't ready yet. The team will add it.", "Ruang meeting Anda belum siap. Tim akan menambahkannya.")}</Notice>;
  if (!s.room_open || !s.room_link) {
    const opens = new Date(Date.parse(s.starts_at) - 10 * 60_000).toISOString();
    return (
      <div className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-dashed border-[var(--mt-line-strong)] px-4 text-center text-[15px] font-semibold text-[var(--mt-muted)]">
        <Icon name="link" size={18} />{w(`The meeting button appears at ${clock(opens, mentor.availability.time_zone, lang)}`, `Tombol meeting muncul pukul ${clock(opens, mentor.availability.time_zone, lang)}`)}
      </div>
    );
  }
  return (
    <a href={s.room_link} target="_blank" rel="noreferrer" className={`${btnClass("gold")} min-h-12 w-full`}>
      <Icon name="live" />{w("Open the meeting", "Buka meeting")}
    </a>
  );
}

export function SessionsList() {
  const { w } = useMentor();
  const [tab, setTab] = useState<Tab>("upcoming");
  const { data, error, again } = useLoad<{ sessions: Session[] }>(`mentor/sessions?tab=${tab}`);
  return (
    <>
      <PageHead title={w("Sessions", "Sesi")} sub={w("Families book from your free times. The team handles any changes.", "Keluarga memesan dari waktu luang Anda. Tim yang mengurus perubahan.")} />
      <Tabs label={w("Sessions", "Sesi")} value={tab} onChange={setTab}
        tabs={[["upcoming", w("Coming up", "Akan datang")], ["past", w("Past", "Selesai")], ["cancelled", w("Cancelled", "Dibatalkan")]]} />
      <div role="tabpanel" className="flex flex-col gap-2">
        {!data ? <Loading error={error} again={again} /> : data.sessions.length === 0 ? (
          <Empty title={tab === "upcoming" ? w("Nothing booked yet", "Belum ada yang memesan") : tab === "past" ? w("No past sessions yet", "Belum ada sesi selesai") : w("Nothing cancelled", "Tidak ada yang dibatalkan")}>
            {tab === "upcoming" ? w("New bookings show here as soon as a family makes them.", "Pesanan baru langsung muncul di sini.") : undefined}
          </Empty>
        ) : data.sessions.map((s) => <SessionRow key={s.session_id} s={s} />)}
      </div>
    </>
  );
}

export function SessionPage({ id }: { id: string }) {
  const { w, lang, mentor, go, toast } = useMentor();
  const { data, setData, error, again } = useLoad<SessionDetail>(`mentor/sessions/${id}`);
  const [asking, setAsking] = useState<null | "child_absent" | "mentor_absent">(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  if (!data) return <><BackLink onClick={() => go("sessions")}>{w("Sessions", "Sesi")}</BackLink><Loading error={error} again={again} /></>;
  const s = data.session;
  const mine = mentor.availability.time_zone;
  const name = data.snapshot.first_name;

  async function outcome(o: "taught" | "child_absent" | "mentor_absent") {
    setBusy(true); setProblem("");
    try {
      setData(await api<SessionDetail>(`mentor/sessions/${id}/outcome`, { method: "POST", body: { outcome: o } }));
      setAsking(null);
      toast(o === "taught" ? w("Saved. Now write the report.", "Tersimpan. Sekarang tulis laporannya.") : w("Saved. The team can see it.", "Tersimpan. Tim bisa melihatnya."));
    } catch (e) { setProblem(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  }

  return (
    <>
      <BackLink onClick={() => go("sessions")}>{w("Sessions", "Sesi")}</BackLink>
      <PageHead over={`${day(s.starts_at, mine, lang)} · ${both(s.starts_at, mine, mentor.family_time_zone, lang)} · ${s.minutes} ${w("min", "menit")}`}
        title={s.kind === "interview" ? w(`Interview practice with ${name}`, `Latihan wawancara dengan ${name}`) : w(`Session with ${name}`, `Sesi dengan ${name}`)}
        action={<StatusChip s={s} />} />
      {s.moved_from && <Muted>{w(`Moved from ${day(s.moved_from, mine, lang)}, ${clock(s.moved_from, mine, lang)}.`, `Dipindah dari ${day(s.moved_from, mine, lang)}, ${clock(s.moved_from, mine, lang)}.`)}</Muted>}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          {s.status === "booked" && (
            <Card label={w("Join and say how it went", "Masuk dan catat hasilnya")}>
              {s.family_note && <Notice>{w("From the family", "Dari keluarga")}: {s.family_note}</Notice>}
              <RoomButton s={s} />
              <H2>{w("How did it go?", "Bagaimana sesinya?")}</H2>
              {!data.can_say.taught && !data.can_say.child_absent && !data.can_say.mentor_absent ? (
                <Muted>{w("After the session starts, come back here to say how it went.", "Setelah sesi dimulai, kembali ke sini untuk mencatat hasilnya.")}</Muted>
              ) : (
              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                <Btn kind="outline" disabled={busy || !data.can_say.taught} onClick={() => outcome("taught")}><Icon name="check" size={18} />{w("I taught it", "Saya sudah mengajar")}</Btn>
                <Btn disabled={busy || !data.can_say.child_absent} onClick={() => setAsking("child_absent")}>{w(`${name} didn't come`, `${name} tidak datang`)}</Btn>
                <Btn kind="quiet" disabled={busy || !data.can_say.mentor_absent} onClick={() => setAsking("mentor_absent")}>{w("I couldn't make it", "Saya berhalangan")}</Btn>
              </div>
              )}
              {data.can_say.taught && !data.can_say.child_absent && (
                <Muted>{w(`If ${name} hasn't come, wait 10 minutes. Then you can say so here.`, `Jika ${name} belum datang, tunggu 10 menit. Setelah itu Anda bisa mencatatnya di sini.`)}</Muted>
              )}
              {asking && (
                <div role="group" aria-labelledby="ask-title" className="flex flex-col gap-3 rounded-xl border border-[var(--mt-gold-edge)] bg-[var(--mt-gold-soft)] p-3">
                  <b id="ask-title" className="text-[16px]">{asking === "child_absent" ? w(`Mark that ${name} didn't come?`, `Catat bahwa ${name} tidak datang?`) : w("Mark that you couldn't make it?", "Catat bahwa Anda berhalangan?")}</b>
                  <span className="text-[15px] leading-[1.5]">{asking === "child_absent"
                    ? w("The family uses up this session and the team is told. You waited at least 10 minutes in the room.", "Sesi ini terpakai dan tim diberi tahu. Anda sudah menunggu minimal 10 menit di ruang meeting.")
                    : w("The family gets this session back and the team is told. Please also tell the team in your mentor group.", "Keluarga mendapat sesi ini kembali dan tim diberi tahu. Mohon beri tahu juga tim di grup mentor Anda.")}</span>
                  <div className="flex flex-wrap gap-2">
                    <Btn autoFocus kind={asking === "mentor_absent" ? "danger" : "outline"} disabled={busy} onClick={() => outcome(asking)}>{w("Yes, mark it", "Ya, catat")}</Btn>
                    <Btn kind="quiet" onClick={() => setAsking(null)}>{w("Go back", "Kembali")}</Btn>
                  </div>
                </div>
              )}
              {problem && <Notice tone="error">{problem}</Notice>}
            </Card>
          )}
          {s.status === "taught" && (
            data.report?.status === "sent"
              ? <Card label={w("Report sent", "Laporan terkirim")}><H2>{w("Report sent", "Laporan terkirim")}</H2><ReportText r={data.report} /><Muted>{w("To change a sent report, ask the team.", "Untuk mengubah laporan yang sudah dikirim, hubungi tim.")}</Muted></Card>
              : <ReportForm id={id} detail={data} onSaved={setData} />
          )}
          {data.visible && "lessons_started" in data.snapshot
            ? <ChildSnapshot s={data.snapshot as Snapshot} />
            : <HiddenChild name={name} />}
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          {data.visible && data.homework && (
            <HomeworkBox studentId={s.student_id} homework={data.homework} choices={data.homework_choices ?? []}
              weak={"weakest" in data.snapshot ? (data.snapshot as Snapshot).weakest.map((x) => x.lesson_key) : []}
              sessionId={s.session_id} onSaved={(d: StudentDetail) => setData({ ...data, homework: d.homework })} />
          )}
          {data.visible && (
            <section aria-labelledby="last-reports" className="flex flex-col gap-2">
              <H2 id="last-reports">{w("Last reports", "Laporan terakhir")}</H2>
              <PastReports reports={(data.reports ?? []).filter((r) => r.session_id !== s.session_id)} />
            </section>
          )}
          <Card tone="sea" label={w("Something worried you?", "Ada yang membuat Anda khawatir?")}>
            <b className="text-[16px]">{w("Something worried you?", "Ada yang membuat Anda khawatir?")}</b>
            <Muted>{w("Tell the team the same day. Only the team reads it, never the family.", "Beri tahu tim di hari yang sama. Hanya tim yang membacanya, bukan keluarga.")}</Muted>
            <Btn className="self-start" onClick={() => go("help", s.session_id)}><Icon name="shield" size={18} />{w("Tell the team", "Beri tahu tim")}</Btn>
          </Card>
        </div>
      </div>
    </>
  );
}

const EMPTY_SHEET: ScoreSheet = { rows: {}, keep: "", fix: ["", "", ""] };

function ReportForm({ id, detail, onSaved }: { id: string; detail: SessionDetail; onSaved: (d: SessionDetail) => void }) {
  const { w, lang, toast, mentor } = useMentor();
  const s = detail.session;
  const start = detail.report;
  const [r, setR] = useState<Report>({
    language: start?.language ?? lang, did: start?.did ?? "", went_well: start?.went_well ?? "",
    practise: start?.practise ?? "", next_step: start?.next_step ?? "",
    score_sheet: s.kind === "interview" ? { ...EMPTY_SHEET, ...(start?.score_sheet ?? {}), fix: [...(start?.score_sheet?.fix ?? []), "", "", ""].slice(0, 3) } : null,
    sent_at: null,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k: keyof Report, v: string) => setR((x) => ({ ...x, [k]: v }));
  const sheet = r.score_sheet;
  const setRow = (k: ScoreRowKey, patch: Partial<{ level: 1 | 2 | 3 | 4; note: string }>) => setR((x) => ({
    ...x, score_sheet: { ...x.score_sheet!, rows: { ...x.score_sheet!.rows, [k]: { level: 3, note: "", ...x.score_sheet!.rows[k], ...patch } } },
  }));
  const complete = [r.did, r.went_well, r.practise, r.next_step].every((x) => x.trim())
    && (!sheet || SCORE_ROWS.every(([k]) => sheet.rows[k]));
  async function save(send: boolean) {
    setBusy(true); setError("");
    try {
      const body = { language: r.language, did: r.did, went_well: r.went_well, practise: r.practise, next_step: r.next_step, send,
        score_sheet: sheet ? { ...sheet, fix: sheet.fix.map((x) => x.trim()).filter(Boolean) } : null };
      onSaved(await api<SessionDetail>(`mentor/sessions/${id}/report`, { method: "PUT", body }));
      toast(send ? w("Report sent to the family.", "Laporan terkirim ke keluarga.") : w("Draft saved.", "Draf tersimpan."));
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  }
  const due = s.report_due_at;
  const boxes: [keyof Report, string, string][] = [
    ["did", w("What we did", "Yang kami kerjakan"), w("e.g. We worked on ratio word problems with bar models.", "Contoh: Kami mengerjakan soal cerita perbandingan dengan model batang.")],
    ["went_well", w("What went well", "Yang berjalan baik"), w("e.g. He drew the bar model on his own by the third question.", "Contoh: Di soal ketiga dia sudah menggambar model batang sendiri.")],
    ["practise", w("What to practise", "Yang perlu dilatih"), w("e.g. Reading the question twice before starting.", "Contoh: Membaca soal dua kali sebelum mulai.")],
    ["next_step", w("Next session", "Sesi berikutnya"), w("e.g. Percentages, then a short timed set.", "Contoh: Persentase, lalu satu set soal singkat berwaktu.")],
  ];
  return (
    <Card label={w("Report for the parents", "Laporan untuk orang tua")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <H2>{w("Report for the parents", "Laporan untuk orang tua")}</H2>
        {due && <span className="mt-num text-[14px] font-semibold">{w(`Send by ${day(due, mentor.availability.time_zone, lang)}, ${clock(due, mentor.availability.time_zone, lang)}`, `Kirim sebelum ${day(due, mentor.availability.time_zone, lang)}, ${clock(due, mentor.availability.time_zone, lang)}`)}</span>}
      </div>
      <Muted>{w("One or two plain sentences in each box. The family reads this in the app.", "Satu atau dua kalimat sederhana di setiap kotak. Keluarga membacanya di aplikasi.")}</Muted>
      <Field label={w("Written in", "Ditulis dalam")}>
        <Select value={r.language} onChange={(e) => setR((x) => ({ ...x, language: e.target.value as Report["language"] }))} className="sm:max-w-[240px]">
          <option value="en">English</option><option value="id">Bahasa Indonesia</option>
        </Select>
      </Field>
      {boxes.map(([k, label, eg]) => (
        <Field key={k} label={label} count={`${String(r[k] ?? "").length}/600`}>
          <Area value={String(r[k] ?? "")} maxLength={600} rows={2} placeholder={eg} onChange={(e) => set(k, e.target.value)} />
        </Field>
      ))}
      {sheet && (
        <fieldset className="m-0 flex flex-col gap-3 rounded-xl border border-[var(--mt-line)] bg-[var(--mt-card)] p-3">
          <legend className="px-1 text-[16px] font-semibold">{w("Interview score sheet", "Lembar nilai wawancara")}</legend>
          {SCORE_ROWS.map(([k, label]) => {
            const row = sheet.rows[k];
            return (
              <div key={k} className="flex flex-col gap-2 border-b border-[var(--mt-line)] pb-3 last:border-0 last:pb-0">
                <span id={`row-${k}`} className="text-[15px] font-semibold">{lang === "id" ? label[1] : label[0]}</span>
                <div role="radiogroup" aria-labelledby={`row-${k}`} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {([1, 2, 3, 4] as const).map((lv) => (
                    <label key={lv} className={`flex min-h-11 cursor-pointer items-center justify-center gap-1 rounded-xl border px-2 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--mt-focus)] text-center text-[14px] font-semibold ${row?.level === lv ? "border-[var(--mt-teal)] bg-[var(--mt-teal-soft)] text-[var(--mt-ink)]" : "border-[var(--mt-line-strong)] text-[var(--mt-muted)]"}`}>
                      <input type="radio" className="sr-only" name={`lv-${k}`} checked={row?.level === lv} onChange={() => setRow(k, { level: lv })} />
                      {row?.level === lv && <Icon name="check" size={16} />}{lang === "id" ? LEVELS[lv][1] : LEVELS[lv][0]}
                    </label>
                  ))}
                </div>
                {row && <Area aria-label={w("Note for this row", "Catatan untuk baris ini")} rows={1} maxLength={300} value={row.note}
                  placeholder={w("One line, optional", "Satu baris, opsional")} onChange={(e) => setRow(k, { note: e.target.value })} className="min-h-[48px]" />}
              </div>
            );
          })}
          <Field label={w("One thing to keep doing", "Satu hal yang perlu dipertahankan")}>
            <Area rows={1} maxLength={300} value={sheet.keep} onChange={(e) => setR((x) => ({ ...x, score_sheet: { ...x.score_sheet!, keep: e.target.value } }))} className="min-h-[48px]" />
          </Field>
          {sheet.fix.map((f, i) => (
            <Field key={i} label={w(`Fix ${i + 1}`, `Perbaikan ${i + 1}`)}>
              <Area rows={1} maxLength={200} value={f} className="min-h-[48px]"
                onChange={(e) => setR((x) => ({ ...x, score_sheet: { ...x.score_sheet!, fix: x.score_sheet!.fix.map((y, j) => (j === i ? e.target.value : y)) } }))} />
            </Field>
          ))}
        </fieldset>
      )}
      {error && <Notice tone="error">{error}</Notice>}
      <div className="flex flex-wrap items-center gap-2">
        <Btn kind="gold" disabled={busy || !complete} onClick={() => save(true)}>{w("Send to the family", "Kirim ke keluarga")}</Btn>
        <Btn disabled={busy} onClick={() => save(false)}>{w("Save draft", "Simpan draf")}</Btn>
        {!complete && <span className="text-[14px] text-[var(--mt-muted)]">{sheet ? w("Fill in the four boxes and all five rows to send.", "Isi keempat kotak dan kelima baris untuk mengirim.") : w("Fill in all four boxes to send.", "Isi keempat kotak untuk mengirim.")}</span>}
      </div>
    </Card>
  );
}
