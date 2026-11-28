/* global document, window, performance, PerformanceObserver */
/**
 * CP13 load measurement (Studio Production Directive 05). Opens routes of a served production build in Chromium with
 * an empty cache (a new browser context for every run) and records:
 *
 *   - navigation timing: response end, DOMContentLoaded and load, from the start of navigation;
 *   - first contentful paint;
 *   - ready: the screen's first usable control, as a player would wait for it (the title's Quick match button, the
 *     exhibition's Confirm XIs and start, the career's first club card, the Tournaments heading);
 *   - what was transferred: scripts, stylesheets and everything, in bytes over the wire (the preview server
 *     compresses with gzip) and decoded.
 *
 *   npm run build
 *   LCXXVI_PREVIEW_PORT=4245 node scripts/ui-preview-server.mjs &
 *   CP13_BASE=http://127.0.0.1:4245 CP13_OUT=docs/pavilion/creative/cp13 node scripts/cp13-load.mjs
 *
 * This is a local Linux container, loopback network and headless Chromium: an observation, not the owner's reference
 * hardware, and it does not stand for a player's machine.
 */
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const BASE = process.env.CP13_BASE ?? "http://127.0.0.1:4245";
const OUT = process.env.CP13_OUT ?? "cp13-out";
const RUNS = Number(process.env.CP13_RUNS ?? 5);
mkdirSync(OUT, { recursive: true });

const ROUTES = [
  ["title", "/", (p) => p.getByRole("button", { name: /Quick match/ }).waitFor({ timeout: 60_000 })],
  ["exhibition", "/#exhibition", (p) => p.waitForFunction(() => [...document.querySelectorAll("button")].some((b) => b.textContent.trim() === "Confirm XIs and start" && !b.disabled), null, { timeout: 60_000 })],
  ["career", "/#career", (p) => p.getByRole("button", { name: /Aster Harbour/i }).first().waitFor({ timeout: 60_000 })],
  ["tournaments", "/#tournaments", (p) => p.getByRole("heading", { level: 2 }).first().waitFor({ timeout: 60_000 })],
];

const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"], ...(process.env.LCXXVI_CHROMIUM_EXECUTABLE ? { executablePath: process.env.LCXXVI_CHROMIUM_EXECUTABLE } : {}) });
const result = { base: BASE, runs: RUNS, startedAt: new Date().toISOString(), browser: browser.version(), routes: {} };
const median = (values) => { const s = [...values].sort((a, b) => a - b); return s.length % 2 ? s[(s.length - 1) / 2] : Math.round((s[s.length / 2 - 1] + s[s.length / 2]) / 2); };

for (const [name, path, ready] of ROUTES) {
  const runs = [];
  for (let n = 0; n < RUNS; n += 1) {
    const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, reducedMotion: "reduce" });
    const page = await context.newPage();
    await page.addInitScript(() => {
      window.__cp13Fcp = null;
      new PerformanceObserver((list) => { for (const e of list.getEntries()) if (e.name === "first-contentful-paint") window.__cp13Fcp = e.startTime; }).observe({ type: "paint", buffered: true });
    });
    await page.goto(BASE + path, { waitUntil: "commit" });
    await ready(page);
    const readyMs = await page.evaluate(() => performance.now());
    await page.waitForLoadState("load");
    await page.waitForTimeout(200);
    const timing = await page.evaluate(() => {
      const nav = performance.getEntriesByType("navigation")[0];
      const resources = performance.getEntriesByType("resource");
      const bytes = (filter) => resources.filter(filter).reduce((sum, r) => sum + (r.encodedBodySize || r.transferSize || 0), 0);
      const decoded = (filter) => resources.filter(filter).reduce((sum, r) => sum + (r.decodedBodySize || 0), 0);
      return {
        responseEnd: Math.round(nav.responseEnd),
        domContentLoaded: Math.round(nav.domContentLoadedEventEnd),
        load: Math.round(nav.loadEventEnd),
        fcp: window.__cp13Fcp === null ? null : Math.round(window.__cp13Fcp),
        scriptBytes: bytes((r) => /\.js(\?|$)/.test(r.name)),
        scriptDecodedBytes: decoded((r) => /\.js(\?|$)/.test(r.name)),
        styleBytes: bytes((r) => /\.css(\?|$)/.test(r.name)),
        allBytes: bytes(() => true) + (nav.encodedBodySize || 0),
        scripts: resources.filter((r) => /\.js(\?|$)/.test(r.name)).map((r) => r.name.split("/").pop()),
      };
    });
    runs.push({ ready: Math.round(readyMs), ...timing });
    await context.close();
  }
  result.routes[name] = {
    runs,
    median: {
      ready: median(runs.map((r) => r.ready)),
      fcp: median(runs.map((r) => r.fcp ?? 0)),
      domContentLoaded: median(runs.map((r) => r.domContentLoaded)),
      load: median(runs.map((r) => r.load)),
    },
    scriptBytes: runs[0].scriptBytes,
    scriptDecodedBytes: runs[0].scriptDecodedBytes,
    styleBytes: runs[0].styleBytes,
    allBytes: runs[0].allBytes,
    scripts: runs[0].scripts,
  };
  console.log(name, JSON.stringify(result.routes[name].median), "script bytes", runs[0].scriptBytes, "decoded", runs[0].scriptDecodedBytes, runs[0].scripts.join(" "));
}
await browser.close();
result.finishedAt = new Date().toISOString();
writeFileSync(join(OUT, process.env.CP13_FILE ?? "cp13-load.json"), JSON.stringify(result, null, 2) + "\n");
