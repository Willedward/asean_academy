"use client";

/* The child's "My mentor" page (25 Dec 2026): the next session and its join button, homework the mentor set, and
 * the weekly live hour with up to three questions. Child-friendly words, the Focus look, light only for now. */
import { useEffect, useState } from "react";

import "../mentor.css";
import { api, day, type Homework, type Lang, type LiveHour, type Session, t, clock } from "../lib";
import { Area, Avatar, Btn, btnClass, Card, Chip, Empty, H2, Icon, Muted, Notice } from "../ui";

type View = {
  mentor: { mentor_id: string; name: string; ask_me: string | null; photo_url: string | null; school: string | null } | null;
  next_session: Session | null;
  homework: Homework[];
  live_hours: (LiveHour & { signed_up_me: boolean; my_questions: string[] })[];
};
const ZONE = "Asia/Jakarta";

export function StudentMentoring({ startLang }: { startLang: Lang }) {
  const [lang, setLang] = useState<Lang>(startLang);
  const w = t(lang);
  const [data, setData] = useState<View | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let gone = false;
    api<View>("me/mentoring").then((d) => { if (!gone) setData(d); }, (e: unknown) => { if (!gone) setError(e instanceof Error ? e.message : String(e)); });
    return () => { gone = true; };
  }, []);
  const act = async (work: () => Promise<View>) => {
    setError("");
    try { setData(await work()); } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
  };

  return (
    <div className="mt min-h-dvh" data-theme="light" lang={lang}>
      <main className="mx-auto box-border flex w-full max-w-[720px] flex-col gap-4 px-4 py-6 sm:px-6">
        <div className="flex items-center justify-between gap-3">
          <a href="/home" className={btnClass("quiet")}><Icon name="back" size={18} />{w("Back to the map", "Kembali ke peta")}</a>
          <button type="button" className={btnClass("quiet")} onClick={() => setLang(lang === "en" ? "id" : "en")}>{lang === "en" ? "Bahasa Indonesia" : "English"}</button>
        </div>
        <h1 className="mt-title m-0 text-[30px] leading-[1.15] font-semibold">{w("My mentor", "Mentor saya")}</h1>
        {error && <Notice tone="error">{error}</Notice>}
        {!data ? !error && <p role="status" className="text-[var(--mt-muted)]">{w("Loading", "Memuat")}</p> : (
          <>
            {data.mentor ? (
              <Card label={data.mentor.name}>
                <div className="flex items-center gap-3">
                  <Avatar name={data.mentor.name} size={56} photo={data.mentor.photo_url} />
                  <div className="flex min-w-0 flex-col">
                    <b className="mt-title text-[22px] font-semibold">{data.mentor.name}</b>
                    {data.mentor.school && <span className="text-[14px] text-[var(--mt-muted)]">{w(`Studied at ${data.mentor.school}`, `Bersekolah di ${data.mentor.school}`)}</span>}
                  </div>
                </div>
                {data.mentor.ask_me && <Muted>{w("Ask me about", "Tanya saya tentang")}: {data.mentor.ask_me}</Muted>}
                {data.next_session ? (
                  <div className="flex flex-col gap-3 rounded-xl border border-[var(--mt-line)] bg-[var(--mt-sea)] p-3">
                    <span className="text-[14px] font-semibold text-[var(--mt-muted)]">{w("Next session", "Sesi berikutnya")}</span>
                    <b className="mt-num text-[18px]">{day(data.next_session.starts_at, ZONE, lang)}, {clock(data.next_session.starts_at, ZONE, lang)}</b>
                    {data.next_session.room_open && data.next_session.room_link
                      ? <a className={`${btnClass("gold")} min-h-12 w-full`} href={data.next_session.room_link} target="_blank" rel="noreferrer"><Icon name="live" />{w("Join with a grown-up nearby", "Masuk dengan orang dewasa di dekatmu")}</a>
                      : <Muted>{w("The join button shows here 10 minutes before. Ask a grown-up to sit nearby.", "Tombol masuk muncul di sini 10 menit sebelumnya. Minta orang dewasa duduk di dekatmu.")}</Muted>}
                  </div>
                ) : <Muted>{w("No session booked. Your parent books them.", "Belum ada sesi. Orang tuamu yang memesan.")}</Muted>}
              </Card>
            ) : (
              <Empty title={w("No mentor yet", "Belum ada mentor")}>{w("Mentors are older students who got the scholarship. Your parent can book one.", "Mentor adalah kakak kelas yang mendapat beasiswa. Orang tuamu bisa memesannya.")}</Empty>
            )}

            <section aria-labelledby="hw" className="flex flex-col gap-2">
              <H2 id="hw">{w("Homework from my mentor", "PR dari mentor")}</H2>
              {data.homework.length === 0 ? <Muted>{w("Nothing set right now.", "Belum ada PR.")}</Muted> : data.homework.slice(0, 8).map((h) => (
                <div key={h.homework_id} className="flex flex-wrap items-center gap-3 rounded-xl border border-[var(--mt-line)] bg-[var(--mt-card)] px-3 py-3">
                  <span className="flex min-w-0 flex-1 flex-col">
                    <b className="text-[16px] font-semibold">{h.title}</b>
                    {h.note && <span className="text-[14px] text-[var(--mt-muted)]">{h.mentor_name}: {h.note}</span>}
                  </span>
                  {h.done ? <Chip tone="teal"><Icon name="check" size={14} />{w("Done", "Selesai")}</Chip> : (
                    <span className="flex w-full gap-2 sm:w-auto">
                      {h.lesson_key && <a className={btnClass("outline")} href={`/home/lessons/${encodeURIComponent(h.lesson_key)}`}>{w("Start", "Mulai")}</a>}
                      {!h.lesson_key && <Btn kind="quiet" onClick={() => void act(() => api<View>(`me/mentoring/homework/${h.homework_id}/done`, { method: "POST" }))}>{w("I did it", "Aku sudah")}</Btn>}
                    </span>
                  )}
                </div>
              ))}
            </section>

            <section aria-labelledby="live" className="flex flex-col gap-2">
              <H2 id="live">{w("Live hour", "Live hour")}</H2>
              <Muted>{w("A free group class each week with a mentor. Your camera can stay off.", "Kelas kelompok gratis setiap minggu bersama mentor. Kameramu boleh mati.")}</Muted>
              {data.live_hours.length === 0 ? <Muted>{w("No live hour this week.", "Tidak ada live hour minggu ini.")}</Muted>
                : data.live_hours.map((h) => <LiveHourCard key={h.live_hour_id} h={h} lang={lang} act={act} />)}
            </section>
          </>
        )}
      </main>
    </div>
  );
}

