import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { spacedProgress } from "../../apps/web/src/tiered/spaced-progress.js";

/** Runs 338 records, `msEach` apart, and returns the counts shown. */
const shownOver = (msEach: number, records = 338) => {
  const shown: number[] = [];
  const report = spacedProgress((done) => shown.push(done));
  for (let n = 1; n <= records; n += 1) { report(n, records); vi.advanceTimersByTime(msEach); }
  return shown;
};

describe("progress through many records", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });
  it("shows the first and the last, and at most two a second between", () => {
    const shown = shownOver(66);
    expect(shown[0]).toBe(1);
    expect(shown.at(-1)).toBe(338);
    expect(shown.length).toBeLessThanOrEqual(Math.ceil((338 * 66) / 500) + 1);
    expect(shown.length).toBeGreaterThan(30);
  });
  it("shows every record when each takes longer than the gap", () => {
    expect(shownOver(600, 5)).toEqual([1, 2, 3, 4, 5]);
  });
  it("shows the last even straight after another", () => {
    expect(shownOver(0, 3)).toEqual([1, 3]);
  });
});
