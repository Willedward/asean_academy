"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { createEnglishEssayDraft, type EnglishEssayPromptResponse } from "@/lib/api/english";

import { ENGLISH_HOME } from "../../api/english";
import { RS } from "../../components/route-shell-styles";

export function EnglishEssayEntryLive({ prompt }: { prompt: EnglishEssayPromptResponse | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function open() {
    if (!prompt) return;
    setBusy(true);
    setError(null);
    try {
      const draft = await createEnglishEssayDraft(prompt.stable_key, prompt.revision);
      router.push(`/home/english/essays/${encodeURIComponent(draft.draft_id)}`);
    } catch {
      setError("Could not open your draft. Try again.");
      setBusy(false);
    }
  }
  return (
    <div className="absolute inset-0 overflow-y-auto bg-[#fffaf0] px-5 py-6 text-[#0f3d40] sm:px-10">
      <div className="mx-auto flex max-w-[920px] flex-col gap-5">
        <Link href={ENGLISH_HOME} className={RS.back}>‹ Back to harbour</Link>
        <div className="flex flex-col gap-1">
          <p className={`${RS.small} font-bold`}>English · Extended writing</p>
          <h1 className={RS.title}>Essay practice</h1>
        </div>
        {!prompt ? <section className={RS.card}><p className={RS.text}>There is no essay prompt available yet.</p></section> : (
          <section className={RS.card}>
            <h2 className={RS.h2}>{prompt.title}</h2>
            <p className={`${RS.text} whitespace-pre-wrap`}>{prompt.prompt_text}</p>
            <p className={RS.small}>{prompt.time_limit_minutes} minutes suggested{prompt.word_count_guidance ? ` · about ${prompt.word_count_guidance} words` : ""}</p>
            <p className={RS.text}>Your draft saves as you write. When it is ready, hand it in and review it yourself.</p>
            <button type="button" disabled={busy} onClick={() => void open()} className={`${RS.primary} mt-1 disabled:opacity-50`}>{busy ? "Opening…" : "Write or resume"}</button>
            {error && <p role="alert" className="m-0 font-bold text-[#b5462d]">{error}</p>}
          </section>
        )}
      </div>
    </div>
  );
}
