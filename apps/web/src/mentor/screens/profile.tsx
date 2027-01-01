"use client";

/* Profile: what families read on the Mentors page, written in English and Bahasa. Changes go to the team to check
 * before families see them. A photo needs the mentor's yes. Reviews families wrote (after the team approved them). */
import { useState } from "react";

import { PageHead, useMentor } from "../mentor-app";
import { api, type Mentor, type Pair, type ProfileFields, SUBJECTS } from "../lib";
import { Area, Avatar, Btn, Card, Check, Chip, cx, Field, H2, Input, Muted, Notice, Select } from "../ui";

const BLANK: ProfileFields = {
  name: "", from_city: "", school: "", year: new Date().getFullYear() - 3, now: ["", ""], subjects: ["maths"],
  entry: "Sec 1", hello: ["", ""], about: ["", ""], helps: [["", ""]], ask_me: "", photo_url: null,
};

function PairField({ label, hint, value, onChange, long, max }: {
  label: string; hint?: string; value: Pair; onChange: (v: Pair) => void; long?: boolean; max: number;
}) {
  const Tag = long ? Area : Input;
  return (
    <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
      <legend className="mb-1 text-[15px] font-semibold">{label}</legend>
      {hint && <span className="-mt-1 text-[13px] text-[var(--mt-muted)]">{hint}</span>}
      <div className="grid gap-2 md:grid-cols-2">
        {(["English", "Bahasa Indonesia"] as const).map((lang, i) => (
          <label key={lang} className="flex flex-col gap-1 text-[13px] font-semibold text-[var(--mt-muted)]">
            {lang}
            <Tag value={value[i]} maxLength={max} rows={long ? 4 : undefined}
              onChange={(e: { target: { value: string } }) => onChange(i === 0 ? [e.target.value, value[1]] : [value[0], e.target.value])} />
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function ProfilePage() {
  const { mentor, setMentor, w, lang, toast } = useMentor();
  const p = mentor.profile;
  const start = p.draft ?? p.approved ?? { ...BLANK, name: (mentor.full_name ?? "").split(/\s+/)[0] ?? "" };
  const [f, setF] = useState<ProfileFields>({ ...BLANK, ...start, about: [start.about[0] ?? "", start.about[1] ?? ""] });
  const [consent, setConsent] = useState(p.photo_consent);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = <K extends keyof ProfileFields>(k: K, v: ProfileFields[K]) => setF((x) => ({ ...x, [k]: v }));

  async function save(submit: boolean) {
    setBusy(true); setError("");
    try {
      const fields = { ...f, helps: f.helps.filter(([a, b]) => a.trim() || b.trim()), photo_url: f.photo_url?.trim() || null };
      setMentor(await api<Mentor>("mentor/me/profile", { method: "PUT", body: { fields, photo_consent: consent, submit } }));
      toast(submit ? w("Sent to the team to check.", "Dikirim ke tim untuk diperiksa.") : w("Draft saved.", "Draf tersimpan."));
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  }

  const status = p.status;
  const L = (x: Pair) => (lang === "id" ? x[1] || x[0] : x[0] || x[1]);
  return (
    <>
      <PageHead title={w("Your profile", "Profil Anda")}
        sub={w("Families read this before they book. Write it in both languages. The team checks every change first.", "Keluarga membaca ini sebelum memesan. Tulis dalam dua bahasa. Tim memeriksa setiap perubahan dulu.")}
        action={status === "pending" ? <Chip tone="gold">{w("Waiting for the team", "Menunggu tim")}</Chip>
          : status === "approved" ? <Chip tone="teal">{w("Live for families", "Tampil untuk keluarga")}</Chip>
            : status === "returned" ? <Chip tone="coral">{w("Sent back to you", "Dikembalikan ke Anda")}</Chip>
              : status === "draft" ? <Chip>{w("Draft", "Draf")}</Chip> : undefined} />
      {status === "returned" && p.team_note && <Notice tone="error"><b>{w("The team says", "Kata tim")}:</b> {p.team_note}</Notice>}
      {status === "pending" && <Notice>{w("Families still see your last approved profile until the team checks this one.", "Keluarga masih melihat profil Anda yang terakhir disetujui sampai tim memeriksa yang ini.")}</Notice>}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          <Card label={w("About you", "Tentang Anda")}>
            <H2>{w("About you", "Tentang Anda")}</H2>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={w("Name families see", "Nama yang dilihat keluarga")} hint={w("First name, or first name and initial.", "Nama depan, atau nama depan dan inisial.")}>
                <Input value={f.name} maxLength={40} onChange={(e) => set("name", e.target.value)} />
              </Field>
              <Field label={w("Home town", "Kota asal")}><Input value={f.from_city} maxLength={60} onChange={(e) => set("from_city", e.target.value)} placeholder="Surabaya" /></Field>
              <Field label={w("Singapore school", "Sekolah di Singapura")}><Input value={f.school} maxLength={80} onChange={(e) => set("school", e.target.value)} /></Field>
              <Field label={w("Year you got the scholarship", "Tahun mendapat beasiswa")}>
                <Input type="number" inputMode="numeric" min={1990} max={2035} value={f.year} onChange={(e) => set("year", Number(e.target.value))} />
              </Field>
              <Field label={w("You joined at", "Anda masuk di")}>
                <Select value={f.entry} onChange={(e) => set("entry", e.target.value as ProfileFields["entry"])}><option>Sec 1</option><option>Sec 3</option></Select>
              </Field>
            </div>
            <PairField label={w("What you do now", "Kegiatan Anda sekarang")} value={f.now} max={80} onChange={(v) => set("now", v)} />
            <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
              <legend className="mb-1 text-[15px] font-semibold">{w("You teach", "Anda mengajar")}</legend>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(SUBJECTS) as ProfileFields["subjects"]).map((k) => {
                  const on = f.subjects.includes(k);
                  return (
                    <button key={k} type="button" aria-pressed={on}
                      onClick={() => set("subjects", on ? f.subjects.filter((x) => x !== k) : [...f.subjects, k])}
                      className={cx("min-h-11 cursor-pointer rounded-full border px-4 text-[15px] font-semibold",
                        on ? "border-[var(--mt-teal)] bg-[var(--mt-teal-soft)] text-[var(--mt-ink)]" : "border-[var(--mt-line-strong)] bg-[var(--mt-card)] text-[var(--mt-muted)]")}>
                      {lang === "id" ? SUBJECTS[k][1] : SUBJECTS[k][0]}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          </Card>
          <Card label={w("Your words", "Kata-kata Anda")}>
            <H2>{w("Your words", "Kata-kata Anda")}</H2>
            <PairField label={w("A one-line hello", "Sapaan satu baris")} hint={w("Shown on your card. Example: I failed my first GAT try. Here's what I changed.", "Tampil di kartu Anda. Contoh: Saya gagal di GAT pertama. Ini yang saya ubah.")} value={f.hello} max={120} onChange={(v) => set("hello", v)} />
            <PairField long label={w("Your story", "Cerita Anda")} hint={w("A short paragraph: where you're from, how you prepared, what you'd tell a child now.", "Satu paragraf singkat: asal Anda, cara Anda bersiap, apa yang akan Anda katakan ke anak sekarang.")} value={f.about as Pair} max={900} onChange={(v) => set("about", v)} />
            {f.helps.map((h, i) => (
              <PairField key={i} label={w(`I can help with ${i + 1}`, `Saya bisa membantu ${i + 1}`)} value={h} max={80}
                onChange={(v) => set("helps", f.helps.map((x, j) => (j === i ? v : x)))} />
            ))}
            {f.helps.length < 3 && <Btn kind="quiet" className="self-start" onClick={() => set("helps", [...f.helps, ["", ""]])}>{w("Add another", "Tambah lagi")}</Btn>}
            <Field label={w("Ask me about", "Tanya saya tentang")} hint={w("One line, in any language.", "Satu baris, bahasa apa saja.")}>
              <Input value={f.ask_me} maxLength={120} onChange={(e) => set("ask_me", e.target.value)} />
            </Field>
          </Card>
          <Card label={w("Photo", "Foto")}>
            <H2>{w("Photo", "Foto")}</H2>
            <Check checked={consent} onChange={setConsent}>{w("I agree that NextScholar shows my photo to families on the Mentors page.", "Saya setuju NextScholar menampilkan foto saya ke keluarga di halaman Mentor.")}</Check>
            <Field label={w("Photo link", "Tautan foto")} hint={w("A friendly, clear face photo. Without one, families see your first letter.", "Foto wajah yang jelas dan ramah. Tanpa foto, keluarga melihat huruf depan nama Anda.")}>
              <Input type="url" inputMode="url" placeholder="https://" disabled={!consent} value={f.photo_url ?? ""} onChange={(e) => set("photo_url", e.target.value)} />
            </Field>
          </Card>
          {error && <Notice tone="error">{error}</Notice>}
          <div className="flex flex-wrap gap-2">
            <Btn kind="gold" disabled={busy} onClick={() => save(true)}>{w("Send to the team to check", "Kirim ke tim untuk diperiksa")}</Btn>
            <Btn disabled={busy} onClick={() => save(false)}>{w("Save draft", "Simpan draf")}</Btn>
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-8 lg:self-start">
          <span className="text-[14px] font-semibold text-[var(--mt-muted)]">{w("How families see you", "Tampilan Anda untuk keluarga")}</span>
          <Card label={w("Preview", "Pratinjau")}>
            <div className="flex items-center gap-3">
              <Avatar name={f.name || "?"} size={56} photo={consent ? f.photo_url || null : null} />
              <div className="flex min-w-0 flex-col">
                <b className="mt-title text-[20px] font-semibold">{f.name || w("Your name", "Nama Anda")}</b>
                <span className="text-[14px] text-[var(--mt-muted)]">{[f.from_city, f.school, f.year].filter(Boolean).join(" · ")}</span>
              </div>
            </div>
            {L(f.hello) && <p className="m-0 text-[16px] leading-[1.5] font-semibold">“{L(f.hello)}”</p>}
            <div className="flex flex-wrap gap-2">{f.subjects.map((k) => <Chip key={k} tone="teal">{lang === "id" ? SUBJECTS[k][1] : SUBJECTS[k][0]}</Chip>)}<Chip>{f.entry}</Chip></div>
            {L(f.about as Pair) && <p className="m-0 line-clamp-5 text-[15px] leading-[1.55]">{L(f.about as Pair)}</p>}
            {f.helps.some(L) && <ul className="m-0 flex flex-col gap-1 pl-5 text-[15px]">{f.helps.filter(L).map((h, i) => <li key={i}>{L(h)}</li>)}</ul>}
          </Card>
          <section aria-labelledby="reviews" className="flex flex-col gap-2">
            <H2 id="reviews">{w("Reviews from families", "Ulasan dari keluarga")}</H2>
            {mentor.reviews.length === 0 ? <Muted>{w("None yet. Families can write one after a few sessions. The team checks each before it shows.", "Belum ada. Keluarga bisa menulis setelah beberapa sesi. Tim memeriksa setiap ulasan sebelum tampil.")}</Muted>
              : mentor.reviews.map((r) => (
                <Card key={r.created_at}><p className="m-0 text-[15px] leading-[1.55]">“{r.body}”</p><span className="text-[13px] font-semibold text-[var(--mt-muted)]">{r.by_line}</span></Card>
              ))}
          </section>
        </div>
      </div>
    </>
  );
}
