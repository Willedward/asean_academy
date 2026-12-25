"use client";

/* What a mentor may see about a child, shared by the session page and the student page: first name, track,
 * progress, weak topics, Try again, the latest mock, homework and recent reports. Nothing else. */
import { useState } from "react";

import { useMentor } from "../mentor-app";
import { api, type Choice, day, type Homework, LEVELS, type Report, SCORE_ROWS, type Snapshot, type StudentDetail } from "../lib";
import { Btn, Card, Chip, Empty, Fact, Field, H2, Input, Muted, Notice, Select } from "../ui";

export function ChildSnapshot({ s }: { s: Snapshot }) {
  const { w, lang, mentor } = useMentor();
  const zone = mentor.availability.time_zone;
  return (
    <Card label={w(`${s.first_name}'s progress`, `Kemajuan ${s.first_name}`)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <H2>{w(`${s.first_name}'s progress`, `Kemajuan ${s.first_name}`)}</H2>
        {s.track && <Chip>{s.track}</Chip>}
      </div>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Fact label={w("Lessons mastered", "Pelajaran dikuasai")} value={`${s.lessons_learned} / ${s.lessons_started}`} sub={w("of lessons started", "dari pelajaran yang dimulai")} />
        <Fact label={w("Readiness check", "Cek kesiapan")} value={s.readiness_percent === null ? w("Not yet", "Belum") : `${s.readiness_percent}%`} sub={s.readiness_percent === null ? w("Not taken yet", "Belum dikerjakan") : undefined} />
        <Fact label={w("Questions to retry", "Soal ulang")} value={s.try_again.due} sub={s.try_again.queued ? w(`due now, ${s.try_again.queued} later`, `sekarang, ${s.try_again.queued} nanti`) : w("due now", "untuk sekarang")} />
        <Fact label={w("Latest mock", "Ujian latihan terakhir")}
          value={s.latest_mock?.marks != null && s.latest_mock.out_of ? `${s.latest_mock.marks} / ${s.latest_mock.out_of}` : "–"}
          sub={s.latest_mock ? day(s.latest_mock.submitted_at, zone, lang) : w("None yet", "Belum ada")} />
      </div>
      <div className="flex flex-col gap-2">
        <b className="text-[15px]">{w("Weakest topics", "Topik paling lemah")}</b>
        {s.weakest.length === 0 ? <Muted>{w("Not enough practice yet to tell.", "Latihan belum cukup untuk diketahui.")}</Muted> : (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {s.weakest.map((x) => (
              <li key={x.lesson_key} className="flex items-center gap-3 text-[15px]">
                <span className="line-clamp-2 min-w-0 flex-1 break-words">{x.title}</span>
                <span aria-hidden="true" className="h-2 w-24 flex-none overflow-hidden rounded-full bg-[var(--mt-sea)]">
                  <span className="block h-full rounded-full bg-[var(--mt-coral)]" style={{ width: `${Math.max(4, x.percent)}%` }} />
                </span>
                <span className="mt-num w-11 flex-none text-right font-semibold">{x.percent}%</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <Muted>{s.last_active_at
        ? w(`Last practised ${day(s.last_active_at, zone, lang)}.`, `Terakhir berlatih ${day(s.last_active_at, zone, lang)}.`)
        : w("Hasn't practised in the app yet.", "Belum berlatih di aplikasi.")}</Muted>
    </Card>
  );
}

export function HiddenChild({ name }: { name: string }) {
  const { w } = useMentor();
  return (
    <Notice>{w(`You can see ${name}'s progress while a session is booked, and for 30 days after your last one.`, `Anda bisa melihat kemajuan ${name} selama ada sesi yang dipesan, dan 30 hari setelah sesi terakhir Anda.`)}</Notice>
  );
}

const KINDS: [Homework["kind"], string, string][] = [
  ["lesson", "A lesson", "Satu pelajaran"],
  ["practice", "A lesson's practice", "Latihan pelajaran"],
  ["try_again", "Their Try again set", "Set Coba lagi"],
];

export function HomeworkBox({ studentId, homework, choices: all, weak = [], sessionId, onSaved }: {
  studentId: string; homework: Homework[]; choices: Choice[]; weak?: string[]; sessionId?: string; onSaved: (d: StudentDetail) => void;
}) {
  const choices = [...all.filter((c) => weak.includes(c.lesson_key)), ...all.filter((c) => !weak.includes(c.lesson_key))];
  const { w, lang, mentor, toast } = useMentor();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<Homework["kind"]>("practice");
  const [key, setKey] = useState(choices[0]?.lesson_key ?? "");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function save() {
    setBusy(true); setError("");
    try {
      const d = await api<StudentDetail>(`mentor/students/${studentId}/homework`, { method: "POST",
        body: { kind, lesson_key: kind === "try_again" ? null : key, note: note.trim() || null, session_id: sessionId ?? null } });
      onSaved(d); setOpen(false); setNote("");
      toast(w("Homework set. It's in the child's app now.", "PR diberikan. Sudah ada di aplikasi anak."));
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  }
  const zone = mentor.availability.time_zone;
  return (
    <Card label={w("Homework", "PR")}>
      <div className="flex items-center justify-between gap-2">
        <H2>{w("Homework", "PR")}</H2>
        {!open && <Btn onClick={() => setOpen(true)}>{w("Set homework", "Beri PR")}</Btn>}
      </div>
      {open && (
        <div className="flex flex-col gap-3 rounded-xl border border-[var(--mt-line)] bg-[var(--mt-sea)] p-3">
          <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
            <legend className="mb-1 text-[15px] font-semibold">{w("What to set", "Apa yang diberikan")}</legend>
            {KINDS.map(([k, en, id]) => (
              <label key={k} className="flex cursor-pointer items-center gap-3 text-[15px]">
                <input type="radio" name="hw-kind" checked={kind === k} onChange={() => setKind(k)} className="h-5 w-5 accent-[var(--mt-teal)]" />
                {lang === "id" ? id : en}
              </label>
            ))}
          </fieldset>
          {kind !== "try_again" && (
            <Field label={w("Lesson", "Pelajaran")} hint={w("Weakest topics come first.", "Topik paling lemah ada di atas.")}>
              <Select value={key} onChange={(e) => setKey(e.target.value)}>
                {choices.map((c) => <option key={c.lesson_key} value={c.lesson_key}>{c.title}</option>)}
              </Select>
            </Field>
          )}
          <Field label={w("A short note (optional)", "Catatan singkat (opsional)")} count={`${note.length}/120`}>
            <Input value={note} maxLength={120} onChange={(e) => setNote(e.target.value)} placeholder={w("Take your time on question 4.", "Pelan-pelan di soal nomor 4.")} />
          </Field>
          {error && <Notice tone="error">{error}</Notice>}
          <div className="flex flex-wrap gap-2">
            <Btn kind="gold" disabled={busy || (kind !== "try_again" && !key)} onClick={save}>{w("Set it", "Berikan")}</Btn>
            <Btn kind="quiet" onClick={() => setOpen(false)}>{w("Cancel", "Batal")}</Btn>
          </div>
        </div>
      )}
      {homework.length === 0 ? <Muted>{w("No homework set yet.", "Belum ada PR.")}</Muted> : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {homework.slice(0, 6).map((h) => (
            <li key={h.homework_id} className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--mt-line)] px-3 py-2 text-[15px]">
              <span className="min-w-0 flex-1">
                <b className="font-semibold">{h.title}</b>
                {h.note && <span className="block text-[14px] text-[var(--mt-muted)]">{h.note}</span>}
              </span>
              <span className="text-[13px] text-[var(--mt-muted)]">{day(h.set_at, zone, lang)}</span>
              {h.done ? <Chip tone="teal">{w("Done", "Selesai")}</Chip> : <Chip>{w("Not yet", "Belum")}</Chip>}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export function PastReports({ reports }: { reports: Report[] }) {
  const { w, lang, mentor } = useMentor();
  if (!reports.length) return <Empty title={w("No reports yet", "Belum ada laporan")}>{w("Reports you and other mentors send show here.", "Laporan dari Anda dan mentor lain muncul di sini.")}</Empty>;
  return (
    <div className="flex flex-col gap-3">
      {reports.map((r) => (
        <Card key={r.report_id ?? r.session_at}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <b className="text-[16px]">{r.session_at ? day(r.session_at, mentor.availability.time_zone, lang) : ""}{r.mentor_name ? ` · ${r.mentor_name}` : ""}</b>
            {r.kind === "interview" && <Chip>{w("Interview", "Wawancara")}</Chip>}
          </div>
          <ReportText r={r} />
        </Card>
      ))}
    </div>
  );
}

export function ReportText({ r }: { r: Report }) {
  const { w, lang } = useMentor();
  const rows: [string, string][] = [
    [w("What we did", "Yang kami kerjakan"), r.did], [w("What went well", "Yang berjalan baik"), r.went_well],
    [w("What to practise", "Yang perlu dilatih"), r.practise], [w("Next session", "Sesi berikutnya"), r.next_step],
  ];
  return (
    <dl className="m-0 grid gap-3 sm:grid-cols-2">
      {rows.filter(([, v]) => v).map(([k, v]) => (
        <div key={k} className="flex flex-col gap-1">
          <dt className="text-[13px] font-semibold text-[var(--mt-muted)]">{k}</dt>
          <dd className="m-0 text-[15px] leading-[1.5]">{v}</dd>
        </div>
      ))}
      {r.score_sheet && (
        <div className="flex flex-col gap-1 sm:col-span-2">
          <dt className="text-[13px] font-semibold text-[var(--mt-muted)]">{w("Score sheet", "Lembar nilai")}</dt>
          <dd className="m-0 flex flex-wrap gap-2">
            {SCORE_ROWS.map(([k, label]) => {
              const row = r.score_sheet?.rows[k];
              return row ? <Chip key={k}>{lang === "id" ? label[1] : label[0]}: {lang === "id" ? LEVELS[row.level][1] : LEVELS[row.level][0]}</Chip> : null;
            })}
          </dd>
        </div>
      )}
    </dl>
  );
}
