import { afterEach, describe, expect, it, vi } from "vitest";

import { soundsStore } from "./audio";
import { playSfx, SFX_NAMES, SFX_RECIPES, type SfxName } from "./sfx";

const ALL: SfxName[] = ["right", "wrong", "hint", "showMe", "lesson", "level", "badge", "streak", "mastered", "hatch", "chirp", "sail", "pop"];

/** A tiny stand-in for Web Audio: enough nodes for every recipe, counting oscillators and noise sources. */
function fakeAudio() {
  const count = { osc: 0, noise: 0, freqs: [] as number[] };
  const param = () => ({ value: 0, setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), cancelScheduledValues: vi.fn() });
  const node = () => ({ connect: vi.fn(), disconnect: vi.fn() });
  class FakeContext {
    state = "running"; currentTime = 0; sampleRate = 8000; destination = node();
    resume() { return Promise.resolve(); }
    suspend() { return Promise.resolve(); }
    createGain() { return { ...node(), gain: param(), context: this }; }
    createOscillator() {
      count.osc++;
      const frequency = param();
      frequency.setValueAtTime = vi.fn((f: number) => { count.freqs.push(f); });
      return { ...node(), type: "sine", frequency, start: vi.fn(), stop: vi.fn() };
    }
    createBiquadFilter() { return { ...node(), type: "bandpass", frequency: param(), Q: param() }; }
    createBuffer(_c: number, n: number) { const d = new Float32Array(n); return { getChannelData: () => d }; }
    createBufferSource() { count.noise++; return { ...node(), buffer: null, start: vi.fn(), stop: vi.fn() }; }
  }
  return { FakeContext, count };
}

afterEach(() => { soundsStore.set(false); vi.unstubAllGlobals(); });

describe("sound effects", () => {
  it("has a recipe for every sound, and only those 13", () => {
    expect(SFX_NAMES.sort()).toEqual([...ALL].sort());
    for (const n of ALL) expect(typeof SFX_RECIPES[n]).toBe("function");
  });

  it("is a safe no-op with no window (server render)", () => {
    soundsStore.set(true);
    for (const n of ALL) expect(() => playSfx(n)).not.toThrow();
  });

  it("is a safe no-op when the browser has no AudioContext", () => {
    vi.stubGlobal("window", {});
    vi.stubGlobal("document", { visibilityState: "visible", addEventListener: vi.fn() });
    soundsStore.set(true);
    for (const n of ALL) expect(() => playSfx(n)).not.toThrow();
  });

  it("plays each recipe through Web Audio when Sounds is on, nothing when it is off, and never throws", () => {
    const { FakeContext, count } = fakeAudio();
    vi.stubGlobal("window", { AudioContext: FakeContext, setTimeout });
    vi.stubGlobal("document", { visibilityState: "visible", addEventListener: vi.fn() });
    playSfx("right");
    expect(count.osc).toBe(0); /* Sounds is off to start */
    soundsStore.set(true);
    for (const n of ALL) {
      const before = count.osc + count.noise;
      playSfx(n);
      expect(count.osc + count.noise, n).toBeGreaterThan(before);
    }
  });

  it("keeps 'wrong' to one soft low note", () => {
    const tones: { f: number; vol?: number }[] = [];
    SFX_RECIPES.wrong({ tone: (_t, f, _d, o) => { tones.push({ f, vol: o?.vol }); }, bell: () => tones.push({ f: -1 }), noise: () => tones.push({ f: -2 }) }, 0);
    expect(tones).toHaveLength(1);
    expect(tones[0]!.f).toBeLessThan(400);
    expect(tones[0]!.vol ?? 0.6).toBeLessThanOrEqual(0.4);
  });

  it("stays silent while the tab is hidden", () => {
    const { FakeContext, count } = fakeAudio();
    vi.stubGlobal("window", { AudioContext: FakeContext, setTimeout });
    vi.stubGlobal("document", { visibilityState: "hidden", addEventListener: vi.fn() });
    soundsStore.set(true);
    playSfx("pop");
    expect(count.osc).toBe(0);
  });
});
