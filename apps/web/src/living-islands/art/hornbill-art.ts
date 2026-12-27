/* Hornbill growth stages, standing pose. Ported from the Living Islands prototype (v24, "hornbill growth v2").
 * chick (Applicant, Levels 1 to 4), fledgling (Test-taker, 5 to 9), juvenile (Shortlisted, 10 to 14),
 * adult (Interviewee, 15 to 19), scholar (Scholar, 20 and up). 200 x 210 box.
 * Phase 1 keeps the original SVG-string drawing (exact same art); render through <StandingHornbill>.
 * TODO(phase 2): turn the parts into JSX so outfits and moods can be animated per part. */

export type Pt = [number, number];
/** [x, y, radius, iris colour] */
export type Eye = [number, number, number, string];
export type Stage = 0 | 1 | 2 | 3 | 4;
export type StandMood = "happy" | "sleep" | "calm";
export interface StageArt {
  under: string; wing: string; over: string; head: string; bill: string;
  eye: Eye; blush?: boolean; anchor: [number, number, number]; crop: string; shadow: number;
}

const D = "#0a2a2c";

/** Level to growth stage, same thresholds as the prototype. */
export function stageForLevel(level: number): Stage { return level < 5 ? 0 : level < 10 ? 1 : level < 15 ? 2 : level < 20 ? 3 : 4; }

export const STAGE_INFO = [
  { key: "chick", name: "Chick", rank: "Applicant", lv: 1 },
  { key: "fledgling", name: "Fledgling", rank: "Test-taker", lv: 5 },
  { key: "juvenile", name: "Juvenile", rank: "Shortlisted", lv: 10 },
  { key: "adult", name: "Adult", rank: "Interviewee", lv: 15 },
  { key: "scholar", name: "Scholar", rank: "Scholar", lv: 20 },
] as const;

function hbcO(w?: number): string { return ' stroke="' + D + '" stroke-width="' + (w || 5) + '" stroke-linejoin="round" stroke-linecap="round"'; }
function hbcR(n: number): number { return Math.round(n * 10) / 10; }
function hbcP(d: string, f: string, w?: number): string { return '<path d="' + d + '" fill="' + f + '"' + hbcO(w || 4.5) + "/>"; }
function hbcFluff(cx: number, cy: number, rx: number, ry: number, n: number, amp: number): string {
  const p: Pt[] = []; let i: number, s: string;
  for (i = 0; i <= n; i++) { const a = i / n * Math.PI * 2 - Math.PI / 2; p.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); }
  const at = (k: number): Pt => p[k] ?? [0, 0];
  s = "M" + hbcR(at(0)[0]) + " " + hbcR(at(0)[1]);
  for (i = 0; i < n; i++) { const m = (i + 0.5) / n * Math.PI * 2 - Math.PI / 2; s += " Q" + hbcR(cx + (rx + amp) * Math.cos(m)) + " " + hbcR(cy + (ry + amp) * Math.sin(m)) + " " + hbcR(at(i + 1)[0]) + " " + hbcR(at(i + 1)[1]); }
  return s + "Z";
}
function hbcL(a: Pt, b: Pt, t: number): Pt { return [hbcR(a[0] + (b[0] - a[0]) * t), hbcR(a[1] + (b[1] - a[1]) * t)]; }
function hbcTail(b1: Pt, b2: Pt, t1: Pt, t2: Pt, fill: string, band?: [number, number]): string {
  const P = (q: Pt): string => { return q[0] + " " + q[1]; };
  const mid = hbcL(t1, t2, 0.5), dx = mid[0] - (b1[0] + b2[0]) / 2, dy = mid[1] - (b1[1] + b2[1]) / 2, len = Math.sqrt(dx * dx + dy * dy);
  const tip: Pt = [hbcR(mid[0] + dx / len * 16), hbcR(mid[1] + dy / len * 16)];
  let s = '<path d="M' + P(b1) + " L" + P(t1) + " Q" + P(tip) + " " + P(t2) + " L" + P(b2) + ' Z" fill="' + fill + '"/>';
  if (band) s += '<path d="M' + P(hbcL(b1, t1, band[0])) + " L" + P(hbcL(b1, t1, band[1])) + " L" + P(hbcL(b2, t2, band[1])) + " L" + P(hbcL(b2, t2, band[0])) + ' Z" fill="' + D + '"/>';
  return s + '<path d="M' + P(b1) + " L" + P(t1) + " Q" + P(tip) + " " + P(t2) + " L" + P(b2) + '" fill="none"' + hbcO() + "/>";
}
function hbcLegs(x1: number, x2: number, top: number, bot: number): string {
  return '<path d="M' + x1 + " " + top + " L" + (x1 - 2) + " " + bot + " M" + x2 + " " + top + " L" + (x2 + 2) + " " + bot + " M" + (x1 - 9) + " " + (bot + 1) + " L" + (x1 + 5) + " " + (bot + 1) + " M" + (x2 - 4) + " " + (bot + 1) + " L" + (x2 + 10) + " " + (bot + 1) + '" stroke="' + D + '" stroke-width="5" stroke-linecap="round" fill="none"/>';
}
function hbcEyeOpen(e: Eye): string {
  const x = e[0], y = e[1], r = e[2], iris = e[3];
  return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#FBFAF7"/><circle cx="' + (x + 1) + '" cy="' + (y + 0.5) + '" r="' + hbcR(r * 0.68) + '" fill="' + iris + '"/><circle cx="' + hbcR(x + r * 0.17) + '" cy="' + hbcR(y + r * 0.1) + '" r="' + hbcR(r * 0.38) + '" fill="' + D + '"/><circle cx="' + hbcR(x + r * 0.4) + '" cy="' + hbcR(y - r * 0.25) + '" r="' + hbcR(r * 0.2) + '" fill="#fff"/>';
}
function hbcEyeHappy(e: Eye, blush?: boolean): string {
  const x = e[0], y = e[1], r = e[2];
  return '<path d="M' + hbcR(x - r) + " " + hbcR(y + 3) + " Q" + x + " " + hbcR(y - r - 3) + " " + hbcR(x + r) + " " + hbcR(y + 3) + '" stroke="#FBFAF7" stroke-width="5" stroke-linecap="round" fill="none"/>' + (blush ? "" : '<circle cx="' + hbcR(x + 7) + '" cy="' + hbcR(y + 15) + '" r="5" fill="#E98F6B" opacity=".55"/>');
}
function hbcEyeSleep(e: Eye): string { const x = e[0], y = e[1], r = e[2]; return '<path d="M' + hbcR(x - r) + " " + hbcR(y) + " Q" + x + " " + hbcR(y + 7) + " " + hbcR(x + r) + " " + hbcR(y) + '" stroke="#FBFAF7" stroke-width="5" stroke-linecap="round" fill="none"/>'; }
function hbcEye(e: Eye, mood: StandMood, blush?: boolean): string { return mood === "happy" ? hbcEyeHappy(e, blush) : mood === "sleep" ? hbcEyeSleep(e) : hbcEyeOpen(e); }
/* the five stages: under (behind the wing), wing (flaps), over (in front of the wing), head, bill, eye [x, y, r, iris],
   head anchor for outfits [x, y, scale], rail crop, ground shadow */
