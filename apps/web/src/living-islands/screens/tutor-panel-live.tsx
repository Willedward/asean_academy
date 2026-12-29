"use client";
/* The AI tutor beside a practice question, on the real tutor API (port slice 9), in the look of tutor-panel.tsx (the
 * preview's scripted version). Practice and lesson pages only: checkpoints, checks and mocks never render it. Replies
 * are drawn by the `content` renderer the route passes in (components/tutor-content.tsx), never as HTML strings.
 * `place="lesson"` is "Ask about this lesson": lesson starters and wording. */
import { useEffect, useRef, useState, type ReactNode } from "react";

import { Sheet } from "../components/sheet";
import type { LiveTutorBlock, LiveTutorView } from "../api/tutor-live";
import { ANIM, cx, kb, useCompact, usePaper } from "./learn-ui";

const STARTERS = ["What is the question asking?", "Give me a hint", "Why is my answer wrong?"];
export const LESSON_STARTERS = ["Explain this part another way", "Give me another example", "Why does this step work?"];

export function LiveTutorPanel({ tutor, content, onClose, place = "question" }: { tutor: LiveTutorView; content: (blocks: LiveTutorBlock[]) => ReactNode; onClose: () => void; place?: "question" | "lesson" }) {
  const lesson = place === "lesson";
  const P = usePaper(), compact = useCompact();
  const [draft, setDraft] = useState("");
  const log = useRef<HTMLDivElement>(null);
  const count = tutor.messages.length;
  useEffect(() => { const el = log.current; if (el) el.scrollTop = el.scrollHeight; }, [count, tutor.busy]);
  const blocked = tutor.busy || Boolean(tutor.notice?.blocksSending);
  const send = (text: string) => { if (blocked || !text.trim()) return; setDraft(""); tutor.send(text); };
  const chips = count ? tutor.suggestions : lesson ? LESSON_STARTERS : STARTERS;

  const panel = (
    <aside className={cx(P.chat, ANIM.rise, compact ? "w-full" : "w-[480px]")} aria-label="AI tutor"
      onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } }}>
      <div className={P.chatHead}>
        <div className={cx(P.chatFace, "flex items-center justify-center text-[13px] font-black text-[#1b7f88]")} aria-hidden>AI</div>
        <div className="min-w-0 flex-1"><b>AI tutor</b><div className="text-[12px] text-[#4e6667]">It can make mistakes. Your answers are always marked by the checker.</div></div>
        <button type="button" aria-label="Close the tutor" className="h-11 w-11 flex-none cursor-pointer rounded-full border-2 border-[#e8dcc3] bg-white text-[20px] font-black" onClick={onClose}>×</button>
      </div>
      <div className={P.chatLog} ref={log} role="log" aria-live="polite">
        <div className={P.bub("t")}>{lesson ? "Hi! Ask me about this lesson. I'll explain any part in another way, or give you another example." : "Hi! Ask me about this question. I'll help you work it out, one step at a time."}</div>
        {tutor.messages.map((m) => (
          <div key={m.id} className={P.bub(m.from === "student" ? "s" : "t")}>{content(m.blocks)}{m.failed && <small className="block text-[#9a3a24]">Not sent</small>}</div>
        ))}
        {tutor.busy && <div className={P.bub("t")}>Thinking…</div>}
        {tutor.nextStep && !tutor.busy && <p className="m-0 text-[13px] text-[#4e6667]">Next: {tutor.nextStep}</p>}
        {tutor.notice && (
          <div role="alert" className="rounded-[12px] border-2 border-[#f2a93b] bg-[#fdf0d5] px-3 py-2 text-[14px]">
            <b className="block">{tutor.notice.title}</b>{tutor.notice.body}
            {tutor.notice.retry && <button type="button" className="mt-1 block min-h-[44px] cursor-pointer font-black underline" disabled={tutor.busy} onClick={tutor.retry}>Try again</button>}
          </div>
        )}
      </div>
      {!blocked && chips.length > 0 && <div className={P.chips}>{chips.map((c) => <button key={c} type="button" className={P.chipBtn} onClick={() => send(c)}>{c}</button>)}</div>}
      <form className="flex items-end gap-2 border-t-2 border-[#f3ead6] p-3" onSubmit={(e) => { e.preventDefault(); send(draft); }}>
        <textarea aria-label="Message the tutor" rows={2} maxLength={tutor.maxLength} value={draft} placeholder={lesson ? "Ask about this lesson" : "Ask about this question"} disabled={Boolean(tutor.notice?.blocksSending)}
          className="min-w-0 flex-1 resize-none rounded-[12px] border-2 border-[#d6d2c6] bg-white px-3 py-2 text-[16px] font-semibold focus-visible:outline-3 focus-visible:outline-[#f2a93b]"
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(draft); } }} />
        <button type="submit" className={kb("", true)} disabled={blocked || !draft.trim()}>Send</button>
      </form>
    </aside>
  );
  if (!compact) return panel;
  return (
    <Sheet label="AI tutor" onClose={onClose} backdropClassName="absolute inset-0 z-[60] flex flex-col justify-end bg-[rgba(10,42,44,.35)]"
      className="mx-auto h-[80%] w-full max-w-[760px]">{panel}</Sheet>
  );
}
