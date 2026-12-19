"use client";

/* ------------------------------------------------------------------------------------------------
 * Instagram profile picture options (prototype igmod.js, as updated in v25): the logo, and the logo with the hornbill.
 * Each option is shown big, as a profile header, and at the small sizes people actually see. The pictures are the
 * prototype's own 1080 x 1080 SVGs (brand-pictures.json, extracted from v25.html by script).
 * ---------------------------------------------------------------------------------------------- */
import { useEffect, useRef } from "react";

import pictures from "./brand-pictures.json";
import { PV_BAR, PV_CLOSE, PvTitle, StageLayer } from "./stage-layer";
import { useCompact } from "../../components/compact";

type Key = "A" | "E" | "F" | "G";
const PICS = pictures as Record<Key, { name: string; svg: string }>;
const ORDER: Key[] = ["A", "E", "F", "G"];
const WHY: Record<Key, string[]> = {
  A: ["The real NextScholar mark: the long stroke is where you are now, the short amber one is the next step.", "Calm and premium; clearest when tiny.", "No character, so it says less to a student scrolling past."],
  E: ["The hornbill perched on the long stroke, looking towards the amber next step.", "Logo and bird in one picture, and it tells the brand story: you are here, the next step is right there.", "Still readable at comment size: the shape of the bird and the two strokes."],
  F: ["The same idea with the chick still in its eggshell.", "For the quiet pre-launch: something is hatching.", "Grows into E at launch, so followers see the bird grow up."],
  G: ["E on the sea green of the map.", "Brighter and more playful, stands out in a feed.", "Matches the app more than the brand pages."],
};

function Pic({ k, size }: { k: Key; size: number }) {
  return <span style={{ display: "contents" }} dangerouslySetInnerHTML={{ __html: PICS[k].svg.replace("<svg ", `<svg width="${size}" height="${size}" `) }} />;
}

export function BrandOptions({ onClose }: { onClose: () => void }) {
  const closeBtn = useRef<HTMLButtonElement>(null);
  useEffect(() => { closeBtn.current?.focus({ preventScroll: true }); }, []);
  const cc = useCompact();
  return (
    <StageLayer layer="brandL" label="Instagram profile picture options" z={74}>
      <div className="contents" onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } }}>
        <div className={PV_BAR}>
          {cc ? <b className="mr-auto text-[15px] font-black">Instagram profile picture</b> : <PvTitle title="Instagram profile picture" sub="The logo, and the logo with the hornbill. Instagram shows it as a circle, very small." />}
          <button ref={closeBtn} className={`${PV_CLOSE} ${cc ? "min-h-11" : ""}`} type="button" onClick={onClose}>Close ×</button>
        </div>
        <div className={cc ? "@container grid min-h-0 gap-[14px] overflow-y-auto p-3 @min-[560px]:grid-cols-2" : "grid min-h-0 grid-cols-4 gap-[14px] overflow-y-auto p-4"}>
          {ORDER.map((k) => (
            <section key={k} className="relative flex flex-col gap-[10px] rounded-[20px] border border-[#e4dccb] bg-white p-[14px] [&_ul]:m-0 [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-1 [&_ul]:pl-4 [&_ul]:text-[13px] [&_ul]:leading-[1.4] [&_ul]:text-[#23484a]">
              <span className="absolute left-[14px] top-3 flex h-7 w-7 items-center justify-center rounded-full bg-[#0f3d40] font-black text-[#fffaf0]">{k}</span>
              <b className="min-h-10 px-[22px] text-center text-[15px]">{PICS[k].name}</b>
              <div className="h-[220px] w-[220px] self-center overflow-hidden rounded-full shadow-[0_0_0_1px_#e4dccb] [&_svg]:block"><Pic k={k} size={220} /></div>
              <div className="flex items-center gap-[10px] border-t border-[#eee6d6] pt-[10px] [&_b]:text-[14px] [&_b]:text-[#0f3d40]">
                <div className="h-16 w-16 flex-none overflow-hidden rounded-full [&_svg]:block"><Pic k={k} size={64} /></div>
                <div className="flex flex-col text-[12px] text-[#4e6667]"><b>nextscholar</b><span>[@HANDLE]</span><span className="leading-[1.3] text-[#23484a]">ASEAN Scholarship practice, made by former scholars. Private beta Dec 2026.</span></div>
              </div>
              <div className="flex items-end gap-4 text-[11px] text-[#4e6667] [&_i]:block [&_i]:overflow-hidden [&_i]:rounded-full [&_span]:flex [&_span]:flex-col [&_span]:items-center [&_span]:gap-1 [&_svg]:block">
                <span><i className="bg-[conic-gradient(#f2a93b,#ff9f7a,#1b7f88,#f2a93b)] p-[3px] [&_svg]:rounded-full [&_svg]:border-2 [&_svg]:border-white"><Pic k={k} size={56} /></i>Story</span>
                <span><i><Pic k={k} size={32} /></i>Comment</span>
                <span><i><Pic k={k} size={22} /></i>Tiny</span>
              </div>
              <ul>{WHY[k].map((x) => <li key={x}>{x}</li>)}</ul>
            </section>
          ))}
        </div>
        <p className="m-0 px-4 pb-3 text-[13px] text-[#4e6667]">The full 1080 x 1080 files are in the vault: assets/instagram/. My pick: F now (chick on the logo), growing into E at launch. The earlier hornbill-only options (B, D) are in the vault too.</p>
      </div>
    </StageLayer>
  );
}
