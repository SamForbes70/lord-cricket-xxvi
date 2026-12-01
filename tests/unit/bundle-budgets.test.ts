import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  BUDGET_VERSION,
  budgetFileFrom,
  budgetFor,
  compareBudgets,
  kindOf,
  measureDist,
  metricsOf,
  stableName,
  type BudgetFile,
} from "../../scripts/bundle-budgets.mjs";

describe("bundle budgets", () => {
  const made: string[] = [];
  afterEach(() => {
    for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
  });

  it("removes only Vite's content hash from files under assets/", () => {
    expect(stableName("assets/main-DNAyIXgh.js")).toBe("assets/main.js");
    expect(stableName("assets/match.worker-C3ZYSoFO.js")).toBe("assets/match.worker.js");
    expect(stableName("assets/barlow-condensed-latin-500-normal-HIEiP5Ov.woff")).toBe("assets/barlow-condensed-latin-500-normal.woff");
    // A hash may itself contain - or _: it is always the last eight characters.
    expect(stableName("assets/reviews-a_b-cdef.js")).toBe("assets/reviews.js");
    // Top-level files carry no hash, even when the name happens to end in eight characters after a hyphen.
    expect(stableName("offline-manifest.json")).toBe("offline-manifest.json");
    expect(stableName("index.html")).toBe("index.html");
  });

  it("sorts files into the groups that are totalled", () => {
    expect(kindOf("assets/match.worker.js")).toBe("worker");
    expect(kindOf("assets/main.js")).toBe("script");
    expect(kindOf("assets/main.css")).toBe("style");
    expect(kindOf("assets/inter-latin-400-normal.woff2")).toBe("font");
    expect(kindOf("assets/aster-quay.webp")).toBe("image");
    expect(kindOf("index.html")).toBe("html");
  });

  it("sets each budget about ten per cent above the baseline, rounded up to a readable step", () => {
    expect(budgetFor("assets/main.js raw", 1_246_489)).toBe(1_380_000);
    expect(budgetFor("assets/main.js gzip", 297_636)).toBe(330_000);
    expect(budgetFor("assets/RainApp.js raw", 10_574)).toBe(12_000);
    expect(budgetFor("index.html raw", 746)).toBe(900);
    expect(budgetFor("total:precache files", 30)).toBe(33);
    expect(budgetFor("total:image files", 1)).toBe(2);
    for (const value of [1, 999, 10_574, 297_636, 1_246_489, 5_169_336]) {
      const budget = budgetFor("x raw", value);
      expect(budget).toBeGreaterThanOrEqual(value * 1.1);
      expect(budget).toBeLessThan(value * 1.1 + 10_000);
    }
  });

  it("passes a build within budget and names the metric and both numbers when one is over", () => {
    const budgets = { "assets/main.js raw": 1_380_000, "assets/main.js gzip": 330_000 };
    expect(compareBudgets({ "assets/main.js raw": 1_380_000, "assets/main.js gzip": 300_000 }, budgets)).toMatchObject({ ok: true, failures: [] });
    const over = compareBudgets({ "assets/main.js raw": 1_400_000, "assets/main.js gzip": 300_000 }, budgets);
    expect(over.ok).toBe(false);
    expect(over.failures).toEqual(["assets/main.js raw: measured 1400000 bytes, budget 1380000 bytes (1.4% over)."]);
  });

  it("fails a new chunk with no budget, and a budget whose chunk has gone", () => {
    const result = compareBudgets({ "assets/new-route.js raw": 5_000 }, { "assets/old-route.js raw": 6_000 });
    expect(result.ok).toBe(false);
    expect(result.failures[0]).toMatch(/^assets\/new-route\.js raw: measured 5000 with no budget/);
    expect(result.failures[1]).toMatch(/^assets\/old-route\.js raw: budgeted but not in the build/);
  });

  it("counts file totals in files, not bytes", () => {
    const result = compareBudgets({ "total:precache files": 34 }, { "total:precache files": 33 });
    expect(result.failures).toEqual(["total:precache files: measured 34 files, budget 33 files (3.0% over)."]);
  });

  it("measures a built distribution, its group totals and the precached offline copy", () => {
    const dist = mkdtempSync(join(tmpdir(), "lcxxvi-budget-"));
    made.push(dist);
    mkdirSync(join(dist, "assets"));
    writeFileSync(join(dist, "index.html"), "<!doctype html>".repeat(10));
    writeFileSync(join(dist, "assets/main-AAAAAAAA.js"), "console.log(1);".repeat(100));
    writeFileSync(join(dist, "assets/match.worker-BBBBBBBB.js"), "postMessage(1);".repeat(100));
    writeFileSync(join(dist, "assets/font-CCCCCCCC.woff2"), Buffer.alloc(64, 7));
    writeFileSync(join(dist, "sw.js"), "self;");
    writeFileSync(
      join(dist, "offline-manifest.json"),
      JSON.stringify({ assets: ["/", "/index.html", "/assets/main-AAAAAAAA.js", "/assets/match.worker-BBBBBBBB.js", "/assets/font-CCCCCCCC.woff2"] }),
    );
    const measurement = measureDist(dist);
    expect(Object.keys(measurement.files).sort()).toEqual([
      "assets/font.woff2",
      "assets/main.js",
      "assets/match.worker.js",
      "index.html",
      "offline-manifest.json",
      "sw.js",
    ]);
    expect(measurement.files["assets/main.js"]!.raw).toBe(1500);
    expect(measurement.files["assets/main.js"]!.gzip).toBeLessThan(100);
    // Fonts are not compressed further, so only their raw size is kept.
    expect(measurement.files["assets/font.woff2"]!.gzip).toBeUndefined();
    expect(measurement.totals["total:worker"]).toMatchObject({ raw: 1500, files: 1 });
    // The precache is the manifest plus every listed asset; "/" and "/index.html" are both fetched. sw.js is not.
    const manifestBytes = measurement.files["offline-manifest.json"]!.raw;
    expect(measurement.totals["total:precache"]).toMatchObject({ files: 6, raw: manifestBytes + 150 + 150 + 1500 + 1500 + 64 });
    const file = budgetFileFrom(measurement, { revision: "abc", measuredOn: "2026-12-01" });
    expect(file.version).toBe(BUDGET_VERSION);
    expect(file.baseline).toEqual(metricsOf(measurement));
    expect(compareBudgets(metricsOf(measurement), file.budgets).ok).toBe(true);
  });

  it("refuses a manifest that lists a file the build does not have", () => {
    const dist = mkdtempSync(join(tmpdir(), "lcxxvi-budget-"));
    made.push(dist);
    writeFileSync(join(dist, "index.html"), "x");
    writeFileSync(join(dist, "offline-manifest.json"), JSON.stringify({ assets: ["/assets/gone-AAAAAAAA.js"] }));
    expect(() => measureDist(dist)).toThrow(/lists \/assets\/gone-AAAAAAAA\.js/);
  });

  it("keeps the committed budget file consistent: every budget at or above its baseline", () => {
    const committed = JSON.parse(readFileSync("docs/BUNDLE_BUDGETS.json", "utf8")) as BudgetFile;
    expect(committed.version).toBe(BUDGET_VERSION);
    expect(committed.revision).toMatch(/^[0-9a-f]{40}$/);
    expect(Object.keys(committed.budgets).sort()).toEqual(Object.keys(committed.baseline).sort());
    for (const [metric, baseline] of Object.entries(committed.baseline)) {
      expect(committed.budgets[metric], metric).toBeGreaterThanOrEqual(baseline);
    }
    expect(committed.firstLoad!.requests).toBeGreaterThanOrEqual(committed.firstLoad!.baseline.requests);
    expect(committed.firstLoad!.bytes).toBeGreaterThanOrEqual(committed.firstLoad!.baseline.bytes);
  });
});
