"use client";

/* Live hour: the weekly group class the team asks a mentor to host. Who signed up (first names) and their
 * questions, the room, and after it: how many came and a note to the team. */
import { useState } from "react";

import { Loading, PageHead, useLoad, useMentor } from "../mentor-app";
import { api, both, clock, day, type LiveHour } from "../lib";
import { Area, BackLink, Btn, btnClass, Card, Chip, Empty, Field, H2, Icon, Input, Muted, Notice, Row } from "../ui";

export function LiveHours() {
  const { w, lang, mentor, go } = useMentor();
  const { data, error, again } = useLoad<{ live_hours: LiveHour[] }>("mentor/live-hours");
  const mine = mentor.availability.time_zone;
  return (
    <>
      <PageHead title={w("Live hour", "Live hour")} sub={w("A free weekly group class for every child. The team picks the topic and asks a mentor to host.", "Kelas kelompok mingguan gratis untuk semua anak. Tim memilih topik dan meminta seorang mentor menjadi pembawa acara.")} />
      {!data ? <Loading error={error} again={again} /> : data.live_hours.length === 0 ? (
        <Empty title={w("No live hours for you yet", "Belum ada live hour untuk Anda")}>{w("When the team asks you to host one, it shows here.", "Saat tim meminta Anda menjadi pembawa acara, live hour muncul di sini.")}</Empty>
      ) : (
        <div className="flex flex-col gap-2">
          {data.live_hours.map((h) => (
            <Row key={h.live_hour_id} onClick={() => go("live-hour", h.live_hour_id)} label={lang === "id" ? h.topic[1] : h.topic[0]}>
              <span className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-[var(--mt-sea)] text-[var(--mt-teal)]"><Icon name="live" /></span>
              <span className="flex min-w-0 flex-1 flex-col">
                <b className="truncate text-[16px] font-semibold">{lang === "id" ? h.topic[1] : h.topic[0]}</b>
                <span className="mt-num truncate text-[14px] text-[var(--mt-muted)]">{day(h.starts_at, mine, lang)}, {both(h.starts_at, mine, mentor.family_time_zone, lang)}</span>
              </span>
              <span className="hidden flex-none sm:inline-flex">
                {h.status === "held" ? <Chip>{w(`${h.came ?? 0} came`, `${h.came ?? 0} hadir`)}</Chip>
                  : h.status === "cancelled" ? <Chip>{w("Cancelled", "Dibatalkan")}</Chip>
                    : <Chip tone="teal">{w(`${h.signed_up ?? 0} signed up`, `${h.signed_up ?? 0} mendaftar`)}</Chip>}
              </span>
            </Row>
          ))}
        </div>
      )}
    </>
  );
}

