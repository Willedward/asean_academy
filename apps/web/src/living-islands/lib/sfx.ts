/* Sound effects for Living Islands (approved 6 Nov 2026, A100), ported from the prototype's snd() recipes.
 * Every sound is made in code with Web Audio: nothing recorded, nothing to license, no files to load.
 * Rules from the prototype: quiet and short; "wrong" is one soft low note, never a buzzer; nothing plays while the
 * Sounds switch is off or the tab is hidden. Reduced motion and Lite mode do not mute them (the Sounds switch does).
 * The list of sounds and where each one plays is in ../SOUNDS.md. */
import { audioContext, fxOut, soundsOn } from "./audio";
import { buzzFor } from "./haptics";

export type SfxName = "right" | "wrong" | "hint" | "showMe" | "lesson" | "level" | "badge" | "streak" | "mastered" | "hatch" | "chirp" | "sail" | "pop";

/** The prototype's master gain under the shared effects bus (0.22 x 0.5 there; the bus already gives 0.22). */
const LEVEL = 0.5;

interface ToneOpts { type?: OscillatorType; to?: number; glide?: number; vol?: number; a?: number }
interface NoiseOpts { filter?: BiquadFilterType; f?: number; to?: number; q?: number; vol?: number; a?: number }
export interface Kit { tone(t0: number, f: number, dur: number, o?: ToneOpts): void; bell(t0: number, f: number, dur: number, vol?: number): void; noise(t0: number, dur: number, o?: NoiseOpts): void }

/** sTone, sBell and sNoise from the prototype, writing to `out`. */
function kit(c: BaseAudioContext, out: AudioNode): Kit {
  const tone: Kit["tone"] = (t0, f, dur, o = {}) => {
    const osc = c.createOscillator(), g = c.createGain();
    osc.type = o.type ?? "sine"; osc.frequency.setValueAtTime(f, t0);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t0 + (o.glide ?? dur));
    const v = o.vol ?? 0.6, a = o.a ?? 0.008;
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + a); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(out); osc.start(t0); osc.stop(t0 + dur + 0.05);
  };
  const bell: Kit["bell"] = (t0, f, dur, vol = 0.45) => {
    tone(t0, f, dur, { vol }); tone(t0, f * 2.76, dur * 0.6, { vol: vol * 0.25 }); tone(t0, f * 5.4, dur * 0.3, { vol: vol * 0.08 });
  };
  const noise: Kit["noise"] = (t0, dur, o = {}) => {
    const n = Math.max(1, Math.floor(c.sampleRate * dur)), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = buf; f.type = o.filter ?? "bandpass"; f.frequency.setValueAtTime(o.f ?? 1200, t0);
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t0 + dur);
    f.Q.value = o.q ?? 0.8;
    const v = o.vol ?? 0.3;
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + (o.a ?? 0.02)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(out); src.start(t0); src.stop(t0 + dur + 0.05);
  };
  return { tone, bell, noise };
}

/** One recipe per sound, as in the prototype (prototype names in brackets where they changed). */
export const SFX_RECIPES: Record<SfxName, (k: Kit, t: number) => void> = {
  /* two quick rising notes */
  right: (k, t) => { k.tone(t, 784, 0.16, { type: "triangle", vol: 0.5 }); k.tone(t + 0.09, 1175, 0.26, { type: "triangle", vol: 0.5 }); },
  /* one soft low note, never a buzzer */
  wrong: (k, t) => { k.tone(t, 262, 0.22, { type: "sine", to: 220, vol: 0.4 }); },
  /* (clue) a tiny three-note sparkle */
  hint: (k, t) => { [1319, 1568, 1976].forEach((f, i) => k.tone(t + i * 0.06, f, 0.14, { vol: 0.18 })); },
  /* (give) a soft page turn */
  showMe: (k, t) => { k.noise(t, 0.22, { f: 1800, to: 900, q: 0.6, vol: 0.12 }); },
  /* a short four-note tune */
  lesson: (k, t) => { [523, 659, 784, 1047].forEach((f, i) => k.tone(t + i * 0.1, f, i === 3 ? 0.45 : 0.18, { type: "triangle", vol: 0.42 })); },
  /* a bright rising fanfare */
  level: (k, t) => {
    [392, 523, 659, 784].forEach((f, i) => k.tone(t + i * 0.08, f, 0.2, { type: "triangle", vol: 0.38 }));
    [523, 659, 784].forEach((f) => k.tone(t + 0.36, f, 0.7, { type: "triangle", vol: 0.24 }));
    k.bell(t + 0.36, 1568, 0.8, 0.2);
  },
  /* a shimmer of high notes */
  badge: (k, t) => { [1568, 1760, 2093, 2349, 2637].forEach((f, i) => k.tone(t + i * 0.045, f, 0.3, { vol: 0.14 })); k.bell(t + 0.25, 1047, 0.7, 0.25); },
  /* a warm whoosh with a low note */
  streak: (k, t) => { k.noise(t, 0.5, { f: 300, to: 2400, q: 0.7, vol: 0.18, a: 0.15 }); k.tone(t + 0.15, 196, 0.5, { type: "triangle", vol: 0.3 }); k.tone(t + 0.3, 294, 0.5, { type: "triangle", vol: 0.25 }); },
  /* two bell strikes */
  mastered: (k, t) => { k.bell(t, 880, 0.6, 0.4); k.bell(t + 0.16, 1319, 0.9, 0.4); },
  /* two little cracks, then a chirp */
  hatch: (k, t) => {
    k.noise(t, 0.05, { f: 2500, q: 2, vol: 0.4, a: 0.003 }); k.noise(t + 0.14, 0.05, { f: 3000, q: 2, vol: 0.4, a: 0.003 });
    k.tone(t + 0.32, 1800, 0.12, { to: 2600, vol: 0.25 }); k.tone(t + 0.48, 2000, 0.14, { to: 2900, vol: 0.25 });
  },
  /* two short chirps */
  chirp: (k, t) => { k.tone(t, 2200, 0.08, { to: 3000, vol: 0.18 }); k.tone(t + 0.11, 2400, 0.09, { to: 3200, vol: 0.18 }); },
  /* a soft wave swell */
  sail: (k, t) => { k.noise(t, 1.6, { filter: "lowpass", f: 400, to: 900, q: 0.4, vol: 0.2, a: 0.6 }); },
  /* one soft pop */
  pop: (k, t) => { k.tone(t, 600, 0.09, { to: 900, glide: 0.06, vol: 0.3 }); },
};

export const SFX_NAMES = Object.keys(SFX_RECIPES) as SfxName[];

let level: GainNode | null = null;

/** Play one sound effect. Silent when the Sounds switch is off, the tab is hidden, or there is no Web Audio
 * (server render, old browsers, tests). Never throws. */
export function playSfx(name: SfxName): void {
  /* the phone buzz rides on the same moments (right answers and reward cards only), with its own switch, so it
     still taps when Sounds are off (lib/haptics.ts) */
  buzzFor(name);
  try {
    if (typeof window === "undefined" || !soundsOn()) return;
    const c = audioContext(), bus = fxOut(); if (!c || !bus) return;
    if (!level || level.context !== c) { level = c.createGain(); level.gain.value = LEVEL; level.connect(bus); }
    SFX_RECIPES[name](kit(c, level), c.currentTime + 0.01);
  } catch { /* a sound must never break a screen */ }
}

/** Play a sound after a short pause (the prototype's setTimeout hooks, for example "mastered" 250 ms after a clear). */
export function playSfxLater(name: SfxName, ms: number): void {
  if (typeof window === "undefined") return;
  window.setTimeout(() => playSfx(name), ms);
}
