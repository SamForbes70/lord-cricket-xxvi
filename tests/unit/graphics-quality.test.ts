import { describe, expect, it } from "vitest";
import { sharpness, simpler } from "../../apps/web/src/stadium/quality.js";

describe("graphics quality levels", () => {
  it("draws fewer pixels on low than on high at every tested window size and screen density", () => {
    for (const [w, h] of [[390, 220], [944, 464], [1300, 700], [3200, 1700]] as const) for (const screen of [1, 2, 3]) expect(sharpness("low", w, h, screen)).toBeLessThan(sharpness("high", w, h, screen));
  });
  it("skips a level that would draw the same picture", () => {
    expect(simpler("high", 944, 464, 1)).toBe("low");
    expect(simpler("high", 944, 464, 2)).toBe("medium");
    expect(simpler("medium", 944, 464, 2)).toBe("low");
    expect(simpler("low", 944, 464, 1)).toBe("low");
  });
});
