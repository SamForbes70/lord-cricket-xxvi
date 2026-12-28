import { expect, test, type Page } from "@playwright/test";
import { closeSeason, playOnWithoutRenewing } from "./contract-warning-helpers.js";

/** Plays the club's next match with the computer, as the Clubhouse's own buttons do. */
async function playRound(page: Page, round: number) {
  const advance = page.getByRole("button", { name: "Advance to match day" });
  if (await advance.isVisible().catch(() => false)) {
    await advance.click();
    await expect(page.locator(".save-badge strong")).toHaveText("Saved", { timeout: 30_000 });
  }
  await page.getByRole("button", { name: "Simulate match" }).click();
  await expect(page.getByText(`Your club has played ${round} of 14 matches.`, { exact: true })).toBeVisible({ timeout: 60_000 });
  await expect(page.locator(".save-badge strong")).toHaveText("Saved", { timeout: 30_000 });
}
async function openHall(page: Page) {
  await page.getByRole("button", { name: "Season", exact: true }).click();
  await page.getByRole("button", { name: "Hall of Fame", exact: true }).click();
  const hall = page.getByTestId("hall-of-fame");
  await expect(hall).toBeVisible({ timeout: 30_000 });
  return hall;
}

/** Owner request 2 (item 294): the wall waits for its first name, then fills from finished matches as the career goes on. */
test("the Hall of Fame starts with a race to be first and fills as the seasons go by", async ({ page }) => {
  // Twenty rounds of a real career: bowlers are the first to have played enough. About 150 s here, longer on a slow machine.
  test.setTimeout(480_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await playOnWithoutRenewing(page);
  await page.goto("/#career");
  await page.getByRole("button", { name: /Aster Harbour/i }).click();
  await expect(page.getByRole("navigation", { name: "Career navigation" })).toBeVisible({ timeout: 30_000 });

  await playRound(page, 1);
  let hall = await openHall(page);
  await expect(hall.getByTestId("hall-race").getByRole("listitem")).toHaveCount(5);
  await expect(hall.getByTestId("hall-race")).toContainText("1 of 20");
  await hall.getByRole("button", { name: "Wicketkeeping", exact: true }).click();
  await expect(hall.getByTestId("hall-race")).toContainText("1 of 25");
  await page.getByRole("button", { name: "Clubhouse", exact: true }).click();

  for (let round = 2; round <= 14; round += 1) await playRound(page, round);
  await closeSeason(page);
  await expect(page.getByTestId("career-masthead-subtitle")).toContainText("Season 2 (2028)", { timeout: 30_000 });
  for (let round = 1; round <= 6; round += 1) await playRound(page, round);

  hall = await openHall(page);
  await hall.getByRole("button", { name: "Bowling", exact: true }).click();
  const ever = hall.getByRole("region", { name: "Greatest ever" }), first = ever.getByRole("button").first();
  await expect(first).toBeVisible();
  const scores = (await ever.locator(".hall-score").allTextContents()).map(Number);
  expect(scores).toEqual([...scores].sort((a, b) => b - a));
  expect(scores.every((score) => score > 0 && score < 1000)).toBe(true);
  // The top of the list, the middle plinth and the record's holder are the same rating.
  await expect(hall.locator('[data-place="1"] .hall-score')).toHaveText(String(scores[0]));
  await expect(hall.getByTestId("hall-records").locator(".hall-score").first()).toHaveText(String(scores[0]));

  // A player opens a card, the card opens their page, and coming back finds the same card with focus on its button.
  const name = (await first.locator("strong").textContent())!;
  await first.click();
  await hall.getByTestId("hall-card").getByRole("button", { name: "Open player page" }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
  await page.getByRole("button", { name: "Back to the Hall of Fame" }).click();
  await expect(hall.getByTestId("hall-card").getByRole("heading", { name })).toBeVisible();
  await expect(hall.getByRole("button", { name: "Open player page" })).toBeFocused();

  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  expect(errors).toEqual([]);
});
