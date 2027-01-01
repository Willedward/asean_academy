"use client";

/* A student who starts on their own (no parent account yet): "Ask a parent to set up your account", a link to send
 * on WhatsApp or by email, and "Try a demo" where nothing is saved. Student screen: game look, English only. */
import { useEffect, useState } from "react";

import { ObCard, ObLayer, tw } from "../start/ob-parts";

const PARENT_LINK = "nextscholar.id/join"; // NEW: in the app the link can carry the child's first name

export function ChildAlone({ onClose, onDemo }: { onClose: () => void; onDemo: () => void }) {
  const [say, setSay] = useState<string | null>(null);
  useEffect(() => { if (!say) return; const t = setTimeout(() => setSay(null), 3200); return () => clearTimeout(t); }, [say]);
  return (
    <ObLayer study label="Ask a parent">
      <div className={tw.screen} onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } }}>
        <ObCard side="egg" stage={0} say={say ?? "I can't wait to meet you! A grown-up has to say yes first."}>
          <span className={tw.eye}>Almost there</span>
          <h1 className={tw.h1}>Ask a parent to set up your account</h1>
          <p className={tw.small}>NextScholar needs a parent or guardian to say yes before we save anything about you. It takes them about 3 minutes. Send them this link:</p>
          <div className="flex items-center gap-2.5 rounded-[16px] border-2 border-dashed border-[#e2d5b8] bg-[#fffaf0] px-3.5 py-3">
            <b className="flex-1 text-[17px] font-extrabold text-ns-ink">{PARENT_LINK}</b>
            <button className={tw.qlink} type="button" onClick={() => setSay("Link copied!")}>Copy</button>
          </div>
          <div className={tw.trow}>
            <button className={tw.kb} type="button" onClick={() => setSay("In the real app this opens WhatsApp with the link.")}>Send on WhatsApp</button>
            <button className={tw.kbG} type="button" onClick={() => setSay("In the real app this opens an email with the link.")}>Send by email</button>
          </div>
          <div className="mt-1 flex flex-col items-start gap-1.5 border-t-2 border-dashed border-[#f1e4c6] pt-3">
            <p className="m-0 text-[15px] text-ns-ink">Want to look around first?</p>
            <div className={tw.trow}>
              <button className={tw.kbG} type="button" onClick={onDemo}>Try a demo</button>
              <span className="text-[13px] text-[#4e6667]">Nothing is saved in the demo.</span>
            </div>
          </div>
          <button className={`${tw.ghost} self-start`} type="button" onClick={onClose}>Back</button>
        </ObCard>
      </div>
    </ObLayer>
  );
}
