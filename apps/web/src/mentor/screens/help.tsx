"use client";

/* Help and safety: tell the team about a worry (only the team reads it), see past ones, re-read the training and
 * the agreement. A child in danger right now is a call, not a form. */
import { useState } from "react";

import { Loading, PageHead, useLoad, useMentor } from "../mentor-app";
import { api, type Concern, CONCERN_KINDS, day } from "../lib";
import { Area, Btn, Card, Chip, cx, Field, H2, Icon, Muted, Notice, Row } from "../ui";

export function Help({ sessionId }: { sessionId?: string }) {
  const { w, lang, mentor, go, toast } = useMentor();
  const { data, setData, error, again } = useLoad<{ concerns: Concern[] }>("mentor/concerns");
  const [kind, setKind] = useState<Concern["kind"] | null>(sessionId ? "session" : null);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  async function send() {
    setBusy(true); setProblem("");
    try {
      setData(await api<{ concerns: Concern[] }>("mentor/concerns", { method: "POST", body: { kind: kind ?? "other", body, session_id: sessionId ?? null } }));
      setBody("");
      toast(w("Sent. The team reads these the same day.", "Terkirim. Tim membacanya di hari yang sama."));
    } catch (e) { setProblem(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  }
  return (
    <>
      <PageHead title={w("Help and safety", "Bantuan dan keamanan")} />
      <Notice tone="error">
        <b>{w("If a child is in danger right now", "Jika seorang anak dalam bahaya saat ini")}</b>{" "}
        {w("call your team lead straight away (the number is pinned in your mentor group), then write it here too.", "langsung telepon ketua tim Anda (nomornya disematkan di grup mentor), lalu tulis juga di sini.")}
      </Notice>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Card label={w("Tell the team about a worry", "Beri tahu tim tentang kekhawatiran")}>
          <H2>{w("Tell the team about a worry", "Beri tahu tim tentang kekhawatiran")}</H2>
          <Muted>{w("Only the team reads this. The family never sees it.", "Hanya tim yang membaca ini. Keluarga tidak pernah melihatnya.")}{sessionId ? ` ${w("It's linked to the session you came from.", "Ini terhubung dengan sesi yang Anda buka tadi.")}` : ""}</Muted>
          <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
            <legend className="mb-1 text-[15px] font-semibold">{w("It's about", "Tentang")}</legend>
            <div className="flex flex-wrap gap-2">
              {CONCERN_KINDS.map(([k, label]) => (
                <label key={k} className={cx("flex min-h-11 cursor-pointer items-center gap-1 rounded-full border px-4 text-[15px] font-semibold has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--mt-focus)]",
                  kind === k ? "border-[var(--mt-teal)] bg-[var(--mt-teal-soft)] text-[var(--mt-ink)]" : "border-[var(--mt-line-strong)] text-[var(--mt-muted)]")}>
                  <input type="radio" name="concern-kind" className="sr-only" checked={kind === k} onChange={() => setKind(k)} />
                  {kind === k && <Icon name="check" size={16} />}{lang === "id" ? label[1] : label[0]}
                </label>
              ))}
            </div>
          </fieldset>
          <Field label={w("What happened", "Apa yang terjadi")} count={`${body.length}/2000`} hint={w("What you saw or heard, when, and what you did. Facts, not guesses.", "Apa yang Anda lihat atau dengar, kapan, dan apa yang Anda lakukan. Fakta, bukan dugaan.")}>
            <Area rows={5} maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} />
          </Field>
          {problem && <Notice tone="error">{problem}</Notice>}
          <Btn kind="gold" className="self-start" disabled={busy || !kind || body.trim().length < 5} onClick={send}>{w("Send to the team", "Kirim ke tim")}</Btn>
        </Card>
        <div className="flex min-w-0 flex-col gap-4">
          <section aria-labelledby="re-read" className="flex flex-col gap-2">
            <H2 id="re-read">{w("Read again", "Baca lagi")}</H2>
            <Row onClick={() => go("training")}><Icon name="help" /><span className="flex-1 text-[15px] font-semibold">{w("Training cards", "Kartu pelatihan")}</span></Row>
            <Row onClick={() => go("agreement")}><Icon name="shield" /><span className="flex-1 text-[15px] font-semibold">{w("The mentor agreement", "Perjanjian mentor")}</span></Row>
          </section>
          <section aria-labelledby="sent" className="flex flex-col gap-2">
            <H2 id="sent">{w("What you sent", "Yang Anda kirim")}</H2>
            {!data ? <Loading error={error} again={again} /> : data.concerns.length === 0 ? <Muted>{w("Nothing yet.", "Belum ada.")}</Muted>
              : data.concerns.map((c) => (
                <Card key={c.concern_id}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <b className="text-[15px]">{(() => { const l = CONCERN_KINDS.find(([k]) => k === c.kind)![1]; return lang === "id" ? l[1] : l[0]; })()}</b>
                    <span className="flex items-center gap-2 text-[13px] text-[var(--mt-muted)]">{day(c.created_at, mentor.availability.time_zone, lang)}
                      {c.status === "open" ? <Chip>{w("With the team", "Sedang ditangani")}</Chip> : <Chip tone="teal">{w("Closed", "Selesai")}</Chip>}</span>
                  </div>
                  <p className="m-0 line-clamp-3 text-[15px] leading-[1.5]">{c.body}</p>
                  {c.team_note && <Muted><b>{w("The team", "Tim")}:</b> {c.team_note}</Muted>}
                </Card>
              ))}
          </section>
        </div>
      </div>
    </>
  );
}
