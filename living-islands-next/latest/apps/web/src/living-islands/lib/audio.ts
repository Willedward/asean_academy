/* Sound for Living Islands: one shared AudioContext, the zoom/switch whoosh, and the looping region music.
 * Music and sound effects have separate switches (Settings); both start off. Turning music on also turns
 * effects on unless the student switched effects off themselves (prototype v25.23). */
import { useSyncExternalStore } from "react";

import { assetUrl, MUSIC_FILES, MUSIC_LOOP } from "./assets";

export type TrackKey = keyof typeof MUSIC_FILES;

let ctx: AudioContext | null = null;
let musicBus: GainNode | null = null;
let fxBus: GainNode | null = null;

export function audioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    musicBus = ctx.createGain(); musicBus.gain.value = 0.28; musicBus.connect(ctx.destination);
    fxBus = ctx.createGain(); fxBus.gain.value = 0.22; fxBus.connect(ctx.destination);
  }
  if (ctx.state === "suspended" && !hidden()) void ctx.resume().catch(() => undefined);
  return ctx;
}

/* ---------- sleep when nothing can be heard (perf P-06) ---------- */
let musicWanted = false, soundsWanted = false, watching = false;
const hidden = () => typeof document !== "undefined" && document.visibilityState === "hidden";

/** Put the AudioContext to sleep while the tab is hidden or both switches are off; wake it when it can be heard again. */
function syncSleep() {
  if (!ctx) return;
  if (hidden() || (!musicWanted && !soundsWanted)) { if (ctx.state === "running") void ctx.suspend().catch(() => undefined); }
  else if (ctx.state === "suspended") void ctx.resume().catch(() => undefined);
}

/** Tell the audio code which switches are on (Settings: music, sounds). Call it whenever either changes. */
export function setAudioSwitches(music: boolean, sounds: boolean) {
  musicWanted = music; soundsWanted = sounds;
  if (!watching && typeof document !== "undefined") { watching = true; document.addEventListener("visibilitychange", syncSleep); }
  syncSleep();
}

/** The effects bus (sound effects and the whoosh go through it), or null before the AudioContext exists. */
export function fxOut(): GainNode | null { return fxBus; }

/** True when sound effects may play right now: the Sounds switch is on and the tab is visible. */
export function soundsOn(): boolean { return soundsWanted && !hidden(); }

/* ---------- the Sounds switch, shared by Settings, the Demo menu and the music button ----------
 * Kept in memory for the preview (like celebrate-store); in the app it is a student setting. Setting it tells the
 * audio code straight away, so a "pop" played right after turning it on is heard. */
const soundSubs = new Set<() => void>();
export const soundsStore = {
  get: () => soundsWanted,
  set(next: boolean) {
    if (next === soundsWanted) return;
    setAudioSwitches(musicWanted, next);
    soundSubs.forEach((f) => f());
  },
  subscribe(f: () => void) { soundSubs.add(f); return () => { soundSubs.delete(f); }; },
};

/** The Sounds switch, for components (Settings, the preview shell). */
export function useSoundsSetting(): boolean {
  return useSyncExternalStore(soundsStore.subscribe, soundsStore.get, soundsStore.get);
}

/* ---------- the Music switch, shared by Settings, the Demo menu and the map's music button ----------
 * The shell turns music on and off (it knows which track to play) and keeps this in step; Settings reads it and asks
 * the shell with the "music:on" / "music:off" target (glitch check 25 Dec: Settings had its own copy). */
const musicSubs = new Set<() => void>();
export const musicStore = {
  get: () => musicWanted,
  set(next: boolean) {
    if (next === musicWanted) return;
    setAudioSwitches(next, soundsWanted);
    musicSubs.forEach((f) => f());
  },
  subscribe(f: () => void) { musicSubs.add(f); return () => { musicSubs.delete(f); }; },
};

/** The Music switch, for components (Settings, the preview shell). */
export function useMusicSetting(): boolean {
  return useSyncExternalStore(musicStore.subscribe, musicStore.get, musicStore.get);
}

/** The wind whoosh used when zooming in and out (and for the cloud switch). Same recipe as the prototype:
 * band-passed noise sweeping up (inward) or down, through a low-pass, plus a soft low air tone underneath. */
export function playWhoosh(inward: boolean) {
  const c = audioContext(); if (!c || !fxBus) return;
  const t = c.currentTime + 0.02, dur = 1.0, n = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < n; i++) { last = last * 0.6 + (Math.random() * 2 - 1) * 0.4; d[i] = last; }
  const src = c.createBufferSource(), f = c.createBiquadFilter(), f2 = c.createBiquadFilter(), g = c.createGain();
  src.buffer = buf; f.type = "bandpass"; f.Q.value = 0.9; f2.type = "lowpass"; f2.frequency.value = 3200;
  f.frequency.setValueAtTime(inward ? 260 : 1900, t); f.frequency.exponentialRampToValueAtTime(inward ? 1900 : 260, t + dur * 0.8);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(inward ? 0.55 : 0.4, t + dur * (inward ? 0.55 : 0.35)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f); f.connect(f2); f2.connect(g); g.connect(fxBus); src.start(t); src.stop(t + dur + 0.05);
  const o = c.createOscillator(), og = c.createGain();
  o.type = "sine"; o.frequency.setValueAtTime(inward ? 110 : 150, t + 0.05); o.frequency.linearRampToValueAtTime(inward ? 160 : 100, t + 0.75);
  og.gain.setValueAtTime(0.0001, t + 0.05); og.gain.linearRampToValueAtTime(0.12, t + 0.35); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);
  o.connect(og); og.connect(fxBus); o.start(t + 0.05); o.stop(t + 0.9);
}

