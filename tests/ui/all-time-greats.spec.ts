import { expect, test, type Page } from "@playwright/test";

/** Play the greats (owner item 347): from Custom match, pick the two sides, and the set-up opens with both elevens. */
async function openGreats(page: Page) {
  await page.addInitScript(() => localStorage.setItem("lcxxvi-scenes", "off"));
  await page.goto("/#exhibition");
  await page.getByRole("button", { name: "Play the greats" }).click();
  await expect(page.getByTestId("greats").getByRole("list").getByRole("listitem")).toHaveCount(11);
  return page.getByTestId("greats");
}

test("a club meets the greats: their own batting order, the computer captains them, and the match starts", async ({ page }) => {
  const greats = await openGreats(page);
  await expect(greats).toContainText("Don Bradsmen (captain)");
  await greats.getByRole("radio", { name: /^Seventies Greats/ }).check();
  await expect(greats.getByRole("list")).toContainText("Dennis Lillee");
  await greats.getByRole("button", { name: "Meet the Seventies Greats" }).click();
  await expect(page.getByTestId("greats")).toHaveCount(0);
  await expect(page.getByLabel("Format", { exact: true })).toBeFocused();
  await expect(page.getByTestId("edit-set-note")).toHaveText("The Seventies Greats are padded up. Check both elevens below, then start the match.");
  await expect(page.getByLabel("Opponent")).toHaveValue("greats-seventies");
  await expect(page.getByLabel("Captain, side 2")).toHaveValue("great-49");
  await expect(page.getByTestId("setup-control-note")).toContainText("The computer captain still plays Seventies Greats");
  await page.locator(".setup").getByRole("button").last().click();
  await expect(page.getByTestId("scorestrip")).toContainText(/Greats/);
});

test("on a phone the greats fit the screen, and a person picks an eleven of their own", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const greats = await openGreats(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await greats.getByLabel("Your side").selectOption("greats-own");
  await expect(greats.getByLabel("Your club today")).toHaveCount(0);
  const mine = greats.getByTestId("greats-own"), meet = greats.getByRole("button", { name: "Meet the Golden Age Greats" });
  await expect(mine.getByRole("checkbox")).toHaveCount(55);
  await expect(mine).not.toContainText("Don Bradsmen");
  await expect(meet).toBeDisabled();
  for (const name of ["Gordon Greenidge", "Viv Richards", "Garfield Sobers", "Ian Botham", "Imran Khan", "Alan Davidson", "Dennis Lillee", "Jim Laker", "Sunil Gavaskar", "Javed Miandad"]) await mine.getByRole("checkbox", { name }).check();
  await expect(mine.getByRole("status")).toHaveText("10 of 11 picked. You still need a keeper.");
  await mine.getByRole("checkbox", { name: "Rod Marsh" }).check();
  await expect(mine.getByRole("status")).toHaveText("Eleven picked. Bring them on.");
  await meet.click();
  await expect(page.getByLabel("Your team")).toHaveValue("greats-own");
  await expect(page.getByLabel("Captain, side 1").locator("option:checked")).toHaveText("Gordon Greenidge");
});
