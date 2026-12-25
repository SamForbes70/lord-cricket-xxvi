import { test, expect } from "@playwright/test";
import { playOnWithoutRenewing } from "../ui/contract-warning-helpers.js";

test.beforeEach(({ page }) => playOnWithoutRenewing(page));

test("M6G management career creates, persists, navigates, progresses and completes", async ({ page, browser }, testInfo) => {
  test.setTimeout(300_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await page.goto("/#career");
  await expect(page.getByRole("heading", { name: /Start a Career/i })).toBeVisible();
  await page.getByRole("button", { name: /Aster Harbour/i }).click();
  await expect(page.getByRole("navigation", { name: "Career navigation" })).toBeVisible();

  // Each screen is reached through its place in the club; Season holds three screens.
  for (const [place, section, heading] of [
    ["Season", "Stories", "Stories"], ["Squad", null, "Squad"], ["Season", "Fixtures", "Fixtures"],
    ["Season", "Statistics", "Statistics"], ["Settings", null, "Settings"], ["Clubhouse", null, "Clubhouse"],
  ] as const) {
    await page.getByRole("button", { name: place, exact: true }).click();
    if (section) await page.getByRole("button", { name: section, exact: true }).click();
    await expect(page.getByRole("heading", { name: heading, exact: true })).toBeVisible();
  }

  await page.getByRole("button", { name: "Squad", exact: true }).click();
  const firstTraining = page.locator('select[id^="training-"]').first();
  await firstTraining.selectOption("BATTING_PRACTICE");
  await expect(firstTraining).toHaveValue("BATTING_PRACTICE");
  await page.reload();
  await page.getByRole("button", { name: "Squad", exact: true }).click();
  await expect(page.locator('select[id^="training-"]').first()).toHaveValue("BATTING_PRACTICE");

  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByLabel("Text scale").selectOption("150");
  await expect(page.getByLabel("Text scale")).toHaveValue("150");
  await page.getByRole("button", { name: "Clubhouse", exact: true }).click();
  await testInfo.attach("career-home-150", { body: await page.screenshot(), contentType: "image/png" });

  // A delayed hash keeps the real save path pending beyond the old five-second assertion deadline.
  await page.evaluate(() => {
    const digest = crypto.subtle.digest.bind(crypto.subtle);
    crypto.subtle.digest = async (...args: Parameters<SubtleCrypto["digest"]>) => {
      crypto.subtle.digest = digest;
      const result = await digest(...args);
      await new Promise((resolve) => setTimeout(resolve, 6_000));
      return result;
    };
  });

  for (let managed = 0; managed < 14; managed += 1) {
    const advance = page.getByRole("button", { name: "Advance to match day" });
    if (await advance.isVisible().catch(() => false)) await advance.click();
    await page.getByRole("button", { name: "Simulate match" }).click();
    await expect(page.getByText(`Your club has played ${managed + 1} of 14 matches.`, { exact: true })).toBeVisible({ timeout: 60_000 });
    await expect(page.locator(".save-badge strong")).toHaveText("Saved", { timeout: 60_000 });
    await expect(page.getByRole("alert")).toHaveCount(0);
    if (managed === 0) {
      await page.reload();
      await expect(page.locator(".save-badge strong")).toHaveText("Saved", { timeout: 60_000 });
      await expect(page.getByText("Your club has played 1 of 14 matches.", { exact: true })).toBeVisible();
    }
  }
  await expect(page.getByText("Season complete", { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "Season", exact: true }).click();
  await page.getByRole("button", { name: "Statistics", exact: true }).click();
  await expect(page.getByRole("heading", { name: "League table" })).toBeVisible();
  const completedTable = await page.getByRole("table").first().textContent();
  await testInfo.attach("completed-season", { body: await page.screenshot(), contentType: "image/png" });

  await page.getByRole("button", { name: "Settings", exact: true }).click();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export .lcxxvi" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.lcxxvi$/);
  const archivePath = await download.path();
  expect(archivePath).not.toBeNull();

  // A fresh context proves the archive is sufficient without the source IndexedDB.
  const importedContext = await browser.newContext();
  try {
    const importedPage = await importedContext.newPage();
    importedPage.on("pageerror", (error) => pageErrors.push(error.message));
    await importedPage.goto(page.url());
    await expect(importedPage.getByRole("heading", { name: /Start a Career/i })).toBeVisible();
    await importedPage.getByLabel("Choose .lcxxvi archive").setInputFiles(archivePath!);
    // Import validates all 56 match archives first; over 5 s in Firefox on hosted Windows (as other specs allow).
    await expect(importedPage.getByText("Season complete", { exact: true }).first()).toBeVisible({ timeout: 30_000 });
    await importedPage.getByRole("button", { name: "Season", exact: true }).click();
    await importedPage.getByRole("button", { name: "Statistics", exact: true }).click();
    await expect(importedPage.getByRole("table").first()).toHaveText(completedTable!);
    await importedPage.reload();
    await expect(importedPage.getByRole("navigation", { name: "Career navigation" })).toBeVisible();
    await expect(importedPage.getByText("Season complete", { exact: true }).first()).toBeVisible();
  } finally {
    await importedContext.close();
  }
  expect(pageErrors).toEqual([]);
});

test("M6G primary career controls are keyboard reachable at 1366x768", async ({ page }) => {
  await page.goto("/#career");
  await expect(page.getByRole("heading", { name: /Start a Career/i })).toBeVisible();
  await page.keyboard.press("Tab");
  const focused = await page.locator(":focus").evaluate((node) => ({ tag: node.tagName, text: node.textContent }));
  expect(["A", "BUTTON", "INPUT", "SELECT"]).toContain(focused.tag);
  await expect(page.locator("main")).toBeVisible();
});
