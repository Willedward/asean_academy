"use client";

/* Preview only (28 Dec 2026): the two ways the hornbill can move, side by side, so Alvaro can pick.
 *   left   the code hornbill (components/tap-hornbill.tsx): our flat drawing in layers, reacts to every tap, about
 *          the size of the drawing itself plus Motion
 *   right  a 1.5 s clip of the 3D Reels hornbill (Blender, design/onboarding-motion-2026-12-28/tools), for big moments
 *          only (finishing onboarding, a level up). WebM with a see-through background; MP4 on a matched background
 *          for Safari and older phones. Less motion: the clip doesn't play by itself. */
import { useState } from "react";

import { TapHornbill } from "../components/tap-hornbill";
import { assetUrl } from "../lib/assets";

const LINES = ["Hehe!", "Hi again!", "Ready when you are!"];

export function HornbillCompare({ onClose }: { onClose: () => void }) {
  const [reduce] = useState(() => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);
  const [say, setSay] = useState("Tap me!");
  const [n, setN] = useState(0);
  return (
    <div className="fixed inset-0 z-[230] flex items-center justify-center bg-[rgba(10,42,44,.45)] p-4" role="dialog" aria-modal="true" aria-label="Hornbill: code or 3D clip">
      <div className="flex w-full max-w-[860px] flex-col gap-4 rounded-[24px] border border-[#e4e1d8] bg-[#fffaf0] p-5 font-ns text-[#0f3d40]">
        <div className="flex items-center gap-3">
          <b className="mr-auto text-[18px]">Hornbill: code version or 3D clip?</b>
          <button type="button" onClick={onClose} aria-label="Close" className="h-11 w-11 rounded-full bg-ns-dark text-[20px] text-white">×</button>
        </div>
        <div className="grid gap-4 min-[700px]:grid-cols-2">
          <section className="flex flex-col items-center gap-3 rounded-[18px] border border-[#e4e1d8] bg-white p-4">
            <h2 className="m-0 text-[16px] font-extrabold">Code hornbill (tap it)</h2>
            <TapHornbill stage={0} size={190} label="Tap the hornbill" onTap={() => { setSay(LINES[n % LINES.length]!); setN(n + 1); }} />
            <p role="status" className="m-0 rounded-[14px] border border-[#e4e1d8] bg-[#fbfaf7] px-3 py-1.5 text-[15px] font-bold">{say}</p>
            <p className="m-0 text-center text-[13px] text-[#4e6667]">Our own drawing in layers. Blinks, hops, tilts its head, flaps. Works in every place the bird appears. Adds about 3.4 KB of script (Motion mini), no picture files.</p>
          </section>
          <section className="flex flex-col items-center gap-3 rounded-[18px] border border-[#e4e1d8] bg-white p-4">
            <h2 className="m-0 text-[16px] font-extrabold">3D clip (big moments)</h2>
            <video width={220} height={220} autoPlay={!reduce} loop muted playsInline controls={!!reduce} poster={undefined} aria-label="The 3D hornbill hops and cheers">
              <source src={assetUrl("/living-islands/clips/hornbill-cheer.webm")} type='video/webm; codecs="vp9"' />
              <source src={assetUrl("/living-islands/clips/hornbill-cheer-light.mp4")} type="video/mp4" />
            </video>
            <p className="m-0 text-center text-[13px] text-[#4e6667]">The Reels bird, rendered in Blender: 1.5 s, 78 KB WebM (see-through), 36 KB MP4 fallback. Looks richer, but it can only play what was rendered, and it does not react to taps.</p>
          </section>
        </div>
      </div>
    </div>
  );
}
