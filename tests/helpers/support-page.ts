import { expect, type Page } from "@playwright/test";

/**
 * The About and support page holds the model names, record checks and diagnostics of the screen the player came from,
 * which stays loaded behind it. Opened by its address so a test can go there from any screen; plain-cricket-words.spec.ts
 * checks the links a player uses.
 */
export async function openSupport(page: Page): Promise<void> {
  await page.evaluate(() => { window.location.hash = "#about"; });
  await expect(page.getByTestId("about-page")).toBeVisible();
}

/** Back to the screen the player came from, by the page's own link. */
export async function closeSupport(page: Page): Promise<void> {
  await page.getByTestId("about-page").getByRole("link", { name: /^Back to/ }).click();
  await expect(page.getByTestId("about-page")).toHaveCount(0);
}
