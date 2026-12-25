"use client";

/* Sessions and pay: what the team counts each month. The amount per session is in the mentor's agreement
 * (default M2 in the plan), so the app shows counts and status, not money. */
import { Loading, PageHead, useLoad, useMentor } from "../mentor-app";
import { day, monthLabel, type PayMonth } from "../lib";
import { Card, Chip, Empty, Fact, H2, Muted } from "../ui";

export function Pay() {
  const { w, lang, mentor } = useMentor();
  const { data, error, again } = useLoad<{ months: PayMonth[] }>("mentor/pay");
  const now = data?.months[0];
  const onTime = now ? now.reports_on_time + now.reports_late + now.reports_missing : 0;
  return (
    <>
      <PageHead title={w("Sessions and pay", "Sesi dan honor")}
        sub={w("The team counts sessions you taught, sessions where the child didn't come, and live hours you hosted. The amount for each is in your agreement. Each month goes Counting, then Checked, then Paid.", "Tim menghitung sesi yang Anda ajar, sesi saat anak tidak datang, dan live hour yang Anda bawakan. Jumlah honor untuk masing-masing ada di perjanjian Anda. Setiap bulan berstatus Sedang dihitung, lalu Diperiksa, lalu Dibayar.")} />
      {!data ? <Loading error={error} again={again} /> : !now ? <Empty title={w("Nothing counted yet", "Belum ada yang dihitung")} /> : (
        <>
          <section aria-labelledby="this-month" className="flex flex-col gap-3">
            <H2 id="this-month">{monthLabel(now.month, lang)}</H2>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Fact label={w("Sessions taught", "Sesi diajar")} value={now.sessions} />
              <Fact label={w("Child didn't come", "Anak tidak datang")} value={now.child_absent} sub={w("Still counted", "Tetap dihitung")} />
              <Fact label={w("Live hours", "Live hour")} value={now.live_hours} />
              <Fact label={w("Reports on time", "Laporan tepat waktu")} value={onTime ? `${now.reports_on_time} / ${onTime}` : "–"} sub={w("Target: all within 24 h", "Target: semua dalam 24 jam")} />
            </div>
          </section>
          <Card label={w("Each month", "Setiap bulan")}>
            <H2>{w("Each month", "Setiap bulan")}</H2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] border-collapse text-left text-[15px]">
                <caption className="sr-only">{w("Sessions counted each month", "Sesi yang dihitung setiap bulan")}</caption>
                <thead>
                  <tr className="border-b border-[var(--mt-line)] text-[13px] text-[var(--mt-muted)]">
                    <th scope="col" className="py-2 pr-3 font-semibold">{w("Month", "Bulan")}</th>
                    <th scope="col" className="py-2 pr-3 text-right font-semibold">{w("Taught", "Diajar")}</th>
                    <th scope="col" className="py-2 pr-3 text-right font-semibold">{w("Child didn't come", "Anak tidak datang")}</th>
                    <th scope="col" className="py-2 pr-3 text-right font-semibold">{w("Live hours", "Live hour")}</th>
                    <th scope="col" className="py-2 pr-3 text-right font-semibold">{w("Reports late or missing", "Laporan terlambat atau tidak ada")}</th>
                    <th scope="col" className="py-2 font-semibold">{w("Status", "Status")}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.months.map((m) => (
                    <tr key={m.month} className="border-b border-[var(--mt-line)] last:border-0">
                      <th scope="row" className="py-3 pr-3 font-semibold">{monthLabel(m.month, lang)}</th>
                      <td className="mt-num py-3 pr-3 text-right">{m.sessions}</td>
                      <td className="mt-num py-3 pr-3 text-right">{m.child_absent}</td>
                      <td className="mt-num py-3 pr-3 text-right">{m.live_hours}</td>
                      <td className="mt-num py-3 pr-3 text-right">{m.reports_late + m.reports_missing}</td>
                      <td className="py-3">
                        {m.status === "paid" ? <Chip tone="teal">{w("Paid", "Dibayar")}{m.paid_at ? ` ${day(m.paid_at, mentor.availability.time_zone, lang)}` : ""}</Chip>
                          : m.status === "checked" ? <Chip tone="gold">{w("Checked", "Diperiksa")}</Chip>
                            : <Chip>{w("Counting", "Sedang dihitung")}</Chip>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          <Muted>{w("Something looks wrong? Tell the team under Help and safety, and say which month.", "Ada yang salah? Beri tahu tim di Bantuan dan keamanan, dan sebutkan bulannya.")}</Muted>
        </>
      )}
    </>
  );
}
