import { expect, test } from "@playwright/test";

// The set-up screen's squad lists are their own file. On a slow machine they used to arrive under the player's press on
// "Confirm XIs and start": the page grew, the button moved down between press and release, and the press was lost
// (Windows Firefox, run 53092770191). The button is now shown only once the lists are in place.
test("the start button waits for the squad lists, so a slow load cannot move it away from a press", async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => { release = resolve; });
  await page.route(/\/assets\/SetupSquad-[^/]*\.js$/, async (route) => { await held; await route.continue(); });
  await page.goto("/#exhibition");
  await expect(page.getByText("Loading the squads...")).toBeVisible({ timeout: 30_000 });
  const start = page.getByRole("button", { name: "Confirm XIs and start" });
  await expect(start).toHaveCount(0);
  release();
  await expect(start).toBeEnabled({ timeout: 30_000 });
  await expect(page.getByText("Loading the squads...")).toHaveCount(0);
  await start.click();
  await expect(page.locator("#decision")).toBeVisible({ timeout: 30_000 });
});
