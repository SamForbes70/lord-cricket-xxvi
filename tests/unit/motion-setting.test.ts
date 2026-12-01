import { afterEach, describe, expect, it, vi } from "vitest";
import {
  REDUCED_MOTION_CLASS,
  REDUCED_MOTION_KEY,
  readReducedMotionSetting,
  reducedMotionClass,
  writeReducedMotionSetting,
} from "../../apps/web/src/motion-setting.js";

/** A minimal in-memory stand-in for the browser's localStorage. */
function memoryStorage(): Storage {
  const values = new Map<string, string>();
  return {
    get length() { return values.size; },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => Array.from(values.keys())[index] ?? null,
    removeItem: (key) => { values.delete(key); },
    setItem: (key, value) => { values.set(key, String(value)); },
  };
}

describe("the Reduced motion setting shared by the career, title, Scenarios, Tournaments and Rain screens", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("keeps the career's stored key and values, so an existing choice carries over", () => {
    vi.stubGlobal("localStorage", memoryStorage());
    expect(REDUCED_MOTION_KEY).toBe("lcxxvi-career-motion");
    expect(readReducedMotionSetting()).toBe(false);
    writeReducedMotionSetting(true);
    expect(localStorage.getItem(REDUCED_MOTION_KEY)).toBe("reduced");
    expect(readReducedMotionSetting()).toBe(true);
    writeReducedMotionSetting(false);
    expect(localStorage.getItem(REDUCED_MOTION_KEY)).toBe("full");
    expect(readReducedMotionSetting()).toBe(false);
  });

  it("gives the class career.css stops motion under, and nothing when the setting is off", () => {
    expect(REDUCED_MOTION_CLASS).toBe("reduced-motion");
    expect(reducedMotionClass(true)).toBe("reduced-motion");
    expect(reducedMotionClass(false)).toBe("");
    vi.stubGlobal("localStorage", memoryStorage());
    localStorage.setItem(REDUCED_MOTION_KEY, "reduced");
    expect(reducedMotionClass()).toBe("reduced-motion");
  });

  it("treats storage that cannot be read as not asked, and a refused write as harmless", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => { throw new Error("denied"); },
      setItem: () => { throw new Error("denied"); },
    });
    expect(readReducedMotionSetting()).toBe(false);
    expect(() => writeReducedMotionSetting(true)).not.toThrow();
  });
});
