/**
 * Temporary measurement, never merged: how often does Chromium's connect to a server on the same machine fail on hosted
 * Windows, with its random local ports on (the default) and off? usage: node local-ports.mjs on|off <minutes>
 * The server resets each socket once it has been idle for a moment, so no port waits in TIME_WAIT and ports never run out.
 */
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { execSync } from "node:child_process";
const require = createRequire(import.meta.url), { chromium } = require("@playwright/test");
const [arm, minutes] = [process.argv[2], Number(process.argv[3])];
const core = dirname(require.resolve("playwright-core/package.json"));
const own = require(join(core, "lib/server/chromium/chromiumSwitches.js")).chromiumSwitches().find((s) => s.startsWith("--disable-features="));
let connects = 0;
const server = createServer((req, res) => {
  const s = req.socket; clearTimeout(s.idle);
  res.writeHead(200, { "access-control-allow-origin": "*", "cache-control": "no-store", "content-type": "text/html" });
  res.end("<p>ok</p>", () => { s.idle = setTimeout(() => s.resetAndDestroy(), 8); });
});
server.on("connection", (s) => { connects += 1; s.on("error", () => {}); });
await new Promise((ok) => server.listen(0, "0.0.0.0", ok));
const port = server.address().port;
const browser = await chromium.launch({ args: [`${own}${arm === "off" ? ",TcpPortRandomizationWin" : ""}`] });
const version = browser.version(), page = await browser.newPage();
const errors = {};
page.on("requestfailed", (r) => { const e = r.failure()?.errorText ?? "?"; errors[e] = (errors[e] ?? 0) + 1; });
await page.goto(`http://127.0.0.1:${port}/`);
const end = Date.now() + minutes * 60_000;
let asked = 0, failed = 0;
while (Date.now() < end) {
  const r = await page.evaluate(async (port) => {
    let asked = 0, failed = 0;
    const until = performance.now() + 5000;
    await Promise.all(Array.from({ length: 40 }, async (_, n) => {
      while (performance.now() < until) { asked += 1; try { await (await fetch(`http://127.0.0.${1 + (n % 10)}:${port}/x`)).text(); } catch { failed += 1; } await new Promise((ok) => setTimeout(ok, 25)); }
    }));
    return { asked, failed };
  }, port);
  asked += r.asked; failed += r.failed;
}
const states = process.platform === "win32" ? execSync("netstat -an -p tcp").toString().split("\n").filter((l) => l.includes("TIME_WAIT")).length : null;
await browser.close(); server.close();
console.log("PROBE " + JSON.stringify({ arm, version, minutes, asked, failed, connects, errors, timeWaitAtEnd: states }));
process.exit(0);
