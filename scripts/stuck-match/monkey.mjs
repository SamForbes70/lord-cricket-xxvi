/* global window, localStorage, Worker */
// Usage: [MATCHAWARE=1] [HIGHLIGHTS=1] node scripts/stuck-match/monkey.mjs <dist> [chromium|firefox] [port] [T20,ODI] [games] ["Finish over"|"Next delivery"]
// Plays exhibition matches against the computer through the UI with "Finish over" and reports any stuck state.
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import { serve } from "./serve.mjs";
const require = createRequire(new URL("../../package.json", import.meta.url));
const { chromium, firefox } = require("@playwright/test");
const [, , dist, browserName = "chromium", port = "4315", formats = "T20,ODI", games = "2", button = "Finish over"] = process.argv;
const server = serve({ root: dist }, port);
const type = browserName === "firefox" ? firefox : chromium;
const browser = await type.launch(browserName === "firefox" ? {} : { ...(process.env.LCXXVI_CHROMIUM_EXECUTABLE ? { executablePath: process.env.LCXXVI_CHROMIUM_EXECUTABLE, args: ["--no-sandbox"] } : {}) });
for (const format of formats.split(",")) for (let g = 0; g < Number(games); g++) {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  if (process.env.MATCHAWARE) await ctx.addInitScript(() => localStorage.setItem("lcxxvi-captain-challenge", "match-aware"));
  await ctx.addInitScript(() => {
    const log = (window.__wlog = []);
    const send = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (...a) { const m = a[0]; log.push(">> " + JSON.stringify({ t: m.type, id: m.requestId, rev: m.expectedRevision, cmd: m.command?.kind, team: m.teamId })); if (log.length > 40) log.shift(); return send.apply(this, a); };
    const NativeWorker = window.Worker;
    window.Worker = class extends NativeWorker { constructor(...a) { super(...a); this.addEventListener("message", (e) => { const r = e.data; log.push("<< " + JSON.stringify({ id: r.requestId, rev: r.revision, err: r.error, type: r.type })); if (log.length > 40) log.shift(); }); this.addEventListener("error", (e) => log.push("ERR " + e.message)); } };
  });
  const page = await ctx.newPage();
  page.on("pageerror", e => console.log("PAGEERROR", format, g, e.message));
  await page.goto(`http://127.0.0.1:${port}/#exhibition`);
  await page.getByLabel("Format").selectOption(format);
  await page.getByRole("button", { name: "Confirm XIs and start" }).click();
  await page.locator("#decision").waitFor({ timeout: 30000 });
  const sel = page.locator("#ai-opponent-select");
  const opts = await sel.locator("option").allTextContents();
  await sel.selectOption({ index: g % 2 === 0 ? 2 : 1 });
  if (process.env.HIGHLIGHTS) await page.getByRole("button", { name: /Play captain/ }).click().catch((e) => console.log("no highlights button", String(e).slice(0, 80)));
  let lastRev = "", sameSince = Date.now(), steps = 0, result = "";
  const t0 = Date.now();
  for (;;) {
    const d = page.locator("#decision");
    const phase = await d.getAttribute("data-phase");
    const rev = await d.getAttribute("data-revision");
    if (phase === "COMPLETE") { result = "COMPLETE"; break; }
    if (rev !== lastRev) { lastRev = rev; sameSince = Date.now(); }
    if (Date.now() - sameSince > 45000) {
      const working = await page.locator(".decision .working").textContent().catch(() => "");
      const reason = await page.locator("#advance-reason").textContent().catch(() => "");
      const alerts = await page.getByRole("alert").allTextContents();
      const save = await page.getByTestId("save-status").textContent().catch(() => "");
      const fs = await page.locator("#decision fieldset").first().isDisabled().catch(() => null);
      console.log((await page.evaluate(() => window.__wlog)).join("\n"));
      result = `STUCK phase=${phase} rev=${rev} working=${working} reason=${reason} alerts=${JSON.stringify(alerts)} save=${save} fieldsetDisabled=${fs}`;
      await page.screenshot({ path: join(tmpdir(), `stuck-${format}-${g}.png`) });
      break;
    }
    if (Date.now() - t0 > 20 * 60000) { result = "TIMEOUT"; break; }
    const fsDisabled = await d.locator("fieldset").first().isDisabled().catch(() => true);
    if (fsDisabled) { await page.waitForTimeout(150); continue; }
    try {
      if (phase === "TOSS") await page.getByRole("button", { name: "Call heads" }).click({ timeout: 2000 });
      else if (phase === "AWAITING_INNINGS") await page.getByRole("button", { name: "Bat first" }).click({ timeout: 2000 });
      else if (phase === "AWAITING_BATTER" || phase === "AWAITING_BOWLER" || phase === "AWAITING_FOLLOW_ON") {
        const c = page.locator("button[data-candidate]:enabled").first();
        if (await c.count()) await c.click({ timeout: 2000 }); else await page.waitForTimeout(200);
      } else if (phase === "READY") {
        const b = page.getByRole("button", { name: button, exact: true });
        if (await b.isEnabled()) await b.click({ timeout: 2000 }); else await page.waitForTimeout(200);
      } else await page.waitForTimeout(200);
      steps++;
    } catch { await page.waitForTimeout(200); }
  }
  console.log(`${format} game ${g} ai=${opts[g % 2 === 0 ? 2 : 1]}: ${result} in ${Math.round((Date.now() - t0) / 1000)} s, ${steps} clicks`);
  await ctx.close();
}
await browser.close(); server.close();
