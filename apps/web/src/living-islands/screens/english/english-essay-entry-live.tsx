"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { createEnglishEssayDraft, type EnglishEssayPromptResponse } from "@/lib/api/english";

import { ENGLISH_HOME } from "../../api/english";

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
      router.push(`/islands/english/essays/${encodeURIComponent(draft.draft_id)}`);
    } catch {
      setError("Could not open your draft. Try again.");
      setBusy(false);
    }
  }
  return (
    <div className="absolute inset-0 overflow-y-auto bg-[#fffaf0] px-5 py-6 text-[#0f3d40] sm:px-10">
      <div className="mx-auto flex max-w-[920px] flex-col gap-5">
        <Link href={ENGLISH_HOME} className="w-fit rounded-lg border border-[#0f3d40] px-4 py-2 font-bold">‹ Back to harbour</Link>
        <p className="mb-0 text-sm font-black uppercase tracking-wider text-[#17796f]">English · Extended writing</p>
        <h1 className="m-0 text-3xl font-black sm:text-4xl">Essay practice</h1>
        {!prompt ? <p>There is no essay prompt available yet.</p> : (
          <section className="rounded-2xl border-2 border-[#0f3d40] bg-white p-5">
            <h2 className="m-0 text-2xl font-black">{prompt.title}</h2>
            <p className="whitespace-pre-wrap">{prompt.prompt_text}</p>
            <p className="text-sm font-bold text-[#4e6667]">{prompt.time_limit_minutes} minutes suggested{prompt.word_count_guidance ? ` · About ${prompt.word_count_guidance} words` : ""}</p>
            <p>Your draft saves as you write. When it is ready, hand it in and review it yourself.</p>
            <button type="button" disabled={busy} onClick={() => void open()} className="min-h-11 rounded-xl bg-[#007f77] px-5 py-2 font-black text-white disabled:opacity-50">{busy ? "Opening…" : "Write or resume"}</button>
            {error && <p role="alert" className="font-bold text-[#b5462d]">{error}</p>}
          </section>
        )}
      </div>
    </div>
  );
}
