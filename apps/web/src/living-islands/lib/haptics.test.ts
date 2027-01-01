import { afterEach, describe, expect, it, vi } from "vitest";

import { BUZZ, buzz, buzzFor, buzzSupport, hapticsStore, iosVersion, setBuzzSupportForTest, setBuzzTrigger } from "./haptics";
import { playSfx } from "./sfx";

const ANDROID = "Mozilla/5.0 (Linux; Android 14; SM-A156E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const FIREFOX_ANDROID = "Mozilla/5.0 (Android 14; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0";
const IPHONE_18 = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1";
const IPHONE_26_4 = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.4 Mobile/15E148 Safari/604.1";
const IPHONE_26_5 = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5 Mobile/15E148 Safari/604.1";
const IPHONE_17 = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
const MAC_CHROME = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

afterEach(() => { hapticsStore.set(true); setBuzzTrigger(null); setBuzzSupportForTest(null); vi.unstubAllGlobals(); });

describe("which devices can buzz", () => {
  it("Android Chrome can; Firefox for Android can't (it never vibrates)", () => {
    expect(buzzSupport({ ua: ANDROID, touchPoints: 5, coarse: true, vibrate: true })).toBe("yes");
    expect(buzzSupport({ ua: FIREFOX_ANDROID, touchPoints: 5, coarse: true, vibrate: true })).toBe("no-browser");
    expect(buzzSupport({ ua: ANDROID, touchPoints: 5, coarse: true, vibrate: false })).toBe("no-browser");
  });

  it("never an iPhone (Safari has no Vibration API)", () => {
    expect(buzzSupport({ ua: IPHONE_18, touchPoints: 5, coarse: true, vibrate: false })).toBe("no-iphone");
    expect(buzzSupport({ ua: IPHONE_26_4, touchPoints: 5, coarse: true, vibrate: false })).toBe("no-iphone");
    expect(buzzSupport({ ua: IPHONE_26_5, touchPoints: 5, coarse: true, vibrate: false })).toBe("no-iphone");
    expect(buzzSupport({ ua: IPHONE_17, touchPoints: 5, coarse: true, vibrate: false })).toBe("no-iphone");
    expect(iosVersion(IPHONE_26_5)).toBeCloseTo(26.05);
  });

  it("a laptop never does, even Chrome, which has navigator.vibrate", () => {
    expect(buzzSupport({ ua: MAC_CHROME, touchPoints: 0, coarse: false, vibrate: true })).toBe("no-desktop");
  });
});

describe("buzz", () => {
  it("calls vibrate on a phone that can buzz, with the switch on", () => {
    const spy = vi.fn(); setBuzzTrigger(spy); setBuzzSupportForTest("yes");
    buzz("light");
    expect(spy).toHaveBeenCalledWith("light");
  });

  it("respects the off switch", () => {
    const spy = vi.fn(); setBuzzTrigger(spy); setBuzzSupportForTest("yes");
    hapticsStore.set(false);
    buzz("light"); buzzFor("right");
    expect(spy).not.toHaveBeenCalled();
  });

  it("makes no call when the device can't buzz, and is a no-op with no window", () => {
    const spy = vi.fn(); setBuzzTrigger(spy);
    buzz("light"); /* tests have no window: worked out as "no-desktop" */
    for (const s of ["no-desktop", "no-iphone", "no-browser"] as const) { setBuzzSupportForTest(s); buzz("light"); }
    expect(spy).not.toHaveBeenCalled();
  });

  it("buzzes for right answers and reward cards, never for a wrong answer or a hint", () => {
    const spy = vi.fn(); setBuzzTrigger(spy); setBuzzSupportForTest("yes");
    playSfx("wrong"); playSfx("hint"); playSfx("showMe"); playSfx("pop");
    expect(spy).not.toHaveBeenCalled();
    playSfx("right"); /* Sounds are off here: the buzz has its own switch */
    expect(spy).toHaveBeenCalledWith(BUZZ.right);
    expect(BUZZ.wrong).toBeUndefined();
    expect(Object.keys(BUZZ).sort()).toEqual(["badge", "level", "mastered", "right", "streak"]);
  });

  it("vibrates with the pattern for the buzz", () => {
    const vibrate = vi.fn(); vi.stubGlobal("navigator", { vibrate }); setBuzzSupportForTest("yes");
    buzz("success");
    expect(vibrate).toHaveBeenCalledWith([30, 60, 40]);
  });

  it("never throws, even if vibrate does", () => {
    setBuzzTrigger(() => { throw new Error("boom"); }); setBuzzSupportForTest("yes");
    expect(() => buzz("success")).not.toThrow();
  });
});