export const HBC: StageArt[] = [
  { /* chick */
    under: '<path d="M86 184 l-8 11 M86 184 l0 12 M86 184 l8 11 M112 184 l-8 11 M112 184 l0 12 M112 184 l8 11" stroke="#C87A1E" stroke-width="5" stroke-linecap="round" fill="none"/><path d="' + hbcFluff(98, 150, 42, 38, 16, 7) + '" fill="#E7DFCD"' + hbcO() + '/><path d="' + hbcFluff(110, 160, 21, 22, 10, 4) + '" fill="#FFF8EA"/>',
    wing: '<path d="M66 136 Q52 158 64 178 Q80 172 82 152 Q78 138 66 136 Z" fill="#D3C8AF"' + hbcO() + "/>", over: "",
    head: '<path d="' + hbcFluff(108, 104, 34, 31, 14, 5) + '" fill="#E7DFCD"' + hbcO() + '/><path d="M80 92 Q84 62 108 60 Q132 62 136 90 L128 82 L121 92 L114 81 L107 92 L100 81 L93 92 L86 83 Z" fill="#FFFAF0"' + hbcO(4.5) + '/><circle cx="102" cy="70" r="3.5" fill="#1B7F88"/><circle cx="120" cy="72" r="3" fill="#FF9F7A"/><circle cx="129" cy="119" r="6" fill="#E98F6B" opacity=".55"/>',
    bill: hbcP("M139 108 Q152 110 162 112 Q152 119 138 117 Z", "#EDC0A8", 4) + hbcP("M138 98 Q158 100 165 111 Q152 108 139 108 Z", "#F6D6C4", 4),
    eye: [120, 102, 11.5, "#9FB6C2"], blush: true, anchor: [108, 104, 1.26], crop: "64 54 112 112", shadow: 40 },
  { /* fledgling */
    under: hbcLegs(88, 104, 166, 193) + '<path d="M72 148 L58 184 L76 187 L86 154 Z" fill="#61817E"' + hbcO() + '/><ellipse cx="92" cy="130" rx="32" ry="41" fill="#7C9C98"' + hbcO() + '/><path d="' + hbcFluff(104, 140, 17, 25, 10, 3.5) + '" fill="#F3EEE2"/>' + [[78, 112], [86, 100], [72, 128], [96, 106], [80, 150]].map(function (c) { return '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="3" fill="#B9CFCB"/>'; }).join(""),
    wing: '<path d="M64 106 Q54 148 74 172 L80 162 L86 171 L91 154 Q90 122 76 102 Z" fill="#61817E"' + hbcO() + "/>", over: "",
    head: '<circle cx="106" cy="78" r="25" fill="#7C9C98"' + hbcO() + '/><path d="M99 56 Q94 42 106 38 Q104 48 110 54 Z" fill="#7C9C98"' + hbcO(4.5) + '/><circle cx="96" cy="72" r="2.6" fill="#B9CFCB"/><circle cx="102" cy="92" r="2.6" fill="#B9CFCB"/>',
    bill: hbcP("M128 86 Q150 88 162 94 Q148 96 127 93 Z", "#E5D6B0", 4) + hbcP("M126 70 Q154 70 170 92 Q152 86 128 86 Z", "#F4E9CC", 4) + hbcP("M122 71 Q132 67 141.7 72 Q138 64 131 63 Q125 64 122 71 Z", "#F4E9CC", 3.5),
    eye: [115, 74, 9, "#9FB6C2"], anchor: [106, 78, 0.93], crop: "70 34 112 112", shadow: 34 },
  { /* juvenile */
    under: hbcLegs(88, 104, 160, 193) + hbcTail([66, 138], [80, 154], [34, 168], [42, 184], "#FBFAF7") + '<ellipse cx="90" cy="120" rx="33" ry="45" fill="#2E6366"' + hbcO() + '/><ellipse cx="103" cy="130" rx="19" ry="29" fill="#FBFAF7"/>',
    wing: '<path d="M62 96 Q50 144 70 174 L78 162 L85 172 L91 152 Q91 116 75 92 Z" fill="#24524F"' + hbcO() + '/><path d="M64 120 Q75 126 86 120 M66 138 Q77 144 88 138" stroke="#5C9592" stroke-width="3" fill="none" stroke-linecap="round"/>', over: "",
    head: '<circle cx="106" cy="62" r="26" fill="#2E6366"' + hbcO() + "/>",
    bill: hbcP("M130 74 Q160 78 176 95 Q156 87 128 85 Z", "#E3CF97") + hbcP("M128 52 Q164 54 184 96 Q162 76 130 74 Z", "#F3E3B4") + hbcP("M121 53 Q138 50 151 58 Q155 50 150 43 Q134 39 121 53 Z", "#F7EDCF", 4),
    eye: [114, 58, 9, "#9FB6C2"], anchor: [106, 62, 0.96], crop: "74 22 118 118", shadow: 36 },
  { /* adult */
    under: hbcLegs(90, 106, 158, 193) + hbcTail([64, 132], [80, 152], [18, 160], [26, 186], "#FBFAF7", [0.42, 0.68]) + '<ellipse cx="90" cy="116" rx="36" ry="46" fill="#0F3D40"' + hbcO() + '/><ellipse cx="103" cy="126" rx="20" ry="30" fill="#FBFAF7"/>',
    wing: '<path d="M66 104 Q30 86 30 46 Q56 68 84 100 Z" fill="#1B5357"' + hbcO() + "/>",
    over: '<path d="M94 156 L90 166 M106 156 L108 166" stroke="' + D + '" stroke-width="5" stroke-linecap="round"/>',
    head: '<circle cx="106" cy="60" r="27" fill="#0F3D40"' + hbcO() + "/>",
    bill: hbcP("M130 72 Q166 76 182 95 Q160 86 128 84 Z", "#E5BE5E") + hbcP("M128 50 Q168 52 190 96 Q166 74 130 72 Z", "#F2D27A") + '<path d="M129 51 Q138 50 142 51 Q139 62 142 72 Q135 72 130 72 Z" fill="#E39A3B"/><path d="M128 50 Q168 52 190 96 Q166 74 130 72 Z" fill="none"' + hbcO(4.5) + "/>" +
      hbcP("M121 50 Q142 47 160 60 Q172 50 176 30 Q164 25 150 31 Q134 37 121 50 Z", "#EE8A3A") + '<path d="M131 43 Q146 36 158 38" stroke="#F6C557" stroke-width="4" fill="none" stroke-linecap="round"/>',
    eye: [114, 56, 9, "#D9533A"], anchor: [106, 60, 1], crop: "72 16 122 122", shadow: 42 },
  { /* scholar */
    under: '<circle cx="104" cy="98" r="96" fill="#F2A93B" opacity=".2"/><circle cx="104" cy="98" r="78" fill="#F2A93B" opacity=".14"/>' + hbcLegs(92, 108, 156, 194) + hbcTail([64, 128], [82, 150], [8, 150], [14, 184], "#FBFAF7", [0.4, 0.66]),
    wing: '<path d="M84 96 Q40 86 12 26 L30 34 L26 18 L46 32 L46 18 L62 40 Q72 70 90 88 Z" fill="#1B5357"' + hbcO() + '/><path d="M12 26 L30 34 L26 18 L46 32 L46 18 L62 40" stroke="#F2A93B" stroke-width="4" fill="none" stroke-linejoin="round" stroke-linecap="round"/>',
    over: '<ellipse cx="92" cy="112" rx="38" ry="48" fill="#0F3D40"' + hbcO() + '/><ellipse cx="106" cy="122" rx="21" ry="32" fill="#FBFAF7"/><path d="M96 154 L92 164 M110 154 L112 164" stroke="' + D + '" stroke-width="5" stroke-linecap="round"/>',
    head: '<circle cx="108" cy="54" r="28" fill="#0F3D40"' + hbcO() + "/>",
    bill: hbcP("M132 70 Q170 74 188 96 Q166 84 130 82 Z", "#E5BE5E") + hbcP("M130 46 Q174 48 198 98 Q172 72 132 70 Z", "#F2D27A") + '<path d="M131 47 Q140 46 144 47 Q141 58 144 70 Q137 70 132 70 Z" fill="#E39A3B"/><path d="M130 46 Q174 48 198 98 Q172 72 132 70 Z" fill="none"' + hbcO(4.5) + "/>" +
      '<path d="M122 44 Q144 42 162 56 Q186 42 184 8 Q172 2 166 10 Q168 28 152 30 Q134 32 122 44 Z" fill="#F6C557"/><path d="M146 31 Q160 30 166 10 Q172 2 184 8 Q186 42 162 56 Q158 42 146 35 Z" fill="#E2552F"/><path d="M122 44 Q127 36 136 32 Q131 39 130 45 Z" fill="' + D + '"/>' +
      '<path d="M122 44 Q144 42 162 56 Q186 42 184 8 Q172 2 166 10 Q168 28 152 30 Q134 32 122 44 Z" fill="none"' + hbcO(4.5) + '/><path d="M125 45 Q145 43 161 55" stroke="' + D + '" stroke-width="4" fill="none" stroke-linecap="round"/>',
    eye: [116, 50, 9.5, "#D9533A"], anchor: [108, 54, 1.04], crop: "70 -2 132 132", shadow: 46 }
];
function art(st: Stage): StageArt { return HBC[st] ?? (HBC[3] as StageArt); }
export function hbcShadow(st: Stage): string { return '<ellipse cx="100" cy="199" rx="' + art(st).shadow + '" ry="7" fill="' + D + '" opacity=".15"/>'; }
export function hbcFit(st: Stage, inner: string): string { const a = art(st).anchor; return '<g transform="translate(' + a[0] + " " + a[1] + ") scale(" + a[2] + ') translate(-106 -64)">' + inner + "</g>"; }
export function hbcBody(st: Stage, mood: StandMood): string { const h = art(st); return h.under + h.wing + h.over + h.head + h.bill + hbcEye(h.eye, mood, h.blush); }

/** The same bird split into layers that can move on their own (tap-hornbill.tsx): body (legs, tail, belly), wing,
 *  front (anything drawn over the wing), head (head, bill, eye). Joined in this order they draw exactly hbcBody. */
export function hornbillParts(st: Stage, mood: StandMood): { shadow: string; body: string; wing: string; front: string; head: string; eye: string } {
  const h = art(st);
  return { shadow: hbcShadow(st), body: h.under, wing: h.wing, front: h.over, head: h.head + h.bill, eye: hbcEye(h.eye, mood, h.blush) };
}

/** The whole standing bird for a stage, in its 200 x 210 box (no outer <svg>). */
export function standingHornbillMarkup(st: Stage, mood: StandMood = "calm"): string { return hbcShadow(st) + '<g class="li-bob">' + hbcBody(st, mood) + "</g>"; }
