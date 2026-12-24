"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { createEnglishMockSession, listEnglishMocks, type EnglishMockAction } from "@/lib/api/english";

import { ENGLISH_HOME } from "../../api/english";

/** Mock A opens after the English check; each later mock opens after the one before it (the server decides). */
const needsCheck = (mock: EnglishMockAction) => mock.status === "locked" && mock.purpose === "mock_a";
const PREVIOUS: Partial<Record<EnglishMockAction["purpose"], string>> = { mock_b: "A", mock_c: "B", mock_d: "C" };
const lockedMessage = (mock: EnglishMockAction) =>
  needsCheck(mock) ? "Finish the English check first. Then this mock opens." : `Finish mock ${PREVIOUS[mock.purpose] ?? "A"} first. Then this mock opens.`;

export function EnglishMocksLive() {
  const router = useRouter();
  const [mocks, setMocks] = useState<EnglishMockAction[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let active = true;
    void listEnglishMocks().then(
      (items) => { if (active) { setMocks(items); setError(null); } },
      () => { if (active) setError("English mocks could not be loaded. Try again."); },
    );
    return () => { active = false; };
  }, [reload]);

  async function start(purpose: EnglishMockAction["purpose"]) {
    setBusy(purpose);
    setError(null);
    try {
      const session = await createEnglishMockSession(purpose);
      router.push(`/home/english/readiness/${encodeURIComponent(session.session_id)}`);
    } catch {
      setError("Could not start the mock. Try again.");
      setBusy(null);
    }
  }

  return (
    <div className="absolute inset-0 overflow-y-auto bg-[#fffaf0] px-5 py-6 text-[#0f3d40] sm:px-10">
      <div className="mx-auto flex max-w-[920px] flex-col gap-5">
        <Link href={ENGLISH_HOME} className="w-fit rounded-lg border border-[#0f3d40] px-4 py-2 font-bold">‹ Back to harbour</Link>
        <div>
          <p className="mb-1 text-sm font-black uppercase tracking-wider text-[#17796f]">English · Paper 1</p>
          <h1 className="m-0 text-3xl font-black sm:text-4xl">Full mocks</h1>
          <p className="mt-2 max-w-[65ch] text-base">Paper 1 lasts 90 minutes. Submit each group before time runs out. Only submitted answers count, and leaving will not pause the timer. After a 10-minute break, choose one of two topics and type your composition in 30 minutes. Your last saved draft is submitted automatically.</p>
        </div>
        {error && <div role="alert" className="rounded-xl border border-[#b5462d] bg-[#ffece6] p-4">{error}<button type="button" onClick={() => setReload((n) => n + 1)} className="ml-3 underline">Reload</button></div>}
        {!mocks && !error && <p role="status">Loading mocks…</p>}
        {mocks?.map((mock) => (
          <section key={mock.purpose} className="flex flex-col gap-3 rounded-2xl border-2 border-[#0f3d40] bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="m-0 text-xl font-black">{mock.title}</h2>
              <p className="my-1">{mock.status !== "locked" ? mock.message : lockedMessage(mock)}</p>
              <p className="m-0 text-sm font-bold text-[#4e6667]">{mock.estimated_minutes} minutes{mock.expected_part_count ? ` · ${mock.expected_part_count} marks` : ""}</p>
            </div>
            {mock.status === "start" && <button type="button" disabled={busy !== null} onClick={() => void start(mock.purpose)} className="min-h-11 rounded-xl bg-[#007f77] px-5 py-2 font-black text-white disabled:opacity-50">{busy === mock.purpose ? "Starting…" : "Start mock"}</button>}
            {mock.status === "resume" && mock.session_id && <a href={`/home/english/readiness/${encodeURIComponent(mock.session_id)}`} className="rounded-xl bg-[#007f77] px-5 py-2 font-black text-white">Resume</a>}
            {mock.status === "completed" && mock.result_session_id && <a href={`/home/english/readiness/${encodeURIComponent(mock.result_session_id)}`} className="rounded-xl border border-[#0f3d40] px-5 py-2 font-black">Results and composition</a>}
            {mock.status === "locked" && (needsCheck(mock)
              ? <Link href="/home/english/readiness" className="rounded-xl border border-[#0f3d40] px-5 py-2 text-center font-black">Open the English check</Link>
              : <span className="font-bold">Locked</span>)}
            {mock.status === "content_pending" && <span className="font-bold">In preparation</span>}
          </section>
        ))}
      </div>
    </div>
  );
}