/* ---------- music: looped gaplessly, crossfaded ----------
 * Decoded PCM is big (about 30 MB per track), so only the track that is playing is decoded, plus at most one other
 * (the one fading out, or one preloaded): MAX_BUFFERS. Others are dropped when they stop and decoded again when
 * they come back (perf P-05). */
const MAX_BUFFERS = 2;
const VOL: Record<TrackKey, number> = { english: 0.4, maths: 0.38, patterns: 0.45, village: 0.4, englishZoom: 0.4, patternsZoom: 0.45 };
interface Track { buf?: AudioBuffer; loading?: Promise<AudioBuffer | null>; src?: AudioBufferSourceNode; gain?: GainNode; t0: number; pos: number; level: number }
const tracks: Partial<Record<TrackKey, Track>> = {};

/** Fetch a file's bytes. Inlined files (the preview) are decoded directly, without fetch. */
async function readBytes(url: string): Promise<ArrayBuffer> {
  if (url.startsWith("data:")) {
    const bin = atob(url.slice(url.indexOf(",") + 1)), u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return u.buffer;
  }
  /* a page opened from a file can't fetch the files beside it (the browser blocks it): fail quietly, and setMusic
   * reports it, instead of a console error per track (glitch check 25 Dec) */
  if (typeof location !== "undefined" && location.protocol === "file:" && !/^[a-z]+:/i.test(url)) throw new Error("file page");
  return (await fetch(url)).arrayBuffer();
}

/** Each track's last use, so the least recently used silent buffer is the one dropped. */
let tick = 0;
const used: Partial<Record<TrackKey, number>> = {};
let wanted: TrackKey | null = null;

/** Drop decoded buffers of silent tracks until at most `max` are kept (never the wanted or a playing one). */
function trim(max = MAX_BUFFERS) {
  const held = (Object.keys(tracks) as TrackKey[]).filter((k) => tracks[k]?.buf);
  const spare = held.filter((k) => k !== wanted && !tracks[k]!.src).sort((a, b) => (used[a] ?? 0) - (used[b] ?? 0));
  for (let extra = held.length - max; extra > 0 && spare.length; extra--) {
    /* a source still fading out keeps its own reference until it stops, so this never cuts a fade short */
    const t = tracks[spare.shift()!]!; t.buf = undefined; t.loading = undefined;
  }
}

async function load(k: TrackKey): Promise<AudioBuffer | null> {
  const c = audioContext(); if (!c) return null;
  const t = (tracks[k] ??= { t0: 0, pos: 0, level: 0 });
  used[k] = ++tick;
  if (t.buf) return t.buf;
  if (!t.loading) {
    trim(MAX_BUFFERS - 1); /* make room before decoding */
    t.loading = readBytes(assetUrl(MUSIC_FILES[k]))
      .then((a) => c.decodeAudioData(a))
      .then((b) => { t.buf = b; trim(); return b; })
      .catch(() => { t.loading = undefined; return null; });
  }
  return t.loading;
}

/** Devices with 4 GB of memory or less (navigator.deviceMemory, Chrome) never decode ahead. */
function lowMemory(): boolean {
  const mem = typeof navigator !== "undefined" ? (navigator as Navigator & { deviceMemory?: number }).deviceMemory : undefined;
  return mem !== undefined && mem <= 4;
}

/** Decode one likely next track in the background, if there is room (MAX_BUFFERS) and the device has the memory. */
export function preloadMusic(next: TrackKey) {
  if (lowMemory() || tracks[next]?.buf || tracks[next]?.loading) return;
  const busy = (Object.keys(tracks) as TrackKey[]).filter((k) => tracks[k]?.buf || tracks[k]?.loading);
  if (busy.length >= MAX_BUFFERS) return;
  void load(next);
}

/** Fade to `want` (or to silence with null). Other tracks fade out, stop, and remember where they were.
 *  Resolves to false when the wanted track could not be loaded (for example a preview opened from a file). */
export async function setMusic(want: TrackKey | null, duck = 1): Promise<boolean> {
  const c = audioContext(); if (!c || !musicBus) return false;
  wanted = want;
  if (want && !(await load(want))) return false;
  if (wanted !== want) return true; /* a newer call took over while this track was decoding */
  const now = c.currentTime;
  (Object.keys(MUSIC_FILES) as TrackKey[]).forEach((k) => {
    const t = tracks[k]; if (!t?.buf) return;
    const target = k === want ? VOL[k] * duck : 0;
    if (!t.gain) { t.gain = c.createGain(); t.gain.gain.value = 0.0001; t.gain.connect(musicBus!); }
    if (target > 0 && !t.src) {
      const s = c.createBufferSource(), L = MUSIC_LOOP[k];
      const pad = t.buf.duration > L + 0.02 ? 1105 / t.buf.sampleRate : 0; /* if a browser keeps the MP3 encoder delay */
      s.buffer = t.buf; s.loop = true; s.loopStart = pad; s.loopEnd = Math.min(t.buf.duration, pad + L);
      s.connect(t.gain); s.start(now + 0.05, pad + (t.pos % L)); t.src = s; t.t0 = now + 0.05 - (t.pos % L);
    }
    if (Math.abs(t.level - target) > 0.001) {
      t.gain.gain.cancelScheduledValues(now); t.gain.gain.setValueAtTime(Math.max(0.0001, t.gain.gain.value), now);
      t.gain.gain.linearRampToValueAtTime(Math.max(0.0001, target), now + (target > t.level ? 1.8 : 1.2)); t.level = target;
    }
    if (target === 0 && t.src) {
      const s = t.src; t.src = undefined; t.pos = (now - t.t0) % MUSIC_LOOP[k];
      window.setTimeout(() => { try { s.stop(); s.disconnect(); } catch { /* already stopped */ } trim(); }, 1300);
    }
  });
  return true;
}
