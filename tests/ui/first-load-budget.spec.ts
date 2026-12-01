import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { stableName, type BudgetFile } from "../../scripts/bundle-budgets.mjs";

// First-load budget (docs/PERFORMANCE_BUDGETS.md, "Bundle and first-load budgets"): opening the title screen in a
// fresh browser context requests no more files, and no more bytes, than docs/BUNDLE_BUDGETS.json allows. Both numbers
// come from the set of same-origin files the page asks for and their sizes on disk in apps/web/dist, so they do not
// depend on timing, compression or the browser's cache. No wall-clock threshold is checked here.

test("first load of the title screen stays within the request and byte budget", async ({ page, baseURL }) => {
  const { firstLoad } = JSON.parse(readFileSync("docs/BUNDLE_BUDGETS.json", "utf8")) as Required<BudgetFile>;
  const origin = new URL(baseURL!).origin;
  const paths = new Set<string>();
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.origin === origin) paths.add(url.pathname);
  });
  await page.goto("/#title");
  await expect(page.getByTestId("title-screen")).toBeVisible({ timeout: 30_000 });
  await page.waitForLoadState("networkidle");
  const files = [...paths].map((path) => (path === "/" ? "index.html" : path.slice(1))).sort();
  const bytes = files.reduce((sum, file) => sum + statSync(join("apps/web/dist", file)).size, 0);
  const named = files.map(stableName);
  test.info().annotations.push({ type: "first-load", description: JSON.stringify({ requests: files.length, bytes, files: named }) });
  expect(files.length, `first load requested ${files.length} files (${named.join(", ")}); budget ${firstLoad.requests}`).toBeLessThanOrEqual(firstLoad.requests);
  expect(bytes, `first load requested ${bytes} bytes; budget ${firstLoad.bytes}`).toBeLessThanOrEqual(firstLoad.bytes);
});
