/* Small pictures for the Me page: medals (prototype medal()), the subject chip icons (regmod.js SUBJ_TABS), the
 * progress ring (progRing), the checkpoint flag (flagIc) and the rank heads (hbcHead). */
import { HBC, hbcBody, type Stage } from "../../../art/hornbill-art";
import type { Subject } from "../../../types";
import type { MedalIcon, Tier } from "./data";

const MEDAL_ICON: Record<MedalIcon, string> = {
  star: '<path d="M0 -14 L 4 -4.5 L 14 -4 L 6.5 3 L 9 13 L 0 7.5 L -9 13 L -6.5 3 L -14 -4 L -4 -4.5Z"/>',
  bolt: '<path d="M3 -15 L -8 2 L -1 2 L -4 15 L 8 -3 L 1 -3Z"/>',
  flame: '<path d="M0 -15 C 8 -6 10 0 9 5 C 8 12 3 15 0 15 C -6 15 -10 10 -9 4 C -8 -1 -4 -3 -3 -8 C -1 -4 1 -3 2 -2 C 3 -7 1 -11 0 -15Z"/>',
  target: '<circle r="13" fill="none" stroke-width="4"/><circle r="6" fill="none" stroke-width="4"/><circle r="2"/>',
  snow: '<path d="M0 -14 L 0 14 M -12 -7 L 12 7 M -12 7 L 12 -7" fill="none" stroke-width="4" stroke-linecap="round"/>',
  trophy: '<path d="M-9 -12 L 9 -12 L 8 -2 C 7 4 3 6 0 6 C -3 6 -7 4 -8 -2Z M -3 6 L -3 10 L -7 13 L 7 13 L 3 10 L 3 6"/><path d="M-9 -9 C -16 -9 -15 0 -8 0 M 9 -9 C 16 -9 15 0 8 0" fill="none" stroke-width="3"/>',
  boat: '<path d="M-13 4 L 13 4 L 9 11 L -9 11Z M 0 4 L 0 -14 L 10 2 Z"/>',
};
const TIER_FILL: Record<Tier, string> = { gold: "#f2a93b", silver: "#c9d4d3", bronze: "#d9925a" };
const TIER_RING: Record<Tier, string> = { gold: "#b9750f", silver: "#8ea3a1", bronze: "#a8673a" };

/** A round medal. Kept as an SVG string (same art as the prototype); render with dangerouslySetInnerHTML. */
export function medalMarkup(icon: MedalIcon, tier: Tier, earned: boolean): string {
  const col = earned ? TIER_FILL[tier] : "#e8e3d6", ring = earned ? TIER_RING[tier] : "#cfc8b6", ink = earned ? "#0f3d40" : "#a9a395";
  return '<svg viewBox="-34 -34 68 68" aria-hidden="true"><circle r="30" fill="' + ring + '"/><circle r="25" fill="' + col + '" stroke="#0a2a2c" stroke-width="3"/><g fill="' + ink + '" stroke="' + ink + '">' + MEDAL_ICON[icon] + "</g></svg>";
}

const CHIP_ICON: Record<Subject | "all", string> = {
  all: '<g fill="currentColor"><circle cx="6" cy="6" r="3"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="18" r="3"/></g>',
  english: '<path d="M3 5 Q8 3 12 6 Q16 3 21 5 V19 Q16 17 12 20 Q8 17 3 19Z" fill="#fffaf0" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 6 V20" stroke="currentColor" stroke-width="2"/>',
  maths: '<path d="M3 20 L3 5 L18 20Z" fill="#fffaf0" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M7 16 L7 13 L10 16Z" fill="currentColor"/><rect x="14" y="3" width="7" height="12" rx="1" transform="rotate(30 17 9)" fill="#fffaf0" stroke="currentColor" stroke-width="2"/>',
  patterns: '<g fill="currentColor"><rect x="3" y="3" width="5" height="5"/><rect x="10" y="3" width="5" height="5" opacity=".45"/><rect x="17" y="3" width="4" height="5"/><rect x="3" y="10" width="5" height="5" opacity=".45"/><rect x="10" y="10" width="5" height="5"/><rect x="17" y="10" width="4" height="5" opacity=".45"/><rect x="3" y="17" width="5" height="4"/><rect x="10" y="17" width="5" height="4" opacity=".45"/></g><rect x="16.5" y="16.5" width="5" height="5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="2 1.4"/>',
};

export function ChipIcon({ subject, className }: { subject: Subject | "all"; className?: string }) {
  return <svg className={className} viewBox="0 0 24 24" aria-hidden dangerouslySetInnerHTML={{ __html: CHIP_ICON[subject] }} />;
}

/** The subject ring with the percentage in the middle (progRing). */
export function ProgRing({ pct, col, className = "h-[76px] w-[76px] flex-none" }: { pct: number; col: string; className?: string }) {
  const L = 2 * Math.PI * 26;
  return (
    <svg className={className} viewBox="0 0 64 64" aria-hidden>
      <circle cx="32" cy="32" r="26" fill="none" stroke="#f1e4c6" strokeWidth={8} />
      <circle cx="32" cy="32" r="26" fill="none" stroke={col} strokeWidth={8} strokeLinecap="round" strokeDasharray={`${(L * pct).toFixed(1)} ${L.toFixed(1)}`} transform="rotate(-90 32 32)" />
      <text x="32" y="37" textAnchor="middle" fontSize="15" fontWeight="800" fill="#0f3d40">{Math.round(pct * 100)}%</text>
    </svg>
  );
}

export function FlagIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 20 20" aria-hidden>
      <path d="M5 18 L5 3" stroke="#0a2a2c" strokeWidth={2.4} strokeLinecap="round" />
      <path d="M5.5 3.5 L15 6 L5.5 9.5Z" fill="#f2a93b" stroke="#0a2a2c" strokeWidth={1.6} strokeLinejoin="round" />
    </svg>
  );
}

/** The hornbill's head for a growth stage, cropped (hbcHead), for the Ranks list. */
export function HornbillHead({ stage, className }: { stage: Stage; className?: string }) {
  const art = HBC[stage] ?? HBC[0]!;
  return <svg className={className} viewBox={art.crop} aria-hidden dangerouslySetInnerHTML={{ __html: hbcBody(stage, "happy") }} />;
}
