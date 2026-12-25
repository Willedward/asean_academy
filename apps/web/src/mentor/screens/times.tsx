"use client";

/* Free times: the weekly hours families can book (in the mentor's own time, with the family's time beside it),
 * away days, the weekly limit and an on/off switch for new bookings. */
import { useMemo, useState } from "react";

import { PageHead, useMentor } from "../mentor-app";
import { api, type Mentor, shiftClock, WEEKDAYS, zoneName } from "../lib";
import { Btn, Card, Check, cx, Field, H2, Icon, Input, Muted, Notice, Select } from "../ui";

const HOURS = Array.from({ length: 15 }, (_, i) => `${String(7 + i).padStart(2, "0")}:00`);
const key = (d: number, t: string) => `${d}-${t}`;

export function Times() {
  const { mentor, setMentor, w, lang, toast } = useMentor();
  const a = mentor.availability;
  const fam = mentor.family_time_zone;
  const [slots, setSlots] = useState(() => new Set(a.slots.map((s) => key(s.weekday, s.start))));
  const [away, setAway] = useState<string[]>(a.away);
  const [newAway, setNewAway] = useState("");
  const [max, setMax] = useState(a.max_per_week);
  const [taking, setTaking] = useState(a.taking_bookings);
  const [dayOpen, setDayOpen] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const extra = a.slots.filter((s) => !HOURS.includes(s.start)); // half-hour slots set by the team stay as they are
  const changed = useMemo(() => {
    const before = new Set(a.slots.map((s) => key(s.weekday, s.start)));
    return before.size !== slots.size || [...slots].some((x) => !before.has(x)) || max !== a.max_per_week
      || taking !== a.taking_bookings || away.join() !== a.away.join();
  }, [a, slots, max, taking, away]);

  const flip = (d: number, t: string) => setSlots((x) => {
    const n = new Set(x); const k = key(d, t);
    if (n.has(k)) n.delete(k); else n.add(k);
    return n;
  });
  async function save() {
    setBusy(true); setError("");
    try {
      const list = [...slots].map((x) => { const [d, t] = x.split("-"); return { weekday: Number(d), start: t! }; });
      setMentor(await api<Mentor>("mentor/me/availability", { method: "PUT",
        body: { time_zone: a.time_zone, max_per_week: max, taking_bookings: taking, slots: list, away } }));
      toast(w("Free times saved.", "Waktu luang tersimpan."));
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  }
  const today = new Date().toISOString().slice(0, 10);
  const perDay = (d: number) => HOURS.filter((t) => slots.has(key(d, t))).length;

  const cell = (d: number, t: string, big = false) => {
    const on = slots.has(key(d, t));
    return (
      <button key={key(d, t)} type="button" aria-pressed={on} onClick={() => flip(d, t)}
        aria-label={`${WEEKDAYS[lang][d]} ${t} ${zoneName(a.time_zone)}`}
        className={cx("mt-press mt-num flex cursor-pointer flex-col items-center justify-center rounded-xl border text-[13px] font-semibold",
          big ? "min-h-14 gap-[2px]" : "min-h-9",
          on ? "border-[var(--mt-teal)] bg-[var(--mt-teal)] text-[var(--mt-card)]" : "border-[var(--mt-line)] bg-[var(--mt-card)] text-[var(--mt-muted)] hover:border-[var(--mt-teal)]")}>
        {big ? <><span className="text-[15px]">{t}</span><span className={cx("text-[12px] font-medium", on ? "opacity-85" : "")}>{shiftClock(t, a.time_zone, fam)} {zoneName(fam)}</span></> : on ? <Icon name="check" size={16} /> : <span className="sr-only">{w("Off", "Mati")}</span>}
      </button>
    );
  };

  return (
    <>
      <PageHead title={w("Free times", "Waktu luang")}
        sub={w(`Tap the hours families can book each week. Times are in your time (${zoneName(a.time_zone)}); families see them in theirs (${zoneName(fam)}). They book 1 to 21 days ahead.`, `Ketuk jam yang bisa dipesan keluarga setiap minggu. Waktu ditulis dalam waktu Anda (${zoneName(a.time_zone)}); keluarga melihatnya dalam waktu mereka (${zoneName(fam)}). Mereka memesan 1 sampai 21 hari sebelumnya.`)} />

      <Card label={w("Bookings", "Pesanan")}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
          <div className="flex-1"><Check checked={taking} onChange={setTaking}>{w("Families can book me", "Keluarga bisa memesan saya")}<span className="block text-[14px] text-[var(--mt-muted)]">{w("Turn this off for a busy patch. Booked sessions still happen.", "Matikan saat sedang sibuk. Sesi yang sudah dipesan tetap berjalan.")}</span></Check></div>
          <Field label={w("Most sessions a week", "Maksimal sesi per minggu")}>
            <Select value={max} onChange={(e) => setMax(Number(e.target.value))} className="sm:w-[140px]">
              {[1, 2, 3, 4, 5, 6, 8, 10, 12].map((n) => <option key={n} value={n}>{n}</option>)}
            </Select>
          </Field>
        </div>
      </Card>

      <Card label={w("Weekly hours", "Jam mingguan")}>
        <div className="flex items-center justify-between gap-2">
          <H2>{w("Weekly hours", "Jam mingguan")}</H2>
          <span className="mt-num text-[14px] text-[var(--mt-muted)]">{w(`${slots.size} hours open`, `${slots.size} jam terbuka`)}</span>
        </div>
        {/* Phone and tablet: one day at a time, each hour with the family's time under it. */}
        <div className="flex flex-col gap-3 lg:hidden">
          <div role="group" aria-label={w("Day", "Hari")} className="grid grid-cols-7 gap-1">
            {WEEKDAYS[lang].map((d, i) => (
              <button key={d} type="button" aria-pressed={dayOpen === i} onClick={() => setDayOpen(i)}
                className={cx("flex min-h-12 cursor-pointer flex-col items-center justify-center rounded-xl border text-[13px] font-semibold",
                  dayOpen === i ? "border-[var(--mt-ink)] bg-[var(--mt-ink)] text-[var(--mt-page)]" : "border-[var(--mt-line)] bg-[var(--mt-card)] text-[var(--mt-ink)]")}>
                {d}<span className="mt-num text-[12px] font-medium">{perDay(i) || "–"}</span>
              </button>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">{HOURS.map((t) => cell(dayOpen, t, true))}</div>
        </div>
        {/* Laptop: the whole week. */}
        <div className="hidden lg:block">
          <div className="grid grid-cols-[96px_repeat(7,minmax(0,1fr))] gap-1">
            <span />
            {WEEKDAYS[lang].map((d) => <span key={d} className="pb-1 text-center text-[13px] font-semibold">{d}</span>)}
            {HOURS.map((t) => (
              <div key={t} className="contents">
                <span className="mt-num flex flex-col justify-center pr-2 text-right text-[13px] leading-tight font-semibold">
                  {t}<span className="text-[12px] font-medium text-[var(--mt-muted)]">{shiftClock(t, a.time_zone, fam)} {zoneName(fam)}</span>
                </span>
                {WEEKDAYS[lang].map((_, d) => cell(d, t))}
              </div>
            ))}
          </div>
        </div>
        {extra.length > 0 && <Muted>{w(`Plus ${extra.length} half-hour times the team set for you.`, `Ditambah ${extra.length} waktu setengah jam yang diatur tim.`)}</Muted>}
      </Card>

      <Card label={w("Away days", "Hari tidak bisa mengajar")}>
        <H2>{w("Away days", "Hari tidak bisa mengajar")}</H2>
        <Muted>{w("Days you can't teach, like exams or trips. Families can't book them. Sessions already booked on these days aren't cancelled, so tell the team about those.", "Hari Anda tidak bisa mengajar, seperti ujian atau perjalanan. Keluarga tidak bisa memesannya. Sesi yang sudah dipesan di hari itu tidak dibatalkan, jadi beri tahu tim.")}</Muted>
        <div className="flex flex-wrap items-end gap-2">
          <Field label={w("Add a day", "Tambah hari")}><Input type="date" min={today} value={newAway} onChange={(e) => setNewAway(e.target.value)} /></Field>
          <Btn disabled={!newAway || away.includes(newAway)} onClick={() => { setAway((x) => [...x, newAway].sort()); setNewAway(""); }}><Icon name="plus" size={18} />{w("Add", "Tambah")}</Btn>
        </div>
        {away.length > 0 && (
          <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
            {away.map((d) => (
              <li key={d} className="inline-flex items-center gap-1 rounded-full border border-[var(--mt-line-strong)] py-1 pr-1 pl-3 text-[14px] font-semibold">
                {new Intl.DateTimeFormat(lang === "id" ? "id-ID" : "en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`))}
                <button type="button" aria-label={w(`Remove ${d}`, `Hapus ${d}`)} onClick={() => setAway((x) => x.filter((y) => y !== d))}
                  className="-my-1 inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-[var(--mt-muted)] hover:bg-[var(--mt-sea)]"><Icon name="close" size={16} /></button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {error && <Notice tone="error">{error}</Notice>}
      <div className={cx("z-30 flex items-center gap-3 rounded-2xl border border-[var(--mt-line)] bg-[var(--mt-card)] p-3", changed && "sticky bottom-[calc(68px+env(safe-area-inset-bottom))] shadow-[0_8px_24px_rgba(15,61,64,0.14)] lg:bottom-4")}>
        <Btn kind="gold" disabled={busy || !changed} onClick={save}>{w("Save free times", "Simpan waktu luang")}</Btn>
        <span className="text-[14px] text-[var(--mt-muted)]">{changed ? w("You have changes to save.", "Ada perubahan yang belum disimpan.") : w("All saved.", "Semua tersimpan.")}</span>
      </div>
    </>
  );
}
