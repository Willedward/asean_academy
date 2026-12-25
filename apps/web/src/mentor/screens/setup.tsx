"use client";

/* Getting ready: five steps the mentor does, two checks only the team does, then the team makes them active. */
import { useState } from "react";

import { PageHead, useMentor, type View } from "../mentor-app";
import { api, type Mentor, type Pair, type StepKey, type TrainingKey } from "../lib";
import { BackLink, Btn, Card, Check, cx, Field, H2, Icon, Input, Muted, Notice } from "../ui";

const STEPS: [StepKey, View, Pair, Pair][] = [
  ["details", "setup", ["Your details", "Data Anda"], ["Your full name, for the team.", "Nama lengkap Anda, untuk tim."]],
  ["profile", "profile", ["Your profile", "Profil Anda"], ["What families read about you. The team checks it first.", "Yang dibaca keluarga tentang Anda. Tim memeriksanya dulu."]],
  ["training", "training", ["Training", "Pelatihan"], ["Four short cards, about 10 minutes.", "Empat kartu singkat, sekitar 10 menit."]],
  ["agreement", "agreement", ["The mentor agreement", "Perjanjian mentor"], ["Seven lines to read and sign.", "Tujuh poin untuk dibaca dan ditandatangani."]],
  ["times", "times", ["Your free times", "Waktu luang Anda"], ["When families can book you each week.", "Kapan keluarga bisa memesan Anda setiap minggu."]],
];

export function Setup() {
  const { mentor, w, lang, go } = useMentor();
  const done = STEPS.filter(([k]) => mentor.steps[k]).length;
  const next = STEPS.find(([k]) => !mentor.steps[k]);
  return (
    <>
      <PageHead over={w("Getting ready", "Persiapan")} title={w(`Hello, ${firstWord(mentor.full_name)}`, `Halo, ${firstWord(mentor.full_name)}`)}
        sub={w(`${done} of 5 steps done. When they are all ticked, the team makes you active and families can book you.`, `${done} dari 5 langkah selesai. Setelah semuanya tercentang, tim mengaktifkan akun Anda dan keluarga bisa memesan Anda.`)} />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Card label={w("Your steps", "Langkah Anda")}>
          <H2>{w("Your steps", "Langkah Anda")}</H2>
          <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-[var(--mt-sea)]">
            <div className="h-full rounded-full bg-[var(--mt-teal)]" style={{ width: `${(done / 5) * 100}%` }} />
          </div>
          <ol className="m-0 flex list-none flex-col gap-2 p-0">
            {STEPS.map(([k, view, title, sub], i) => {
              const ok = mentor.steps[k];
              const isNext = next?.[0] === k;
              return (
                <li key={k}>
                  <button type="button" disabled={k === "details"} onClick={() => go(view)}
                    className={cx("mt-press flex w-full items-center gap-3 rounded-xl border px-3 py-3 text-left text-[var(--mt-ink)] disabled:cursor-default",
                      isNext ? "cursor-pointer border-[var(--mt-gold-edge)] bg-[var(--mt-gold-soft)]" : "cursor-pointer border-[var(--mt-line)] bg-[var(--mt-card)] hover:border-[var(--mt-teal)]")}>
                    <span className={cx("mt-num flex h-8 w-8 flex-none items-center justify-center rounded-full text-[14px] font-bold",
                      ok ? "bg-[var(--mt-teal)] text-[var(--mt-card)]" : "border border-[var(--mt-line-strong)] text-[var(--mt-muted)]")}>
                      {ok ? <Icon name="check" size={18} /> : i + 1}
                    </span>
                    <span className="flex min-w-0 flex-col">
                      <b className="text-[16px] font-semibold">{lang === "id" ? title[1] : title[0]}</b>
                      <span className="text-[14px] text-[var(--mt-muted)]">{ok ? w("Done", "Selesai") : lang === "id" ? sub[1] : sub[0]}</span>
                    </span>
                    {k !== "details" && <Icon name="chevron" className="ml-auto flex-none text-[var(--mt-muted)]" />}
                  </button>
                </li>
              );
            })}
          </ol>
          {next && next[0] !== "details" && <Btn kind="gold" className="self-start" onClick={() => go(next[1])}>{w("Next step", "Langkah berikutnya")}: {lang === "id" ? next[2][1] : next[2][0]}</Btn>}
        </Card>
        <div className="flex flex-col gap-4">
          <Card tone="sea" label={w("The team's checks", "Pemeriksaan tim")}>
            <H2>{w("The team's checks", "Pemeriksaan tim")}</H2>
            <Muted>{w("Only the NextScholar team can tick these. They will message you to set up a short video call.", "Hanya tim NextScholar yang bisa mencentang ini. Mereka akan menghubungi Anda untuk video call singkat.")}</Muted>
            <TeamCheck ok={mentor.team_checks.scholarship} text={w("Scholarship confirmed", "Beasiswa dikonfirmasi")} />
            <TeamCheck ok={mentor.team_checks.call} text={w("Video call done", "Video call selesai")} />
            <TeamCheck ok={!!mentor.room.link} text={w("Your meeting room made", "Ruang meeting Anda dibuat")} />
          </Card>
          {mentor.ready_for_team && (
            <Notice tone="good">{w("All your steps are done. The team will make you active after their checks.", "Semua langkah Anda selesai. Tim akan mengaktifkan akun Anda setelah pemeriksaan mereka.")}</Notice>
          )}
        </div>
      </div>
    </>
  );
}

