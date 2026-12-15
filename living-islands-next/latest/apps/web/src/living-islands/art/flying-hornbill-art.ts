/* The flying hornbill, one drawing per growth stage (prototype v25.6). 210 x 130 box, facing right.
 * Classes used by the flight CSS: hfall, hfbody, hfwing hffar / hfnear, hflegs (legs down), hftuck (legs tucked), hfchick.
 * Phase 1 keeps the original SVG-string drawing; render through <FlyingHornbill>. */
import type { Stage } from "./hornbill-art";

export interface FlyArt {
  body: string; wing: string; far: string; belly: string; tail: string | null; band: string | null; up: string; lo: string;
  stripe: string | null; scale: number; chick?: boolean; glow?: boolean; casque?: [string, string][]; billEnd?: number;
}

export const HBF: FlyArt[] = [
  { body: "#E7DFCD", wing: "#D3C8AF", far: "#C7BB9F", belly: "#FFF8EA", tail: null, band: null, up: "#F6D6C4", lo: "#EDC0A8", stripe: null, scale: 0.78, chick: true },
  { body: "#7C9C98", wing: "#61817E", far: "#557572", belly: "#F3EEE2", tail: "#61817E", band: null, up: "#F4E9CC", lo: "#E5D6B0", stripe: "#B9CFCB", scale: 0.88,
    casque: [["M145 49 Q152 42 161 48 Q154 50 148 54 Z", "#F4E9CC"]], billEnd: 186 },
  { body: "#2E6366", wing: "#24524F", far: "#1E4744", belly: "#FBFAF7", tail: "#FBFAF7", band: null, up: "#F3E3B4", lo: "#E3CF97", stripe: "#5C9592", scale: 0.95,
    casque: [["M143 47 C 152 38 166 37 175 45 C 164 45 154 48 148 53 Z", "#F7EDCF"]], billEnd: 198 },
  { body: "#0F3D40", wing: "#1B5357", far: "#123E41", belly: "#FBFAF7", tail: "#FBFAF7", band: "#0a2a2c", up: "#F2D27A", lo: "#E5BE5E", stripe: "#FBFAF7", scale: 1,
    casque: [["M143 46 C 154 36 170 34 180 22 C 186 32 180 44 166 46 C 158 46 152 48 148 52 Z", "#EE8A3A"]], billEnd: 204 },
  { body: "#0F3D40", wing: "#1B5357", far: "#123E41", belly: "#FBFAF7", tail: "#FBFAF7", band: "#0a2a2c", up: "#F2D27A", lo: "#E5BE5E", stripe: "#F2A93B", scale: 1.04, glow: true,
    casque: [["M142 46 C 156 30 176 28 186 8 C 194 18 190 38 172 46 C 160 46 152 48 148 52 Z", "#F6C557"], ["M168 32 C 178 26 184 16 186 8 C 194 18 190 38 172 46 C 170 40 169 36 168 32 Z", "#E2552F"]], billEnd: 204 }
];
export function flyingHornbillMarkup(st: Stage): string {
  const h: FlyArt = HBF[Math.max(0, Math.min(4, st))] ?? (HBF[3] as FlyArt), k = "#0a2a2c", cream = "#FBFAF7", feet = "#C87A1E";
  const wing = (cls: string, fill: string): string => {
    if (h.chick) return '<g class="' + cls + '"><path d="M96 70 C 90 54 80 46 68 46 C 66 56 72 66 80 70 C 76 72 74 76 76 80 C 84 80 92 76 96 74 Z" fill="' + fill + '" stroke="' + k + '" stroke-width="3" stroke-linejoin="round"/></g>';
    return '<g class="' + cls + '"><path d="M96 66 C 84 34 70 14 46 6 C 40 18 44 30 52 38 C 40 36 32 40 28 46 C 40 52 52 56 64 60 C 58 64 54 70 54 76 C 68 74 82 72 96 70 Z" fill="' + fill + '" stroke="' + k + '" stroke-width="3" stroke-linejoin="round"/>' +
      (h.stripe ? '<path d="M56 16 C 50 24 50 32 56 38 M44 32 C 38 38 38 44 42 48 M60 58 C 56 64 56 70 58 74" stroke="' + h.stripe + '" stroke-width="4.5" stroke-linecap="round" fill="none" opacity=".95"/>' : "") +
      (h.glow ? '<path d="M46 6 L 52 12 M28 46 L 36 46 M54 76 L 58 70" stroke="#F2A93B" stroke-width="5" stroke-linecap="round"/>' : "") + "</g>";
  };
  let body = "";
  if (h.chick) {
    const fluff = (cx: number, cy: number, rx: number, ry: number, n: number, amp: number): string => { let d = "", i: number; for (i = 0; i <= n; i++) { const t = i / n * Math.PI * 2; const x = cx + (rx + (i % 2 ? amp : 0)) * Math.cos(t), y = cy + (ry + (i % 2 ? amp : 0)) * Math.sin(t); d += (i ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1); } return d + "Z"; };
    body = '<g class="hflegs" style="display:inline"><path d="M84 92 L 82 110 M98 92 L 99 110" stroke="' + feet + '" stroke-width="4.5" stroke-linecap="round"/><path d="M76 111 L 82 110 L 87 113 M93 112 L 99 110 L 105 113" stroke="' + feet + '" stroke-width="3.2" stroke-linecap="round" fill="none"/></g>' +
      '<path d="' + fluff(92, 74, 34, 26, 22, 4) + '" fill="' + h.body + '" stroke="' + k + '" stroke-width="3" stroke-linejoin="round"/><ellipse cx="96" cy="82" rx="18" ry="11" fill="' + h.belly + '"/>' +
      '<path d="' + fluff(128, 58, 21, 19, 18, 3) + '" fill="' + h.body + '" stroke="' + k + '" stroke-width="3" stroke-linejoin="round"/>' +
      '<path d="M110 50 Q 114 32 128 31 Q 142 32 146 48 L 141 44 L 137 50 L 132 43 L 127 50 L 122 43 L 117 50 L 113 44 Z" fill="#FFFAF0" stroke="' + k + '" stroke-width="2.6" stroke-linejoin="round"/>' +
      '<path d="M146 56 Q 158 56 166 62 Q 156 64 146 63 Z" fill="' + h.up + '" stroke="' + k + '" stroke-width="2.4" stroke-linejoin="round"/><path d="M146 63 Q 156 64 164 65 Q 156 70 146 68 Z" fill="' + h.lo + '" stroke="' + k + '" stroke-width="2.4" stroke-linejoin="round"/>' +
      '<path d="M126 56 Q 133 49 140 56" stroke="' + cream + '" stroke-width="4" stroke-linecap="round" fill="none"/><circle cx="138" cy="65" r="4.5" fill="#E98F6B" opacity=".55"/>';
  } else {
    const be = h.billEnd ?? 204;
    body = (h.tail ? '<path d="M50 72 L 14 62 L 10 72 L 14 82 L 50 80 Z" fill="' + h.tail + '" stroke="' + k + '" stroke-width="3" stroke-linejoin="round"/>' + (h.band ? '<path d="M24 64 L 36 67 L 36 78 L 24 81 Z" fill="' + h.band + '"/>' : "") : '<path d="M52 72 L 28 66 L 26 74 L 52 80 Z" fill="' + h.wing + '" stroke="' + k + '" stroke-width="3" stroke-linejoin="round"/>') +
      '<path class="hftuck" d="M56 84 L 60 96 M64 84 L 70 95" stroke="' + feet + '" stroke-width="4" stroke-linecap="round"/>' +
      '<g class="hflegs"><path d="M78 88 L 74 112 M92 88 L 92 113" stroke="' + feet + '" stroke-width="4.5" stroke-linecap="round"/><path d="M66 114 L 74 112 L 80 116 M86 115 L 92 113 L 99 116" stroke="' + feet + '" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/></g>' +
      '<ellipse cx="88" cy="74" rx="44" ry="21" transform="rotate(-6 88 74)" fill="' + h.body + '" stroke="' + k + '" stroke-width="3"/>' +
      '<path d="M60 86 Q 88 98 118 82" fill="none" stroke="' + h.belly + '" stroke-width="6" stroke-linecap="round" opacity=".8"/>' +
      (st === 1 ? [[70, 66], [84, 62], [98, 70], [76, 78]].map((c) => { return '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="2.6" fill="#B9CFCB"/>'; }).join("") : "") +
      '<circle cx="134" cy="58" r="20" fill="' + h.body + '" stroke="' + k + '" stroke-width="3"/>' +
      '<path d="M148 58 C 166 56 ' + (be - 20) + " 64 " + (be - 2) + " 80 C " + (be - 20) + ' 74 166 70 150 70 Z" fill="' + h.lo + '" stroke="' + k + '" stroke-width="2.6" stroke-linejoin="round"/>' +
      '<path d="M147 50 C 168 46 ' + (be - 14) + " 56 " + be + " 76 C " + (be - 18) + ' 64 166 60 149 62 Z" fill="' + h.up + '" stroke="' + k + '" stroke-width="2.6" stroke-linejoin="round"/>' +
      (h.casque ?? []).map((c) => { return '<path d="' + c[0] + '" fill="' + c[1] + '" stroke="' + k + '" stroke-width="2.4" stroke-linejoin="round"/>'; }).join("") +
      '<path d="M128 56 Q136 48 144 56" stroke="' + cream + '" stroke-width="4.5" stroke-linecap="round" fill="none"/><circle cx="140" cy="66" r="4.5" fill="#E98F6B" opacity=".55"/>';
  }
  const sc = h.scale;
  return '<svg viewBox="0 0 210 130" aria-hidden="true">' + (h.glow ? '<ellipse cx="100" cy="66" rx="98" ry="58" fill="#F2A93B" opacity=".16"/>' : "") +
    '<g class="hfall' + (h.chick ? " hfchick" : "") + '" transform="translate(105 65) scale(' + sc + ') translate(-105 -65)">' +
    wing("hfwing hffar", h.far) + '<g class="hfbody">' + body + "</g>" + wing("hfwing hfnear", h.wing) + "</g></svg>";
}
