/* global window, document, localStorage, navigator, caches, Buffer */
// Usage: node scripts/stuck-match/owner-story.mjs <alpha dist> <newer dist> [chromium|firefox] [port] [fixture out or ""] [keep|clear]
// The owner's report end to end: a match frozen on the alpha build, the game reopened, a newer build installed.
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import { serve } from "./serve.mjs";
const require = createRequire(new URL("../../package.json", import.meta.url));
const { chromium, firefox } = require("@playwright/test");
const [, , distAlpha, distNew, browserName = "chromium", port = "4318", fixtureOut = "", clearSw = "keep"] = process.argv;
const state = { root: distAlpha };
const server = serve(state, port);
const type = browserName === "firefox" ? firefox : chromium;
const opts = browserName === "firefox" ? { headless: true, viewport: { width: 1366, height: 768 } } : { headless: true, viewport: { width: 1366, height: 768 }, ...(process.env.LCXXVI_CHROMIUM_EXECUTABLE ? { executablePath: process.env.LCXXVI_CHROMIUM_EXECUTABLE, args: ["--no-sandbox"] } : {}) };
const base = `http://127.0.0.1:${port}`;
const profile = mkdtempSync(join(tmpdir(), "lcx-owner-"));
const init = () => {
  localStorage.setItem("lcxxvi-captain-challenge", "match-aware");
  window.__workers = [];
  const NativeWorker = window.Worker;
  window.Worker = class extends NativeWorker { constructor(...a) { super(...a); window.__workers.push(this); } };
};
const rev = (page) => page.locator("#decision").getAttribute("data-revision");
async function frozen(page, seconds) {
  const r0 = await rev(page); await page.waitForTimeout(seconds * 1000);
  const working = await page.locator(".decision .working").textContent().catch(() => "");
  return { revision: r0, unchanged: (await rev(page)) === r0, working, alerts: await page.getByRole("alert").allTextContents(),
    script: await page.evaluate(() => document.querySelector("script[type=module]")?.getAttribute("src")) };
}
async function step(page, button) {
  const d = page.locator("#decision"); const phase = await d.getAttribute("data-phase");
  if (await d.locator("fieldset").first().isDisabled()) return;
  if (phase === "TOSS") await page.getByRole("button", { name: "Call heads" }).click({ timeout: 1000 }).catch(() => {});
  else if (phase === "AWAITING_INNINGS") await page.getByRole("button", { name: "Bat first" }).click({ timeout: 1000 }).catch(() => {});
  else if (phase === "READY") await page.getByRole("button", { name: button, exact: true }).click({ timeout: 1000 }).catch(() => {});
  else { const c = page.locator("button[data-candidate]:enabled").first(); if (await c.count()) await c.click({ timeout: 1000 }).catch(() => {}); }
}
let ctx = await type.launchPersistentContext(profile, opts); await ctx.addInitScript(init);
let page = await ctx.newPage();
let stuck = null;
for (let attempt = 0; attempt < 6 && !stuck; attempt++) {
  await page.goto(`${base}/#exhibition`);
  if (attempt > 0) { await page.getByRole("button", { name: "New exhibition" }).click().catch(() => {}); }
  await page.getByLabel("Format").selectOption("T20");
  await page.getByRole("button", { name: "Confirm XIs and start" }).click();
  await page.locator("#decision").waitFor();
  await page.locator("#ai-opponent-select").selectOption({ index: 2 });
  await page.getByRole("button", { name: /Play captain/ }).click();
  let last = "", since = Date.now();
  for (;;) {
    if ((await page.locator("#decision").getAttribute("data-phase")) === "COMPLETE") break;
    const r = await rev(page); if (r !== last) { last = r; since = Date.now(); }
    if (Date.now() - since > 15000) { stuck = await frozen(page, 1); break; }
    await step(page, "Next delivery"); await page.waitForTimeout(30);
  }
}
console.log("1 frozen on alpha:", JSON.stringify(stuck));
await page.reload(); await page.locator("#decision").waitFor({ timeout: 30000 });
console.log("2 alpha, page reloaded:", JSON.stringify(await frozen(page, 15)));
if (fixtureOut) {
  const bytes = await page.evaluate(async (revision) => {
    const w = window.__workers.at(-1);
    const reply = await new Promise((resolve) => { w.addEventListener("message", (e) => { if (e.data.requestId === "ui-900000001") resolve(e.data); }); w.postMessage({ version: "LC_T20_UI_V2", type: "EXPORT_SAVE", requestId: "ui-900000001", expectedRevision: revision, saveId: null }); });
    return reply.archive ? Array.from(reply.archive) : reply.error;
  }, Number(await rev(page)));
  if (Array.isArray(bytes)) { writeFileSync(fixtureOut, Buffer.from(bytes)); console.log("exported", bytes.length, "bytes to", fixtureOut); } else console.log("export failed", bytes);
}
await ctx.close();
// The player installs the newer build on the same address and starts the game again.
state.root = distNew;
ctx = await type.launchPersistentContext(profile, opts); await ctx.addInitScript(init); page = await ctx.newPage();
await page.goto(`${base}/#title`); await page.waitForTimeout(3000);
if (clearSw === "clear") { await page.evaluate(async () => { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) await caches.delete(k); }); await page.goto(`${base}/engineering.html`); await page.goto(`${base}/#title`); }
await page.reload(); await page.waitForTimeout(2000);
const cont = page.getByRole("link", { name: /Continue match/ });
if (await cont.count()) await cont.click(); else await page.goto(`${base}/#exhibition`);
await page.locator("#decision").waitFor({ timeout: 30000 });
// The same computer opponent as before (a career, scenario or tournament match restores it on its own).
await page.waitForTimeout(2000);
await page.locator("#ai-opponent-select").selectOption({ index: 2 }).catch((e) => console.log("could not select opponent", String(e).slice(0, 100)));
await page.waitForTimeout(3000);
let moved = 0;
for (let k = 0; k < 6; k++) { const r0 = await rev(page); await step(page, "Finish over"); await page.waitForTimeout(3000); if ((await rev(page)) !== r0) moved++; }
console.log(`3 newer build installed (${clearSw} service worker):`, JSON.stringify({ ...(await frozen(page, 1)), finishOverStepsThatMoved: moved }));
const banner = await page.getByTestId("safe-update-banner").textContent().catch(() => "(no banner)");
console.log("3b update banner:", banner);
await ctx.close();
// The player closes the game window and opens it again.
ctx = await type.launchPersistentContext(profile, opts); await ctx.addInitScript(init); page = await ctx.newPage();
await page.goto(`${base}/#title`); await page.waitForTimeout(3000);
const cont4 = page.getByRole("link", { name: /Continue match/ });
if (await cont4.count()) await cont4.click(); else await page.goto(`${base}/#exhibition`);
await page.locator("#decision").waitFor({ timeout: 30000 });
await page.waitForTimeout(2000);
await page.locator("#ai-opponent-select").selectOption({ index: 2 }).catch((e) => console.log("could not select opponent", String(e).slice(0, 100)));
await page.waitForTimeout(3000);
moved = 0;
for (let k = 0; k < 6; k++) { const r0 = await rev(page); await step(page, "Finish over"); await page.waitForTimeout(3000); if ((await rev(page)) !== r0) moved++; }
console.log("4 game window closed and opened again:", JSON.stringify({ ...(await frozen(page, 1)), finishOverStepsThatMoved: moved }));
await ctx.close(); server.close();