export function LiveHourPage({ id }: { id: string }) {
  const { w, lang, mentor, go, toast } = useMentor();
  const { data, setData, error, again } = useLoad<LiveHour>(`mentor/live-hours/${id}`);
  const [came, setCame] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [openedAt] = useState(() => Date.now());
  if (!data) return <><BackLink onClick={() => go("live")}>{w("Live hour", "Live hour")}</BackLink><Loading error={error} again={again} /></>;
  const h = data;
  const mine = mentor.availability.time_zone;
  const started = Date.parse(h.starts_at) <= openedAt;
  async function after() {
    setBusy(true); setProblem("");
    try {
      setData(await api<LiveHour>(`mentor/live-hours/${id}/after`, { method: "POST", body: { came: Number(came), note: note.trim() || null } }));
      toast(w("Thanks. The team can see it.", "Terima kasih. Tim bisa melihatnya."));
    } catch (e) { setProblem(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  }
  const opens = new Date(Date.parse(h.starts_at) - 10 * 60_000).toISOString();
  return (
    <>
      <BackLink onClick={() => go("live")}>{w("Live hour", "Live hour")}</BackLink>
      <PageHead over={`${day(h.starts_at, mine, lang)} · ${both(h.starts_at, mine, mentor.family_time_zone, lang)} · ${h.minutes} ${w("min", "menit")}`}
        title={lang === "id" ? h.topic[1] : h.topic[0]} />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          {h.status === "scheduled" && (
            h.room_open && h.room_link
              ? <a href={h.room_link} target="_blank" rel="noreferrer" className={`${btnClass("gold")} min-h-12 w-full`}><Icon name="live" />{w("Open the live hour", "Buka live hour")}</a>
              : <div className="flex min-h-12 items-center justify-center gap-2 rounded-full border border-dashed border-[var(--mt-line-strong)] px-4 text-center text-[15px] font-semibold text-[var(--mt-muted)]"><Icon name="link" size={18} />{w(`The button appears at ${clock(opens, mine, lang)}`, `Tombol muncul pukul ${clock(opens, mine, lang)}`)}</div>
          )}
          {h.plan.length > 0 && (
            <Card label={w("The plan", "Rencana")}>
              <H2>{w("The plan", "Rencana")}</H2>
              <ol className="m-0 flex flex-col gap-2 pl-6 text-[15px] leading-[1.5]">{h.plan.map((x) => <li key={x}>{x}</li>)}</ol>
            </Card>
          )}
          <Card label={w("Questions sent in", "Pertanyaan yang dikirim")}>
            <div className="flex items-center justify-between gap-2">
              <H2>{w("Questions sent in", "Pertanyaan yang dikirim")}</H2>
              <span className="mt-num text-[14px] text-[var(--mt-muted)]">{w(`${h.signed_up ?? 0} of ${h.max_children} places`, `${h.signed_up ?? 0} dari ${h.max_children} tempat`)}</span>
            </div>
            {!h.signups?.length ? <Muted>{w("No one has signed up yet.", "Belum ada yang mendaftar.")}</Muted> : (
              <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {h.signups.map((s, i) => (
                  <li key={i} className="flex flex-col gap-1 rounded-xl border border-[var(--mt-line)] px-3 py-2">
                    <b className="text-[15px]">{s.first_name}</b>
                    {s.questions.length ? s.questions.map((q) => <span key={q} className="text-[15px] leading-[1.5]">{q}</span>)
                      : <span className="text-[14px] text-[var(--mt-muted)]">{w("No question", "Tanpa pertanyaan")}</span>}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <Card tone="sea" label={w("Hosting rules", "Aturan pembawa acara")}>
            <b className="text-[16px]">{w("Hosting rules", "Aturan pembawa acara")}</b>
            <ul className="m-0 flex flex-col gap-1 pl-5 text-[15px] leading-[1.5]">
              <li>{w("Children's cameras can stay off. Call on them by first name only.", "Kamera anak boleh mati. Panggil mereka dengan nama depan saja.")}</li>
              <li>{w("Answer questions for the whole group, not one child alone.", "Jawab pertanyaan untuk seluruh kelompok, bukan satu anak saja.")}</li>
              <li>{w("Keep chat on the meeting's group chat. No private messages.", "Obrolan hanya di chat grup meeting. Tidak ada pesan pribadi.")}</li>
            </ul>
          </Card>
          {h.status === "held" ? (
            <Card label={w("After the live hour", "Setelah live hour")}>
              <H2>{w("After the live hour", "Setelah live hour")}</H2>
              <span className="text-[15px]">{w(`${h.came ?? 0} children came.`, `${h.came ?? 0} anak hadir.`)}</span>
              {h.host_note && <Muted>{h.host_note}</Muted>}
            </Card>
          ) : h.status === "scheduled" && started && (
            <Card label={w("After the live hour", "Setelah live hour")}>
              <H2>{w("After the live hour", "Setelah live hour")}</H2>
              <Field label={w("How many children came?", "Berapa anak yang hadir?")}>
                <Input type="number" inputMode="numeric" min={0} max={100} value={came} onChange={(e) => setCame(e.target.value)} className="max-w-[140px]" />
              </Field>
              <Field label={w("A note to the team (optional)", "Catatan untuk tim (opsional)")} count={`${note.length}/600`}>
                <Area maxLength={600} value={note} onChange={(e) => setNote(e.target.value)} placeholder={w("Most questions were about the Sec 1 interview.", "Sebagian besar pertanyaan tentang wawancara Sec 1.")} />
              </Field>
              {problem && <Notice tone="error">{problem}</Notice>}
              <Btn kind="gold" className="self-start" disabled={busy || came === ""} onClick={after}>{w("Save", "Simpan")}</Btn>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
