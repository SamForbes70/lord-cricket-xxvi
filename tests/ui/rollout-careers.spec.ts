import { expect, test } from "@playwright/test";
import { playOnWithoutRenewing } from "./contract-warning-helpers.js";

test.beforeEach(({ page }) => playOnWithoutRenewing(page));

/**
 * Rollout step 3 (docs/decisions/ADR-037-GAMEPLAY-MODEL-CAREERS.md): a new career plays on calibrated 2026. Its Settings
 * screen and model disclosure name the engine, and its own fixture opens on the match screen on that engine.
 */
test("a new career names its engine and plays its own fixture on calibrated 2026", async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto("/#career");
  await page.getByRole("button", { name: /Aster Harbour/i }).click();
  await expect(page.getByRole("navigation", { name: "Career navigation" })).toBeVisible();
  await expect(page.getByTestId("career-match-engine")).toHaveText("Match engine: calibrated 2026 (calibrated-t20-03).");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(page.getByTestId("settings-match-engine")).toContainText("Match engine for this career: calibrated 2026 (calibrated-t20-03).");
  await page.getByRole("button", { name: "Clubhouse", exact: true }).click();
  const advance = page.getByRole("button", { name: "Advance to match day" });
  if (await advance.isVisible()) {
    await advance.click();
    await expect(page.getByRole("button", { name: "Play match" })).toBeEnabled({ timeout: 60_000 });
  }
  await page.getByRole("button", { name: "Play match" }).click();
  await expect(page.getByTestId("scorestrip")).toHaveAttribute("data-match-engine", "calibrated-t20-03", { timeout: 60_000 });
});
