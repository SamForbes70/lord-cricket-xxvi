/* global document, navigator, caches */
// Usage: node scripts/stuck-match/swexp.mjs <older build dist> <newer build dist> [chromium|firefox] [port]
// Experiment: does an updated build reach the player through the offline service worker?
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { createRequire } from "node:module";
const require = createRequire(new URL("../../package.json", import.meta.url));
const { chromium, firefox } = require("@playwright/test");
const [, , distA, distB, browserName = "chromium", port = "4313"] = process.argv;
let root = distA;
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".wav": "audio/wav", ".woff2": "font/woff2", ".png": "image/png" };
const server = createServer(async (req, res) => {
  let p = new URL(req.url, "http://x").pathname; if (p === "/") p = "/index.html";
  try { const body = await readFile(join(root, p)); res.writeHead(200, { "content-type": types[extname(p)] ?? "application/octet-stream", "cache-control": "no-cache" }); res.end(body); }
  catch { res.writeHead(404); res.end(); }
}).listen(Number(port), "127.0.0.1");
const profile = mkdtempSync(join(tmpdir(), "lcx-sw-"));
const type = browserName === "firefox" ? firefox : chromium;
const opts = browserName === "firefox" ? { headless: true } : { headless: true, ...(process.env.LCXXVI_CHROMIUM_EXECUTABLE ? { executablePath: process.env.LCXXVI_CHROMIUM_EXECUTABLE, args: ["--no-sandbox"] } : {}) };
const url = `http://127.0.0.1:${port}/#title`;
async function served(page) {
  return page.evaluate(async () => ({ script: document.querySelector("script[type=module]")?.getAttribute("src"), controlled: Boolean(navigator.serviceWorker.controller),
    waiting: Boolean((await navigator.serviceWorker.getRegistration())?.waiting), caches: await caches.keys() }));
}
let ctx = await type.launchPersistentContext(profile, opts);
let page = await ctx.newPage();
await page.goto(url); await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForTimeout(1500);
await page.reload(); await page.waitForTimeout(1000);
console.log("1 build A installed:", JSON.stringify(await served(page)));
root = distB; // the player installs the new build on the same address
await page.reload(); await page.waitForTimeout(3000);
console.log("2 after update, reload:", JSON.stringify(await served(page)));
await ctx.close();
ctx = await type.launchPersistentContext(profile, opts); page = await ctx.newPage();
await page.goto(url); await page.waitForTimeout(3000);
console.log("3 browser restarted:", JSON.stringify(await served(page)));
await page.reload(); await page.waitForTimeout(2000);
console.log("4 reload again:", JSON.stringify(await served(page)));
await ctx.close(); server.close();
