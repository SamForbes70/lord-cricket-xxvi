import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { MemoryTieredWorldStore } from "@lcxxvi/persistence/tiered";
import { createTieredRuntime } from "../../apps/web/src/tiered/tiered-runtime.js";

/**
 * The three-tier career's Hall of Fame (owner item 294, phase 2; docs/pavilion/step13/HALL_OF_FAME_DESIGN.md). Two
 * seasons are played in Node with the page's own runtime, exported and imported in the page, because nobody has played
 * enough to be ranked in one. Five to ten minutes a browser, nearly all of it the two seasons.
 */
const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));

async function twoSeasons(): Promise<Buffer> {
  const realSetTimeout = globalThis.setTimeout;
  let clock = 1_000;
  const runtime = createTieredRuntime({
    worldBytes: new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")),
    manifest: JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")),
    nationBytes: new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")),
    store: new MemoryTieredWorldStore(), ownerId: "hall-ui", now: () => (clock += 1), isoNow: () => "2027-03-01T00:00:00.000Z", newId: () => "halloffameui0001",
    turn: () => new Promise<void>((resolve) => realSetTimeout(resolve, 0)),
  });
  let view = await runtime.create("team-17");
  for (let season = 1; season <= 2; season += 1) {
    while (!view.auction) view = await runtime.advance(() => undefined);
    await runtime.renewals({ decisions: [], confirm: true });
    let step = await runtime.auction(null);
    while (!step.view) step = await runtime.auction("D");
    view = step.view;
  }
  return Buffer.from((await runtime.exportCareer(() => undefined)).bytes);
}

test("the three-tier Hall of Fame: clubs and nations, the years, and a player's card, by keyboard and on a phone", async ({ page }) => {
  test.setTimeout(2_400_000);
  const bytes = await twoSeasons();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/#tiered-career");
  await expect(page.getByTestId("tiered-club-team-17")).toBeEnabled({ timeout: 60_000 });
  await page.getByTestId("tiered-import").setInputFiles({ name: "hall.lcxxvi-world", mimeType: "application/zip", buffer: bytes });
  await expect(page.getByTestId("tiered-status")).toContainText("Season 3 (2029)", { timeout: 240_000 });

  await page.getByTestId("tiered-nav-hall").click();
  const hall = page.getByTestId("hall-of-fame");
  await expect(hall).toBeVisible({ timeout: 120_000 });
  await expect(page.getByRole("heading", { name: "Hall of Fame" })).toHaveCount(1);
  await expect(page.getByRole("heading", { name: "Hall of Fame" })).toBeFocused();
  const ever = hall.getByRole("region", { name: "Greatest ever" });
  const scores = (await ever.locator(".hall-score").allTextContents()).map(Number);
  expect(scores).toHaveLength(10);
  expect(scores).toEqual([...scores].sort((a, b) => b - a));
  expect(scores.every((score) => score > 0 && score < 1000)).toBe(true);
  await expect(hall.locator('[data-place="1"] .hall-score')).toHaveText(String(scores[0]));
  await expect(ever.getByRole("listitem").first()).toContainText(/Tier [123]/);

  // The years, with the arrow keys: the wall and the second list go back to the end of 2028.
  const years = hall.getByRole("group", { name: "Look back through the years" });
  await years.getByRole("radio", { name: /All time/ }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(years.getByRole("radio", { name: /2028/ })).toBeChecked();
  await expect(hall.getByRole("list", { name: "The top batters at the end of 2028" })).toBeVisible();
  await expect(hall.getByRole("region", { name: "The best of 2028" }).getByRole("listitem")).toHaveCount(10);
  await page.keyboard.press("ArrowLeft");

  // A player opens a card in place; the card opens their page, and coming back finds the same card with the focus.
  const row = hall.getByRole("region", { name: "Greatest now" }).getByRole("button").first(), name = (await row.locator("strong").textContent())!;
  await row.focus();
  await page.keyboard.press("Enter");
  await expect(row).toHaveAttribute("aria-expanded", "true");
  const card = hall.getByTestId("hall-card");
  await expect(card).toContainText("Plays for ");
  await card.getByRole("button", { name: "Open player page" }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
  await page.getByRole("button", { name: /^Back/ }).first().click();
  await expect(card.getByRole("heading", { name })).toBeVisible();
  await expect(card.getByRole("button", { name: "Open player page" })).toBeFocused();

  // The nations have boards of their own: twelve matches each, so batters are ranked and fielders are still waiting.
  await hall.getByRole("button", { name: "International Twenty20" }).click();
  await expect(ever.getByRole("listitem").first()).not.toContainText(/Tier [123]/);
  await hall.getByRole("button", { name: "Fielding", exact: true }).click();
  await expect(hall.getByTestId("hall-race")).toContainText("of 20");

  await page.setViewportSize({ width: 390, height: 844 });
  await hall.getByRole("button", { name: "Club Twenty20" }).click();
  await hall.getByRole("button", { name: "Bowling", exact: true }).click();
  await ever.getByRole("button").first().click();
  await expect(card).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  const small = await hall.locator("button:visible, .hall-years label:visible").evaluateAll((all) => all.filter((el) => el.getBoundingClientRect().height < 43.5).map((el) => el.textContent));
  expect(small).toEqual([]);
  expect(await hall.textContent()).not.toMatch(/wisden|\bicc\b|bradman|undefined|NaN/i);
  expect(errors).toEqual([]);
});
