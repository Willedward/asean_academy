"use client";

/* Students: children the mentor may see now (a session booked, or one in the last 30 days), and one child's page. */
import { Loading, PageHead, useLoad, useMentor } from "../mentor-app";
import { day, type StudentDetail, type StudentRow } from "../lib";
import { Avatar, BackLink, Chip, Empty, H2, Muted, Row } from "../ui";
import { ChildSnapshot, HomeworkBox, PastReports } from "./child";
import { SessionRow } from "./sessions";

export function StudentsList() {
  const { w, lang, mentor, go } = useMentor();
  const { data, error, again } = useLoad<{ students: StudentRow[] }>("mentor/students");
  const zone = mentor.availability.time_zone;
  return (
    <>
      <PageHead title={w("Students", "Siswa")} sub={w("You see a child while a session is booked and for 30 days after your last one. Every view is logged for the team.", "Anda bisa melihat anak selama ada sesi yang dipesan dan 30 hari setelah sesi terakhir. Setiap kali Anda membuka, tim mencatatnya.")} />
      {!data ? <Loading error={error} again={again} /> : data.students.length === 0 ? (
        <Empty title={w("No students yet", "Belum ada siswa")}>{w("Children show here once a family books you.", "Anak muncul di sini setelah keluarga memesan Anda.")}</Empty>
      ) : (
        <div className="flex flex-col gap-2">
          {data.students.map((s) => (
            <Row key={s.student_id} onClick={() => go("student", s.student_id)} label={s.first_name}>
              <Avatar name={s.first_name} />
              <span className="flex min-w-0 flex-1 flex-col gap-[2px]">
                <b className="truncate text-[16px] font-semibold">{s.first_name}{s.track ? <span className="font-medium text-[var(--mt-muted)]"> · {s.track}</span> : null}</b>
                <span className="truncate text-[14px] text-[var(--mt-muted)]">
                  {s.next_at ? w(`Next: ${day(s.next_at, zone, lang)}`, `Berikutnya: ${day(s.next_at, zone, lang)}`) : s.last_at ? w(`Last: ${day(s.last_at, zone, lang)}`, `Terakhir: ${day(s.last_at, zone, lang)}`) : ""}
                  {s.weakest[0] ? ` · ${w("Weakest", "Terlemah")}: ${s.weakest[0].title}` : ""}
                </span>
              </span>
              <span className="hidden flex-none gap-2 sm:flex">
                {s.open_homework > 0 && <Chip tone="gold">{w(`${s.open_homework} homework open`, `${s.open_homework} PR belum selesai`)}</Chip>}
                {!s.next_at && s.visible_until && <Chip>{w(`Visible until ${day(s.visible_until, zone, lang)}`, `Terlihat sampai ${day(s.visible_until, zone, lang)}`)}</Chip>}
              </span>
            </Row>
          ))}
        </div>
      )}
    </>
  );
}

export function StudentPage({ id }: { id: string }) {
  const { w, go } = useMentor();
  const { data, setData, error, again } = useLoad<StudentDetail>(`mentor/students/${id}`);
  if (!data) {
    return (
      <>
        <BackLink onClick={() => go("students")}>{w("Students", "Siswa")}</BackLink>
        <Loading error={error} again={again} />
      </>
    );
  }
  const s = data.snapshot;
  return (
    <>
      <BackLink onClick={() => go("students")}>{w("Students", "Siswa")}</BackLink>
      <PageHead title={s.first_name} sub={s.parent_first_name ? w(`Parent: ${s.parent_first_name}. Talk to the family only in their NextScholar WhatsApp group.`, `Orang tua: ${s.parent_first_name}. Hubungi keluarga hanya di grup WhatsApp NextScholar mereka.`) : undefined} />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          <ChildSnapshot s={s} />
          <section aria-labelledby="st-sessions" className="flex flex-col gap-2">
            <H2 id="st-sessions">{w("Your sessions together", "Sesi Anda bersama")}</H2>
            {data.sessions.length === 0 ? <Muted>{w("None yet.", "Belum ada.")}</Muted>
              : data.sessions.map((x) => <SessionRow key={x.session_id} s={{ ...x, student_name: s.first_name }} />)}
          </section>
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <HomeworkBox studentId={id} homework={data.homework} choices={data.homework_choices}
            weak={s.weakest.map((x) => x.lesson_key)} onSaved={setData} />
          <section aria-labelledby="st-reports" className="flex flex-col gap-2">
            <H2 id="st-reports">{w("Reports", "Laporan")}</H2>
            <PastReports reports={data.reports} />
          </section>
        </div>
      </div>
    </>
  );
}
