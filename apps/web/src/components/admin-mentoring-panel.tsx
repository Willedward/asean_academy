"use client";

/* The team's mentoring page (25 Dec 2026): what is waiting (profiles, worries, reviews, sessions with a problem),
 * mentors and their steps, invites, packs after a family pays, and the weekly live hour. Ratings stay here: mentors
 * never see them. Plan: design/mentor-app-2026-12/README.md in the vault. */
import { CircleAlert, HeartHandshake, Inbox, Send, ShieldAlert, Users } from "lucide-react";
import { type FormEvent, type ReactNode, useCallback, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";

type Steps = Record<"details" | "profile" | "training" | "agreement" | "times", boolean>;
type MentorRow = {
  mentor_id: string; full_name: string | null; email: string; shown_name: string | null;
  status: "getting_ready" | "active" | "paused" | "left"; taking_bookings: boolean; sessions_taught: number;
  late_reports: number; profile_status: string | null; steps: Steps;
  team_checks: { scholarship: boolean; call: boolean }; room: { provider: "zoom" | "meet" | null; link: string | null };
};
type Session = { session_id: string; student_name?: string; mentor_name: string; starts_at: string; status: string; kind: string };
type Overview = {
  mentors: MentorRow[];
  invites: { invite_id: string; email: string; created_at: string }[];
  profiles_to_check: { version_id: number; mentor_id: string; full_name: string | null; fields: Record<string, unknown>; photo_consent: boolean; submitted_at: string }[];
  concerns: { concern_id: string; kind: string; body: string; mentor_name: string; student_name: string | null; created_at: string }[];
  reviews_to_check: { review_id: string; mentor_name: string | null; body: string; by_line: string; created_at: string }[];
  sessions_needing_team: Session[];
  live_hours: { live_hour_id: string; starts_at: string; topic: [string, string]; status: string; signed_up: number | null; came: number | null; host_name: string | null }[];
  packs: Record<string, { sessions: number; days: number }>;
};
type MentorDetail = {
  private_ratings: { count: number; skipped: number; helpful_average: number | null; book_again: number; uncomfortable: number; notes: { note: string; at: string }[] };
  views: { what: string; student_name: string | null; at: string }[];
  sessions: Session[];
  pay: { month: string; sessions: number; child_absent: number; live_hours: number; reports_late: number; reports_missing: number; status: string }[];
};

async function call<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const r = await fetch(`/api/v1/admin/mentoring${path}`, { method, cache: "no-store",
    headers: { Accept: "application/json", "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const data = await r.json().catch(() => null);
  if (!r.ok) throw new Error(data?.error?.message ?? "Something went wrong. Try again.");
  return data as T;
}
const at = (iso: string) => new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Singapore" }).format(new Date(iso)) + " SGT";
const STATUS: Record<MentorRow["status"], string> = { getting_ready: "Getting ready", active: "Active", paused: "Paused", left: "Left" };
const STEP_NAMES: Record<keyof Steps, string> = { details: "Details", profile: "Profile", training: "Training", agreement: "Agreement", times: "Free times" };
const SESSION_STATUS: Record<string, string> = { booked: "Booked, not marked", taught: "Report late", mentor_absent: "Mentor didn't come", child_absent: "Child didn't come", cancelled: "Cancelled" };

const CONCERN_LABEL: Record<string, string> = { child_safety: "A child's safety", family: "A family", session: "Something in a session", tech: "A tech problem", other: "Something else" };

type Tab = "waiting" | "mentors" | "invites" | "packs" | "live";

function Panel({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5" aria-label={title}>
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-bold">{title}</h2>{action}</div>
      {children}
    </section>
  );
}
const field = "w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base";
const pill = (tone: "teal" | "gold" | "rose" | "plain") => `inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${tone === "teal" ? "bg-teal-50 text-teal-700" : tone === "gold" ? "bg-amber-100 text-amber-900" : tone === "rose" ? "bg-rose-50 text-rose-800" : "bg-slate-100 text-slate-600"}`;

export function AdminMentoringPanel() {
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("waiting");
  const [open, setOpen] = useState<string | null>(null);
  const [detail, setDetail] = useState<MentorDetail | null>(null);
  const [done, setDone] = useState<string | null>(null);

  useEffect(() => {
    let gone = false;
    call<Overview>("").then((d) => { if (!gone) setData(d); }, (e: unknown) => { if (!gone) setError(e instanceof Error ? e.message : String(e)); });
    return () => { gone = true; };
  }, []);
  const run = useCallback(async (work: () => Promise<Overview | unknown>, message?: string) => {
    setError(null); setDone(null);
    try {
      const result = await work();
      setData(result && typeof result === "object" && "mentors" in result ? result as Overview : await call<Overview>(""));
      if (message) setDone(message);
      return true;
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); return false; }
  }, []);
  const openMentor = async (id: string) => {
    if (open === id) { setOpen(null); return; }
    setOpen(id); setDetail(null);
    try { setDetail(await call<MentorDetail>(`/mentors/${id}`)); } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
  };

  if (!data) return error ? <p role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-4">{error}</p> : <p role="status">Loading</p>;
  const waiting = data.profiles_to_check.length + data.concerns.length + data.reviews_to_check.length + data.sessions_needing_team.length;
  const tabs: [Tab, string, number?][] = [["waiting", "Waiting for you", waiting], ["mentors", "Mentors", data.mentors.length], ["invites", "Invites", data.invites.length], ["packs", "Packs"], ["live", "Live hour"]];

  return (
    <div className="space-y-6">
      <section aria-label="Mentoring summary" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {([[Users, "Active mentors", data.mentors.filter((m) => m.status === "active").length], [Inbox, "Waiting for you", waiting],
          [ShieldAlert, "Open worries", data.concerns.length], [HeartHandshake, "Sessions taught", data.mentors.reduce((n, m) => n + m.sessions_taught, 0)]] as const).map(([Icon, label, value]) => (
          <article key={label} className="rounded-2xl border border-slate-200 bg-white p-5">
            <Icon aria-hidden="true" className="mb-3 size-5 text-teal-700" />
            <strong className="block text-3xl font-black tabular-nums">{value}</strong>
            <span className="text-sm text-slate-500">{label}</span>
          </article>
        ))}
      </section>

      <div role="tablist" aria-label="Mentoring" className="flex flex-wrap gap-1 border-b border-slate-200">
        {tabs.map(([k, label, n]) => (
          <button key={k} role="tab" type="button" aria-selected={tab === k} onClick={() => setTab(k)}
            className={`-mb-px min-h-11 border-b-2 px-3 font-semibold ${tab === k ? "border-teal-600 text-slate-900" : "border-transparent text-slate-500 hover:text-slate-900"}`}>
            {label}{n !== undefined && <span className="ml-1 text-sm text-slate-500 tabular-nums">{n}</span>}
          </button>
        ))}
      </div>
      {error && <div role="alert" className="flex gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-950"><CircleAlert aria-hidden="true" className="size-5 shrink-0" /><span className="grow">{error}</span><button type="button" className="font-bold underline" onClick={() => setError(null)}>Dismiss</button></div>}
      {done && <p role="status" className="rounded-2xl bg-teal-50 p-3 text-sm font-semibold">{done}</p>}

      <div role="tabpanel" className="space-y-6">
        {tab === "waiting" && (
          <>
            {waiting === 0 && <p className="rounded-2xl border border-dashed border-slate-300 p-5">Nothing waiting. New profiles, worries, reviews and session problems show here.</p>}
            {data.concerns.length > 0 && (
              <Panel title="Worries from mentors">
                {data.concerns.map((c) => <Concern key={c.concern_id} c={c} run={run} />)}
              </Panel>
            )}
            {data.profiles_to_check.length > 0 && (
              <Panel title="Profiles to check">
                {data.profiles_to_check.map((p) => <ProfileCheck key={p.version_id} p={p} run={run} />)}
              </Panel>
            )}
            {data.sessions_needing_team.length > 0 && (
              <Panel title="Sessions with a problem">
                <ul className="divide-y divide-slate-200">
                  {data.sessions_needing_team.map((s) => (
                    <li key={s.session_id} className="flex flex-wrap items-center gap-3 py-3">
                      <span className="grow"><b>{s.student_name}</b> with {s.mentor_name} · {at(s.starts_at)}</span>
                      <span className={pill(s.status === "mentor_absent" ? "rose" : "gold")}>{SESSION_STATUS[s.status] ?? s.status}</span>
                      {s.status === "booked" && <Button variant="outline" onClick={() => void run(() => call(`/sessions/${s.session_id}`, "POST", { action: "cancel" }), "Cancelled. The session went back into the pack.")}>Cancel, give it back</Button>}
                    </li>
                  ))}
                </ul>
              </Panel>
            )}
            {data.reviews_to_check.length > 0 && (
              <Panel title="Reviews to check">
                {data.reviews_to_check.map((r) => (
                  <div key={r.review_id} className="space-y-2 rounded-xl border border-slate-200 p-3">
                    <p className="m-0">“{r.body}”</p>
                    <p className="m-0 text-sm text-slate-500">{r.by_line} · for {r.mentor_name ?? "a mentor"}</p>
                    <div className="flex gap-2">
                      <Button onClick={() => void run(() => call(`/reviews/${r.review_id}`, "POST", { decision: "approve" }), "Review approved. Families can read it now.")}>Approve</Button>
                      <Button variant="outline" onClick={() => void run(() => call(`/reviews/${r.review_id}`, "POST", { decision: "hide" }), "Review hidden.")}>Hide</Button>
                    </div>
                  </div>
                ))}
              </Panel>
            )}
          </>
        )}

        {tab === "mentors" && (
          <Panel title="Mentors">
            {data.mentors.length === 0 ? <p>No mentors yet. Invite an alumnus under Invites.</p> : (
              <ul className="space-y-3">
                {data.mentors.map((m) => (
                  <li key={m.mentor_id} className="space-y-3 rounded-xl border border-slate-200 p-4">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="grow"><b>{m.full_name ?? m.email}</b>{m.shown_name ? ` (shown as ${m.shown_name})` : ""} <span className="text-sm text-slate-500">{m.email}</span></span>
                      <span className={pill(m.status === "active" ? "teal" : m.status === "getting_ready" ? "gold" : "plain")}>{STATUS[m.status]}</span>
                      {m.late_reports > 0 && <span className={pill("rose")}>{m.late_reports} late reports</span>}
                      <Button variant="outline" aria-expanded={open === m.mentor_id} onClick={() => void openMentor(m.mentor_id)}>{open === m.mentor_id ? "Close" : "Open"}</Button>
                    </div>
                    <div className="flex flex-wrap gap-2 text-sm">
                      {(Object.keys(STEP_NAMES) as (keyof Steps)[]).map((k) => <span key={k} className={pill(m.steps[k] ? "teal" : "plain")}>{m.steps[k] ? "✓ " : ""}{STEP_NAMES[k]}</span>)}
                      <span className={pill(m.team_checks.scholarship ? "teal" : "gold")}>{m.team_checks.scholarship ? "✓ " : ""}Scholarship</span>
                      <span className={pill(m.team_checks.call ? "teal" : "gold")}>{m.team_checks.call ? "✓ " : ""}Video call</span>
                      <span className={pill(m.room.link ? "teal" : "gold")}>{m.room.link ? "✓ " : ""}Room</span>
                    </div>
                    {open === m.mentor_id && <MentorTools m={m} detail={detail} run={run} />}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        )}

        {tab === "invites" && <Invites data={data} run={run} />}
        {tab === "packs" && <Packs data={data} run={run} />}
        {tab === "live" && <LiveHours data={data} run={run} />}
      </div>
    </div>
  );
}

type Run = (work: () => Promise<unknown>, message?: string) => Promise<boolean>;

function Concern({ c, run }: { c: Overview["concerns"][number]; run: Run }) {
  const [note, setNote] = useState("");
  return (
    <div className={`space-y-2 rounded-xl border p-3 ${c.kind === "child_safety" ? "border-rose-300 bg-rose-50" : "border-slate-200"}`}>
      <p className="m-0 text-[13px] font-semibold text-slate-600">{CONCERN_LABEL[c.kind] ?? c.kind} · from {c.mentor_name}{c.student_name ? ` · about ${c.student_name}` : ""} · {at(c.created_at)}</p>
      <p className="m-0 whitespace-pre-wrap">{c.body}</p>
      <label className="block text-sm font-semibold">What the team did (the mentor sees this)
        <textarea className={`${field} min-h-[72px]`} value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} /></label>
      <Button disabled={!note.trim()} onClick={() => void run(() => call(`/concerns/${c.concern_id}/close`, "POST", { team_note: note.trim() || null }), "Worry closed.")}>Close it</Button>
    </div>
  );
}

function ProfileCheck({ p, run }: { p: Overview["profiles_to_check"][number]; run: Run }) {
  const [note, setNote] = useState("");
  const f = p.fields as { name?: string; school?: string; hello?: string[]; about?: string[]; photo_url?: string | null };
  return (
    <div className="space-y-2 rounded-xl border border-slate-200 p-3">
      <p className="m-0"><b>{f.name}</b> ({p.full_name}) · {f.school} · sent {at(p.submitted_at)}</p>
      <p className="m-0">“{f.hello?.[0]}” / “{f.hello?.[1]}”</p>
      <details><summary className="cursor-pointer font-semibold">Story in both languages</summary><p>{f.about?.[0]}</p><p>{f.about?.[1]}</p></details>
      {f.photo_url && <p className="m-0 text-sm">Photo: <a className="underline" href={f.photo_url} target="_blank" rel="noreferrer">open</a> · consent {p.photo_consent ? "given" : "not given"}</p>}
      <label className="block text-sm font-semibold">Note if you send it back<input className={field} value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} /></label>
      <div className="flex gap-2">
        <Button onClick={() => void run(() => call(`/profiles/${p.version_id}`, "POST", { decision: "approve" }), "Profile approved. Families see it now.")}>Approve</Button>
        <Button variant="outline" disabled={!note.trim()} onClick={() => void run(() => call(`/profiles/${p.version_id}`, "POST", { decision: "return", note }), "Sent back with your note.")}>Send back</Button>
      </div>
    </div>
  );
}

function MentorTools({ m, detail, run }: { m: MentorRow; detail: MentorDetail | null; run: Run }) {
  const [link, setLink] = useState(m.room.link ?? "");
  const [provider, setProvider] = useState<"zoom" | "meet">(m.room.provider ?? "meet");
  const act = (action: string, message: string, extra: object = {}) => void run(() => call(`/mentors/${m.mentor_id}`, "POST", { action, ...extra }), message);
  return (
    <div className="space-y-4 border-t border-slate-200 pt-3">
      <div className="flex flex-wrap gap-2">
        {!m.team_checks.scholarship && <Button variant="outline" onClick={() => act("confirm_scholarship", "Scholarship marked as confirmed.")}>Scholarship confirmed</Button>}
        {!m.team_checks.call && <Button variant="outline" onClick={() => act("call_done", "Video call marked as done.")}>Video call done</Button>}
        {m.status === "getting_ready" && <Button onClick={() => act("activate", "Active. Families can book this mentor now.")}>Make active</Button>}
        {m.status === "active" && <Button variant="outline" onClick={() => act("pause", "Paused. Booked sessions still happen.")}>Pause</Button>}
        {m.status === "paused" && <Button onClick={() => act("resume", "Active again.")}>Resume</Button>}
        {m.status !== "left" && <Button variant="outline" onClick={() => { if (window.confirm("Mark this mentor as left? They lose access to the mentor app.")) act("left", "Marked as left."); }}>Mark as left</Button>}
      </div>
      <form className="flex flex-wrap items-end gap-2" onSubmit={(e: FormEvent) => { e.preventDefault(); act("set_room", "Room saved.", { room_link: link, room_provider: provider }); }}>
        <label className="text-sm font-semibold">Room<select className={field} value={provider} onChange={(e) => setProvider(e.target.value as "zoom" | "meet")}><option value="meet">Google Meet</option><option value="zoom">Zoom</option></select></label>
        <label className="min-w-[260px] grow text-sm font-semibold">Link (made by the team, one per mentor)<input className={field} type="url" placeholder="https://" value={link} onChange={(e) => setLink(e.target.value)} /></label>
        <Button type="submit" variant="outline" disabled={!link.startsWith("https://")}>Save room</Button>
      </form>
      {!detail ? <p role="status">Loading</p> : (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-2">
            <h3 className="font-bold">Private ratings from families</h3>
            {detail.private_ratings.count === 0 ? <p className="text-sm text-slate-500">None yet ({detail.private_ratings.skipped} skipped).</p> : (
              <p className="text-sm">Helpful {detail.private_ratings.helpful_average} / 5 · would book again {detail.private_ratings.book_again} of {detail.private_ratings.count} · <b className={detail.private_ratings.uncomfortable ? "text-rose-800" : ""}>felt uncomfortable {detail.private_ratings.uncomfortable}</b> · {detail.private_ratings.skipped} skipped</p>
            )}
            {detail.private_ratings.notes.map((n) => <p key={n.at} className="m-0 rounded-lg bg-slate-50 p-2 text-sm">{n.note}</p>)}
            <h3 className="pt-2 font-bold">Pay months</h3>
            <ul className="space-y-1 text-sm">
              {detail.pay.map((p) => (
                <li key={p.month} className="flex flex-wrap items-center gap-2">
                  <span className="grow tabular-nums">{p.month.slice(0, 7)}: {p.sessions} taught, {p.child_absent} no-show, {p.live_hours} live hours, {p.reports_late + p.reports_missing} reports late or missing</span>
                  <span className={pill(p.status === "paid" ? "teal" : p.status === "checked" ? "gold" : "plain")}>{p.status}</span>
                  {p.status === "counting" && <Button variant="outline" onClick={() => void run(() => call(`/mentors/${m.mentor_id}/pay/${p.month}`, "POST", { status: "checked" }), "Month checked.")}>Checked</Button>}
                  {p.status === "checked" && <Button variant="outline" onClick={() => void run(() => call(`/mentors/${m.mentor_id}/pay/${p.month}`, "POST", { status: "paid" }), "Month marked as paid.")}>Paid</Button>}
                </li>
              ))}
            </ul>
          </div>
          <div className="space-y-2">
            <h3 className="font-bold">Who this mentor looked at</h3>
            <p className="text-sm text-slate-500">Every time a mentor opens a child&apos;s page, it is logged here.</p>
            <ul className="max-h-[260px] space-y-1 overflow-y-auto text-sm">
              {detail.views.length === 0 ? <li>Nothing yet.</li> : detail.views.map((v, i) => <li key={i}>{at(v.at)} · {v.student_name} · {v.what}</li>)}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

function Invites({ data, run }: { data: Overview; run: Run }) {
  const [email, setEmail] = useState("");
  return (
    <Panel title="Invite an alumnus">
      <p className="text-sm text-slate-600">Only invited emails can become mentors. Invite after you know them, then confirm their scholarship and do a short video call before making them active.</p>
      <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); void run(() => call("/invites", "POST", { email }), `Invite saved for ${email}. Send them the sign-up link: /mentor`).then((ok) => { if (ok) setEmail(""); }); }}>
        <label className="min-w-[260px] grow text-sm font-semibold">Their email<input className={field} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <Button type="submit"><Send aria-hidden="true" className="size-4" />Invite</Button>
      </form>
      {data.invites.length > 0 && (
        <ul className="divide-y divide-slate-200">
          {data.invites.map((i) => (
            <li key={i.invite_id} className="flex items-center gap-3 py-2">
              <span className="grow">{i.email} <span className="text-sm text-slate-500">· {at(i.created_at)}</span></span>
              <Button variant="outline" onClick={() => void run(() => call(`/invites/${i.invite_id}`, "DELETE"), "Invite taken back.")}>Take back</Button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

const PACK_LABEL: Record<string, string> = { try1: "Try one session", pack4: "4 sessions", pack8: "8 sessions", pack12: "12 sessions", interview: "Interview practice (3)" };
function Packs({ data, run }: { data: Overview; run: Run }) {
  const [email, setEmail] = useState("");
  const [kind, setKind] = useState("pack4");
  const [ref, setRef] = useState("");
  return (
    <Panel title="Add a pack after a family pays">
      <p className="text-sm text-slate-600">Check the payment on the Payments page first. The pack starts today and the family can book straight away.</p>
      <form className="grid gap-3 sm:grid-cols-[2fr_1.5fr_1fr_auto] sm:items-end" onSubmit={(e) => { e.preventDefault(); void run(() => call("/packs", "POST", { student_email: email, kind, payment_reference: ref.trim() || null }), "Pack added.").then((ok) => { if (ok) { setEmail(""); setRef(""); } }); }}>
        <label className="text-sm font-semibold">Child&apos;s account email<input className={field} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label className="text-sm font-semibold">Pack<select className={field} value={kind} onChange={(e) => setKind(e.target.value)}>
          {Object.entries(data.packs).map(([k, v]) => <option key={k} value={k}>{PACK_LABEL[k] ?? k} · {v.days} days</option>)}</select></label>
        <label className="text-sm font-semibold">Payment reference<input className={field} value={ref} maxLength={80} onChange={(e) => setRef(e.target.value)} /></label>
        <Button type="submit">Add pack</Button>
      </form>
    </Panel>
  );
}

function LiveHours({ data, run }: { data: Overview; run: Run }) {
  const active = data.mentors.filter((m) => m.status === "active");
  const [when, setWhen] = useState("");
  const [en, setEn] = useState("");
  const [id, setId] = useState("");
  const [host, setHost] = useState(active[0]?.mentor_id ?? "");
  const [link, setLink] = useState("");
  return (
    <>
      <Panel title="Schedule a live hour">
        <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => {
          e.preventDefault();
          const starts = new Date(`${when}:00+08:00`).toISOString();
          void run(() => call("/live-hours", "POST", { starts_at: starts, topic: [en, id], host_id: host || null, room_link: link || null }), "Live hour scheduled.");
        }}>
          <label className="text-sm font-semibold">Starts (Singapore time)<input className={field} type="datetime-local" required value={when} onChange={(e) => setWhen(e.target.value)} /></label>
          <label className="text-sm font-semibold">Host<select className={field} value={host} onChange={(e) => setHost(e.target.value)}>{active.map((m) => <option key={m.mentor_id} value={m.mentor_id}>{m.shown_name ?? m.full_name}</option>)}<option value="">No host yet</option></select></label>
          <label className="text-sm font-semibold">Topic in English<input className={field} required value={en} onChange={(e) => setEn(e.target.value)} /></label>
          <label className="text-sm font-semibold">Topic in Bahasa<input className={field} required value={id} onChange={(e) => setId(e.target.value)} /></label>
          <label className="text-sm font-semibold sm:col-span-2">Room link (blank uses the host&apos;s room)<input className={field} type="url" placeholder="https://" value={link} onChange={(e) => setLink(e.target.value)} /></label>
          <div><Button type="submit">Schedule</Button></div>
        </form>
      </Panel>
      <Panel title="Live hours">
        {data.live_hours.length === 0 ? <p>None scheduled.</p> : (
          <ul className="divide-y divide-slate-200">
            {data.live_hours.map((h) => (
              <li key={h.live_hour_id} className="flex flex-wrap items-center gap-3 py-2">
                <span className="grow"><b>{h.topic[0]}</b> · {at(h.starts_at)} · {h.host_name ?? "No host"}</span>
                <span className={pill(h.status === "held" ? "teal" : "plain")}>{h.status === "held" ? `${h.came ?? 0} came` : `${h.signed_up ?? 0} signed up`}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
