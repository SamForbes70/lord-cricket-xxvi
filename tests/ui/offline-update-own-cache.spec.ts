import { expect, test } from "@playwright/test";

// This spec tests the offline copy, so its contexts install the service worker in every browser (playwright.ui.config.ts
// blocks it in Firefox otherwise; docs/pavilion/FIREFOX_CAREER_BOOT_STALL.md).
test.use({ serviceWorkers: "allow" });

// docs/pavilion/STUCK_MATCH_AND_BREAK_GLASS.md: the offline service worker answered every request with
// caches.match(), which searches every cache the game keeps, oldest first. After an update the older build's cached
// page was found first, so the player went on running the older build (and its faults) after installing a new one.
// Here an older build's cache is put ahead of this build's own, as an update leaves it, and the page must still be
// this build's.
test("after an update the service worker serves this build's own page, not an older cached build", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/#title");
  await expect(page.getByTestId("title-screen")).toBeVisible({ timeout: 30_000 });
  await page.waitForFunction(() => Boolean(window.__lcxxviOfflineCoordinator?.getState().offlineReady), undefined, { timeout: 30_000 });
  await page.reload();
  await page.waitForFunction(() => Boolean(navigator.serviceWorker?.controller), undefined, { timeout: 15_000 });
  const ownScript = await page.evaluate(() => document.querySelector("script[type=module]")?.getAttribute("src"));

  const order = await page.evaluate(async () => {
    const [current] = (await caches.keys()).filter((key) => key.startsWith("lcxxvi-offline-"));
    if (!current) throw new Error("no offline cache");
    const cache = await caches.open(current);
    const entries = await Promise.all((await cache.keys()).map(async (request) => {
      const response = (await cache.match(request))!;
      return { url: request.url, body: await response.arrayBuffer(), headers: { "content-type": response.headers.get("content-type") ?? "application/octet-stream" } };
    }));
    // The older build's cache is created first, then this build's is put back after it.
    await caches.delete(current);
    const older = await caches.open("lcxxvi-offline-0000000000older");
    const oldPage = '<!doctype html><html><head><title>Older build</title><script type="module" src="/assets/main-OLDER.js"></script></head><body><p id="older-build">OLDER BUILD</p></body></html>';
    for (const path of ["/", "/index.html"]) await older.put(path, new Response(oldPage, { headers: { "content-type": "text/html" } }));
    const again = await caches.open(current);
    for (const entry of entries) await again.put(entry.url, new Response(entry.body, { headers: entry.headers }));
    return caches.keys();
  });
  expect(order[0]).toBe("lcxxvi-offline-0000000000older");

  await page.reload();
  await expect(page.locator("#older-build")).toHaveCount(0);
  await expect(page.getByTestId("title-screen")).toBeVisible({ timeout: 30_000 });
  expect(await page.evaluate(() => document.querySelector("script[type=module]")?.getAttribute("src"))).toBe(ownScript);
});
