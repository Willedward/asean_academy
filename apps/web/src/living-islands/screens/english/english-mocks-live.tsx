"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { createEnglishMockSession, listEnglishMocks, type EnglishMockAction } from "@/lib/api/english";

import { ENGLISH_HOME } from "../../api/english";
import { RS } from "../../components/route-shell-styles";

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
        <Link href={ENGLISH_HOME} className={RS.back}>‹ Back to harbour</Link>
        <div>
          <p className={`${RS.small} mb-1 font-bold`}>English · Paper 1</p>
          <h1 className={RS.title}>Full mocks</h1>
          <p className={`${RS.lead} mt-2!`}>Paper 1 lasts 90 minutes. Submit each group before time runs out. Only submitted answers count, and leaving will not pause the timer. After a 10-minute break, choose one of two topics and type your composition in 30 minutes. Your last saved draft is submitted automatically.</p>
        </div>
        {error && <div role="alert" className="rounded-[16px] border border-[#f0c4b4] bg-[#fbe4dc] p-4 text-[#8a3418]">{error}<button type="button" onClick={() => setReload((n) => n + 1)} className="ml-3 underline">Reload</button></div>}
        {!mocks && !error && <p role="status" className={RS.small}>Loading mocks…</p>}
        {mocks?.map((mock) => (
          <section key={mock.purpose} className={`${RS.card} gap-3! sm:flex-row sm:items-center sm:justify-between`}>
            <div>
              <h2 className={RS.h2}>{mock.title}</h2>
              <p className={`${RS.text} my-1!`}>{mock.status !== "locked" ? mock.message : lockedMessage(mock)}</p>
              <p className={RS.small}>{mock.estimated_minutes} minutes{mock.expected_part_count ? ` · ${mock.expected_part_count} marks` : ""}</p>
            </div>
            {mock.status === "start" && <button type="button" disabled={busy !== null} onClick={() => void start(mock.purpose)} className={`${RS.primary} sm:self-center disabled:opacity-50`}>{busy === mock.purpose ? "Starting…" : "Start mock"}</button>}
            {mock.status === "resume" && mock.session_id && <a href={`/home/english/readiness/${encodeURIComponent(mock.session_id)}`} className={`${RS.primary} sm:self-center`}>Resume</a>}
            {mock.status === "completed" && mock.result_session_id && <a href={`/home/english/readiness/${encodeURIComponent(mock.result_session_id)}`} className={`${RS.quiet} sm:self-center`}>Results and composition</a>}
            {mock.status === "locked" && (needsCheck(mock)
              ? <Link href="/home/english/readiness" className={`${RS.quiet} sm:self-center`}>Open the English check</Link>
              : <span className={RS.chip}>Locked</span>)}
            {mock.status === "content_pending" && <span className={RS.chip}>In preparation</span>}
          </section>
        ))}
      </div>
    </div>
  );
}
