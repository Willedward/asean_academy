"use client";

/* Today: the next session with its join button, reports still to write, the week's count and the next live hour. */
import { Loading, PageHead, useLoad, useMentor } from "../mentor-app";
import { both, day, type Home, hoursLeft, longDay } from "../lib";
import { btnClass, Btn, Card, Chip, Empty, Fact, H2, Icon, Muted, Notice } from "../ui";
import { RoomButton, SessionRow } from "./sessions";

export function Today() {
  const { mentor, w, lang, go } = useMentor();
  const { data, error, again } = useLoad<Home>("mentor/home");
  const mine = mentor.availability.time_zone;
  const fam = mentor.family_time_zone;
  const first = (mentor.profile.approved?.name ?? mentor.full_name ?? "").split(/\s+/)[0];
  const now = new Date().toISOString();
  return (
    <>
      <PageHead over={longDay(now, mine, lang)} title={w(`Hello, ${first}`, `Halo, ${first}`)} />
      {!data ? <Loading error={error} again={again} /> : (
        <>
          {data.reports_to_write.length > 0 && (
            <Card className="border-l-4 border-l-[var(--mt-coral)]" label={w("Reports to write", "Laporan yang perlu ditulis")}>
              <H2>{w(`${data.reports_to_write.length} report${data.reports_to_write.length > 1 ? "s" : ""} to write`, `${data.reports_to_write.length} laporan perlu ditulis`)}</H2>
              <Muted>{w("Parents read these. Send each one within 24 hours of the session.", "Orang tua membaca laporan ini. Kirim masing-masing dalam 24 jam setelah sesi.")}</Muted>
              <div className="flex flex-col gap-2">
                {data.reports_to_write.map((s) => {
                  const left = s.report_due_at ? hoursLeft(s.report_due_at) : null;
                  return (
                    <SessionRow key={s.session_id} s={s} extra={
                      left === null ? null : left > 0
                        ? <Chip tone="coral">{w(`${left} h left`, `Sisa ${left} jam`)}</Chip>
                        : <Chip tone="coral">{w("Late", "Terlambat")}</Chip>} />
                  );
                })}
              </div>
            </Card>
          )}
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
            <Card label={w("Next session", "Sesi berikutnya")}>
              <H2>{w("Next session", "Sesi berikutnya")}</H2>
              {data.coming_up[0] ? (() => {
                const s = data.coming_up[0];
                return (
                  <div className="flex flex-col gap-3">
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <span className="mt-title text-[26px] font-semibold">{s.student_name}</span>
                      <Chip tone={s.kind === "interview" ? "plain" : "teal"}>{s.kind === "interview" ? w("Interview practice", "Latihan wawancara") : w("Lesson", "Pelajaran")}</Chip>
                    </div>
                    <span className="mt-num text-[16px] font-semibold">{day(s.starts_at, mine, lang)}, {both(s.starts_at, mine, fam, lang)}</span>
                    {s.family_note && <Notice>{w("From the family", "Dari keluarga")}: {s.family_note}</Notice>}
                    <RoomButton s={s} />
                    <Btn className="self-start" onClick={() => go("session", s.session_id)}>{w("See notes and homework", "Lihat catatan dan PR")}</Btn>
                  </div>
                );
              })() : (
                <Empty title={w("Nothing booked yet", "Belum ada yang memesan")}>
                  {mentor.availability.taking_bookings
                    ? w("Families can book your free times. New sessions show here.", "Keluarga bisa memesan waktu luang Anda. Sesi baru muncul di sini.")
                    : w("You're not taking bookings right now. Turn them on under Free times.", "Anda sedang tidak menerima pesanan. Nyalakan di Waktu luang.")}
                </Empty>
              )}
            </Card>
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-3">
                <Fact label={w("Booked this week", "Dipesan minggu ini")} value={`${data.this_week} / ${mentor.availability.max_per_week}`} />
                <Fact label={w("Sessions taught", "Sesi diajar")} value={mentor.sessions_taught} />
              </div>
              {data.live_hour && (
                <Card tone="sea" label={w("Your next live hour", "Live hour Anda berikutnya")}>
                  <span className="text-[13px] font-semibold text-[var(--mt-muted)]">{w("Your next live hour", "Live hour Anda berikutnya")}</span>
                  <b className="text-[17px]">{lang === "id" ? data.live_hour.topic[1] : data.live_hour.topic[0]}</b>
                  <span className="mt-num text-[15px]">{day(data.live_hour.starts_at, mine, lang)}, {both(data.live_hour.starts_at, mine, fam, lang)}</span>
                  <span className="text-[14px] text-[var(--mt-muted)]">{w(`${data.live_hour.signed_up ?? 0} children signed up`, `${data.live_hour.signed_up ?? 0} anak mendaftar`)}</span>
                  <Btn className="self-start" onClick={() => go("live-hour", data.live_hour!.live_hour_id)}>{w("See the plan", "Lihat rencananya")}</Btn>
                </Card>
              )}
            </div>
          </div>
          {data.coming_up.length > 1 && (
            <section aria-labelledby="later" className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <H2 id="later">{w("Coming up", "Akan datang")}</H2>
                <button type="button" onClick={() => go("sessions")} className={btnClass("quiet")}>{w("All sessions", "Semua sesi")}<Icon name="chevron" size={16} /></button>
              </div>
              {data.coming_up.slice(1).map((s) => <SessionRow key={s.session_id} s={s} />)}
            </section>
          )}
        </>
      )}
    </>
  );
}
