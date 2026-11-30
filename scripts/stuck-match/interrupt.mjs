/* global document, navigator, caches */
// Usage: node scripts/stuck-match/interrupt.mjs <dist A> <dist B> [chromium|firefox] [port] [T20] ["Finish over"] [ms before closing] [overs first]
// Plays a match on build A, closes the browser in the middle of an advance, then resumes the save on build B.
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import { serve } from "./serve.mjs";
const require = createRequire(new URL("../../package.json", import.meta.url));
const { chromium, firefox } = require("@playwright/test");
const [, , distA, distB, browserName = "chromium", port = "4317", format = "T20", how = "Finish over", closeAfterMs = "60", overs = "3"] = process.argv;
const state = { root: distA };
const server = serve(state, port);
const type = browserName === "firefox" ? firefox : chromium;
const opts = browserName === "firefox" ? { headless: true, viewport: { width: 1366, height: 768 } } : { headless: true, viewport: { width: 1366, height: 768 }, ...(process.env.LCXXVI_CHROMIUM_EXECUTABLE ? { executablePath: process.env.LCXXVI_CHROMIUM_EXECUTABLE, args: ["--no-sandbox"] } : {}) };
const base = `http://127.0.0.1:${port}`;
const profile = mkdtempSync(join(tmpdir(), "lcx-int-"));
async function decide(page) {
  const d = page.locator("#decision");
  for (let i = 0; i < 400; i++) {
    const phase = await d.getAttribute("data-phase");
    if (phase === "READY" || phase === "COMPLETE") return phase;
    if (await d.locator("fieldset").first().isDisabled()) { await page.waitForTimeout(100); continue; }
    if (phase === "TOSS") await page.getByRole("button", { name: "Call heads" }).click().catch(() => {});
    else if (phase === "AWAITING_INNINGS") await page.getByRole("button", { name: "Bat first" }).click().catch(() => {});
    else { const c = page.locator("button[data-candidate]:enabled").first(); if (await c.count()) await c.click().catch(() => {}); else await page.waitForTimeout(100); }
  }
  return "?";
}
let ctx = await type.launchPersistentContext(profile, opts);
let page = await ctx.newPage();
await page.goto(`${base}/#exhibition`);
await page.getByLabel("Format").selectOption(format);
await page.getByRole("button", { name: "Confirm XIs and start" }).click();
await page.locator("#decision").waitFor();
await page.locator("#ai-opponent-select").selectOption({ index: 2 });
for (let o = 0; o < Number(overs); o++) {
  await decide(page);
  const rev = await page.locator("#decision").getAttribute("data-revision");
  await page.getByRole("button", { name: "Finish over", exact: true }).click();
  await page.waitForFunction((r) => document.querySelector("#decision")?.getAttribute("data-revision") !== r && document.querySelector("#decision")?.getAttribute("aria-busy") === "false", rev, { timeout: 60000 }).catch(() => {});
}
await decide(page);
const before = await page.locator("#decision").getAttribute("data-revision");
await page.getByRole("button", { name: how, exact: true }).click();
await page.waitForTimeout(Number(closeAfterMs));
await ctx.close(); // the window goes away in the middle of the advance
state.root = distB;
ctx = await type.launchPersistentContext(profile, opts);
page = await ctx.newPage();
await page.goto(`${base}/#title`);
await page.evaluate(async () => { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) await caches.delete(k); });
await page.goto(`${base}/engineering.html`); await page.goto(`${base}/#title`); await page.reload();
const script = await page.evaluate(() => document.querySelector("script[type=module]")?.getAttribute("src"));
const cont = page.getByRole("link", { name: /Continue/ });
const contText = await cont.first().textContent({ timeout: 10000 }).catch(() => "(no Continue)");
if (await cont.count()) await cont.first().click(); else await page.goto(`${base}/#exhibition`);
await page.locator("#decision").waitFor({ timeout: 30000 }).catch(() => {});
await page.waitForTimeout(3000);
const after = await page.locator("#decision").getAttribute("data-revision").catch(() => null);
let moved = 0, lastErr = "";
for (let k = 0; k < 4; k++) {
  const phase = await decide(page);
  if (phase === "COMPLETE") break;
  const r0 = await page.locator("#decision").getAttribute("data-revision");
  await page.getByRole("button", { name: "Finish over", exact: true }).click({ timeout: 5000 }).catch((e) => { lastErr = String(e).slice(0, 200); });
  await page.waitForTimeout(4000);
  const r1 = await page.locator("#decision").getAttribute("data-revision");
  if (r1 !== r0) moved++;
}
const alerts = await page.getByRole("alert").allTextContents();
const save = await page.getByTestId("save-status").textContent().catch(() => "");
const working = await page.locator(".decision .working").textContent().catch(() => "");
console.log(JSON.stringify({ format, how, closeAfterMs, script, contText, revisionBeforeClose: before, revisionOnResume: after, finishOverPressesThatMoved: moved, alerts, save, working, lastErr }));
await ctx.close(); server.close();
