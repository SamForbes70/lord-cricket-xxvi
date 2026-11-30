/**
 * Replays the hosted Windows Firefox career stall on Linux (docs/pavilion/FIREFOX_CAREER_BOOT_STALL.md).
 *
 * One Firefox, as in a Playwright test worker: a context creates a career and is closed (Playwright's Firefox then
 * deletes that context's site data), and a new context opens `#career` at once. With slowfs.so preloaded, every file
 * deletion under the profile's storage folder takes SLOWFS_UNLINK_MS, standing in for slow deletions on the hosted
 * Windows runner. Prints how long the new context took to show the club buttons and its first local storage read.
 *
 *   gcc -shared -fPIC -O2 -o /tmp/slowfs.so scripts/firefox-boot-stall/slowfs.c -ldl
 *   node scripts/ui-preview-server.mjs --port=4349 &        # serves the current build of apps/web/dist
 *   node scripts/firefox-boot-stall/repro.mjs --url=http://127.0.0.1:4349 --preload=/tmp/slowfs.so [--block-sw] [--rounds=3]
 *
 * Linux only (LD_PRELOAD). Changes nothing outside a temporary Firefox profile.
 */
/* global window, performance, Storage */
import { firefox } from "playwright";

const arg = (name, fallback) => {
  const hit = process.argv.slice(2).find((a) => a === `--${name}` || a.startsWith(`--${name}=`));
  if (!hit) return fallback;
  return hit.includes("=") ? hit.slice(hit.indexOf("=") + 1) : true;
};
const url = arg("url", "http://127.0.0.1:4349");
const preload = arg("preload", "");
const blockSw = arg("block-sw", false) === true;
const rounds = Number(arg("rounds", "3"));

const env = { ...process.env, SLOWFS_UNLINK_MS: process.env.SLOWFS_UNLINK_MS ?? "150", SLOWFS_FSYNC_MS: process.env.SLOWFS_FSYNC_MS ?? "10" };
if (preload) env.LD_PRELOAD = preload;
const browser = await firefox.launch({ headless: true, env });
const contextOptions = { baseURL: url, serviceWorkers: blockSw ? "block" : "allow" };
const club = (page) => page.getByRole("button", { name: /Aster Harbour/i });
try {
  for (let round = 1; round <= rounds; round++) {
    const first = await browser.newContext(contextOptions);
    const page = await first.newPage();
    await page.goto("/#career");
    await club(page).click({ timeout: 120_000 });
    await page.getByRole("navigation", { name: "Career navigation" }).waitFor({ timeout: 120_000 });
    await first.close();

    const next = await browser.newContext(contextOptions);
    await next.addInitScript(() => {
      const real = Storage.prototype.getItem;
      let first = true;
      Storage.prototype.getItem = function (...args) {
        const started = performance.now();
        const value = real.apply(this, args);
        if (first && this === window.localStorage) {
          first = false;
          window.__firstLocalRead = { at: Math.round(started), took: Math.round(performance.now() - started) };
        }
        return value;
      };
    });
    const nextPage = await next.newPage();
    const started = Date.now();
    await nextPage.goto("/#career");
    const at10s = await club(nextPage).waitFor({ timeout: 10_000 }).then(() => true, () => false);
    if (!at10s) await club(nextPage).waitFor({ timeout: 120_000 });
    const firstLocalRead = await nextPage.evaluate(() => window.__firstLocalRead ?? null);
    console.log(JSON.stringify({ round, serviceWorkers: contextOptions.serviceWorkers, clubButtonsMs: Date.now() - started, within10s: at10s, firstLocalRead }));
    await next.close();
  }
} finally {
  await browser.close();
}