function TeamCheck({ ok, text }: { ok: boolean; text: string }) {
  const { w } = useMentor();
  return (
    <div className="flex items-center gap-3 text-[15px]">
      <span className={cx("flex h-6 w-6 flex-none items-center justify-center rounded-full", ok ? "bg-[var(--mt-teal)] text-[var(--mt-card)]" : "border border-dashed border-[var(--mt-line-strong)]")}>
        {ok && <Icon name="check" size={14} />}
      </span>
      <span className="font-semibold">{text}</span>
      <span className="ml-auto text-[13px] text-[var(--mt-muted)]">{ok ? w("Done", "Selesai") : w("Waiting", "Menunggu")}</span>
    </div>
  );
}

const firstWord = (s: string | null) => (s ?? "").split(/\s+/)[0] || "mentor";

/* ---------------- training ---------------- */

const CARDS: [TrainingKey, Pair, [string, string][]][] = [
  ["sessions", ["How a session runs", "Cara sesi berjalan"], [
    ["Before: open the session in the app. Read the child's weak topics and what the last report said to do next.", "Sebelum: buka sesi di aplikasi. Baca topik lemah anak dan saran dari laporan terakhir."],
    ["Join from the app's Open the meeting button. It opens 10 minutes before. It is your own room, made by the team.", "Masuk lewat tombol Buka meeting di aplikasi. Tombol muncul 10 menit sebelum mulai. Ini ruang Anda sendiri, dibuat oleh tim."],
    ["Sessions are 60 minutes. Start on time and end on time.", "Sesi berlangsung 60 menit. Mulai dan selesai tepat waktu."],
    ["If the child hasn't come after 10 minutes, tap \"[name] didn't come\" on the session page. If you can't make it, tap \"I couldn't make it\" and tell your team lead as early as you can.", "Jika anak belum datang setelah 10 menit, ketuk \"[nama] tidak datang\" di halaman sesi. Jika Anda berhalangan, ketuk \"Saya berhalangan\" dan beri tahu ketua tim secepatnya."],
  ]],
  ["safety", ["Keeping children safe online", "Menjaga anak tetap aman online"], [
    ["Teach only on the link in the app. Never send another link.", "Mengajar hanya lewat tautan di aplikasi. Jangan pernah mengirim tautan lain."],
    ["Message families only in their NextScholar WhatsApp group. Never chat with a child on your own, on any app.", "Kirim pesan ke keluarga hanya di grup WhatsApp NextScholar mereka. Jangan pernah mengobrol sendiri dengan anak, di aplikasi apa pun."],
    ["Don't share your phone number, social media or email. Don't ask for theirs.", "Jangan bagikan nomor telepon, media sosial, atau email Anda. Jangan minta milik mereka."],
    ["If something worries you about a child, tell the team the same day under Help and safety.", "Jika ada yang membuat Anda khawatir tentang seorang anak, beri tahu tim di hari yang sama lewat Bantuan dan keamanan."],
  ]],
  ["reports", ["Writing a good parent report", "Menulis laporan orang tua yang baik"], [
    ["Four short boxes: what we did, what went well, what to practise, and the next session.", "Empat kotak singkat: apa yang kami kerjakan, apa yang berjalan baik, apa yang perlu dilatih, dan sesi berikutnya."],
    ["Write it within 24 hours. Plain words, one or two sentences each. English or Bahasa is fine.", "Tulis dalam 24 jam. Kata-kata sederhana, satu atau dua kalimat per kotak. Bahasa Inggris atau Indonesia boleh."],
    ["Be specific: \"He drew the bar model on his own\" beats \"He did well\".", "Tulis dengan spesifik: \"Dia menggambar model batang sendiri\" lebih baik daripada \"Dia bagus\"."],
    ["Don't copy the child's answers word for word, and never add contact details.", "Jangan menyalin jawaban anak kata per kata, dan jangan pernah menulis kontak."],
  ]],
  ["homework", ["Setting homework", "Memberi PR"], [
    ["Set a lesson, a lesson's practice, or a Try again set. It shows in the child's app straight away.", "Beri satu pelajaran, latihan pelajaran, atau set Coba lagi. PR langsung muncul di aplikasi anak."],
    ["One or two things a week is plenty. Pick from the weak topics first.", "Satu atau dua hal per minggu sudah cukup. Pilih dari topik yang lemah dulu."],
    ["Add a short note if it helps: \"Take your time on question 4.\"", "Tambahkan catatan singkat jika membantu: \"Pelan-pelan di soal nomor 4.\""],
    ["Mentors don't mark essays. The app gives essay feedback.", "Mentor tidak menilai esai. Aplikasi yang memberi umpan balik esai."],
  ]],
];