function LiveHourCard({ h, lang, act }: { h: View["live_hours"][number]; lang: Lang; act: (work: () => Promise<View>) => Promise<void> }) {
  const w = t(lang);
  const [qs, setQs] = useState<string[]>(h.my_questions.length ? h.my_questions : [""]);
  const [editing, setEditing] = useState(false);
  const save = () => act(() => api<View>(`me/live-hours/${h.live_hour_id}/signup`, { method: "PUT", body: { questions: qs.map((q) => q.trim()).filter((q) => q.length >= 3) } })).then(() => setEditing(false));
  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <b className="text-[17px]">{lang === "id" ? h.topic[1] : h.topic[0]}</b>
        {h.signed_up_me && <Chip tone="teal">{w("You're going", "Kamu ikut")}</Chip>}
      </div>
      <span className="mt-num text-[15px]">{day(h.starts_at, ZONE, lang)}, {clock(h.starts_at, ZONE, lang)}</span>
      {h.signed_up_me && h.room_open && h.room_link && <a className={`${btnClass("gold")} min-h-12 w-full`} href={h.room_link} target="_blank" rel="noreferrer"><Icon name="live" />{w("Join the live hour", "Masuk ke live hour")}</a>}
      {(!h.signed_up_me || editing) ? (
        <div className="flex flex-col gap-2">
          <span className="text-[15px] font-semibold">{w("A question for the mentor (optional, up to 3)", "Pertanyaan untuk mentor (opsional, sampai 3)")}</span>
          {qs.map((q, i) => (
            <Area key={i} rows={1} maxLength={240} className="min-h-[48px]" aria-label={w(`Question ${i + 1}`, `Pertanyaan ${i + 1}`)} value={q}
              placeholder={w("How do I stay calm in the interview?", "Bagaimana supaya tenang saat wawancara?")}
              onChange={(e) => setQs(qs.map((x, j) => (j === i ? e.target.value : x)))} />
          ))}
          {qs.length < 3 && <Btn kind="quiet" className="self-start" onClick={() => setQs([...qs, ""])}>{w("Add another", "Tambah lagi")}</Btn>}
          <Btn kind={h.signed_up_me ? "outline" : "gold"} className="self-start" onClick={() => void save()}>{h.signed_up_me ? w("Save questions", "Simpan pertanyaan") : w("I'm going", "Aku ikut")}</Btn>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Btn onClick={() => setEditing(true)}>{w("Change my questions", "Ubah pertanyaanku")}</Btn>
          <Btn kind="quiet" onClick={() => void act(() => api<View>(`me/live-hours/${h.live_hour_id}/signup`, { method: "DELETE" }))}>{w("I can't go", "Aku tidak bisa ikut")}</Btn>
        </div>
      )}
    </Card>
  );
}
