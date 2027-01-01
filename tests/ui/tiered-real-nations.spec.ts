import { expect, test } from "@playwright/test";
import { dryStart } from "./tiered-career-helpers.js";

/** Owner decisions 274 and 275 on the page: a new career's internationals are between eight real nations, with a ranking that moves. */
test.use({ serviceWorkers: "block" });

test("a new career shows the world ranking, real fixtures and the named squads", async ({ page }, info) => {
  test.setTimeout(900_000);
  const errors: string[] = [], nations = ["India", "England", "Australia", "New Zealand", "South Africa", "Pakistan", "West Indies", "Bangladesh"];
  page.on("pageerror", (e) => errors.push(e.message));
  await dryStart(page);
  await page.goto("/#tiered-career");
  await expect(page.getByTestId("tiered-club-team-24")).toBeEnabled({ timeout: 60_000 });
  await page.getByTestId("tiered-club-team-24").click();
  await expect(page.getByTestId("tiered-status")).toContainText("Season 1 (2027), tier 3.", { timeout: 240_000 });
  await page.getByTestId("tiered-nav-internationals").click();
  const ranking = page.getByTestId("tiered-nation-ranking"), rows = ranking.locator("tbody tr");
  await expect(rows).toHaveCount(8);
  for (const [i, name] of nations.entries()) await expect(rows.nth(i)).toContainText(name);
  await expect(ranking.locator("svg")).toHaveCount(8);
  await expect(page.getByTestId("tiered-window-1").locator("tbody tr")).toHaveCount(12);
  await ranking.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath("ranking.png") });
  // Play on until the first squads are named.
  for (let days = 0; days < 8 && (await page.getByTestId("tiered-squad-nation").count()) === 0; days += 1) {
    await page.getByTestId("tiered-nav-home").click();
    const before = await page.getByTestId("tiered-status").textContent();
    await page.getByTestId("tiered-advance").click();
    await expect(page.getByTestId("tiered-status")).not.toHaveText(before!, { timeout: 240_000 });
    await page.getByTestId("tiered-nav-internationals").click();
  }
  const squads = page.getByTestId("tiered-squad-nation");
  await expect(squads).toHaveCount(8);
  await squads.filter({ hasText: "Pakistan" }).locator("summary").click();
  // Fourteen, or thirteen where a cover place has nobody to fill it: here both keepers are in the eleven.
  const size = await squads.filter({ hasText: "Pakistan" }).getByRole("listitem").count();
  expect([13, 14]).toContain(size);
  await squads.filter({ hasText: "India" }).first().locator("summary").click();
  await expect(squads.filter({ hasText: "India" }).first()).toContainText("junior place");
  await squads.filter({ hasText: "Pakistan" }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath("squads.png") });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await ranking.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath("phone.png") });
  expect(errors).toEqual([]);
});