export function Training() {
  const { mentor, setMentor, w, lang, go } = useMentor();
  const [busy, setBusy] = useState<TrainingKey | null>(null);
  async function tick(key: TrainingKey) {
    setBusy(key);
    try { setMentor(await api<Mentor>(`mentor/me/training/${key}`, { method: "PUT" })); } finally { setBusy(null); }
  }
  const all = CARDS.every(([k]) => mentor.training[k]);
  return (
    <>
      <BackLink onClick={() => go("setup")}>{w("Getting ready", "Persiapan")}</BackLink>
      <PageHead title={w("Training", "Pelatihan")} sub={w("Read each card and tick it. You can come back to them any time under Help and safety.", "Baca setiap kartu lalu centang. Anda bisa membukanya lagi kapan saja di Bantuan dan keamanan.")} />
      <div className="grid gap-4 md:grid-cols-2">
        {CARDS.map(([key, title, lines], i) => (
          <Card key={key} label={lang === "id" ? title[1] : title[0]}>
            <div className="flex items-start justify-between gap-2">
              <H2>{i + 1}. {lang === "id" ? title[1] : title[0]}</H2>
              {key === "safety" && <Icon name="shield" className="flex-none text-[var(--mt-teal)]" />}
            </div>
            <ul className="m-0 flex flex-col gap-2 pl-5 text-[15px] leading-[1.5]">
              {lines.map(([en, id]) => <li key={en}>{lang === "id" ? id : en}</li>)}
            </ul>
            {mentor.training[key]
              ? <span className="inline-flex items-center gap-2 text-[15px] font-semibold text-[var(--mt-teal)]"><Icon name="check" size={18} />{w("Read", "Sudah dibaca")}</span>
              : <Btn className="self-start" disabled={busy === key} onClick={() => tick(key)}>{w("Mark as read", "Tandai sudah dibaca")}</Btn>}
          </Card>
        ))}
      </div>
      {all && <Btn kind="gold" className="self-start" onClick={() => go("setup")}>{w("Back to my steps", "Kembali ke langkah saya")}</Btn>}
    </>
  );
}

/* ---------------- the agreement ---------------- */

export function AgreementPage() {
  const { mentor, setMentor, w, lang, go } = useMentor();
  const a = mentor.agreement;
  const signed = a.signed_version === a.version;
  const [name, setName] = useState("");
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState("");
  async function sign() {
    setError("");
    try {
      setMentor(await api<Mentor>("mentor/me/agreement", { method: "POST", body: { name, version: a.version } }));
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
  }
  return (
    <>
      <BackLink onClick={() => go(mentor.status === "getting_ready" ? "setup" : "help")}>{mentor.status === "getting_ready" ? w("Getting ready", "Persiapan") : w("Help and safety", "Bantuan dan keamanan")}</BackLink>
      <PageHead title={w("The mentor agreement", "Perjanjian mentor")} sub={signed && a.signed_at ? w(`Signed by ${a.signed_name} on ${new Date(a.signed_at).toLocaleDateString("en-GB", { dateStyle: "long" })}.`, `Ditandatangani oleh ${a.signed_name} pada ${new Date(a.signed_at).toLocaleDateString("id-ID", { dateStyle: "long" })}.`) : w("Please read every line. These keep children, families and you safe.", "Mohon baca setiap poin. Ini menjaga anak, keluarga, dan Anda tetap aman.")} />
      <Card>
        <ol className="m-0 flex flex-col gap-3 pl-6 text-[16px] leading-[1.55]">
          {a.lines.map((x) => <li key={x.en}>{lang === "id" ? x.id : x.en}</li>)}
        </ol>
      </Card>
      {!signed && (
        <Card label={w("Sign", "Tanda tangan")}>
          <Check checked={agree} onChange={setAgree}>{w("I have read the agreement and I will follow it.", "Saya sudah membaca perjanjian ini dan akan mematuhinya.")}</Check>
          <Field label={w("Type your full name to sign", "Ketik nama lengkap Anda untuk tanda tangan")}>
            <Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
          </Field>
          {error && <Notice tone="error">{error}</Notice>}
          <Btn kind="gold" className="self-start" disabled={!agree || name.trim().length < 2} onClick={sign}>{w("Sign the agreement", "Tandatangani perjanjian")}</Btn>
        </Card>
      )}
      <Muted>{w(`Version ${a.version}. If it changes, we ask you to sign again.`, `Versi ${a.version}. Jika berubah, kami akan meminta Anda menandatangani lagi.`)}</Muted>
    </>
  );
}
