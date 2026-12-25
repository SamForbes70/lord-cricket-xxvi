import { expect, test } from "@playwright/test";

/**
 * Plan step 5, stage 4A (docs/pavilion/step5/STAGE4A_PLAY_AND_SAVING.md): the world choice on the new-career screen,
 * a three-tier career started and played to its first match-day save, the page reloaded and the career continued from
 * that save, and the eight-team career's start unchanged with nothing of the three-tier world loaded.
 */
test("a three-tier career starts, saves at its first match day, and continues after a reload", async ({ page }) => {
  test.setTimeout(420_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  await page.goto("/#career");
  const world = page.getByTestId("new-career-world");
  await expect(world).toBeVisible({ timeout: 30_000 });
  await expect(world.getByLabel("Eight-team league")).toBeChecked();
  await world.getByLabel(/Three-tier world/).check();
  await expect(page.locator("button.team-card")).toHaveCount(0);
  await page.getByTestId("open-tiered-career").click();
  await expect(page).toHaveURL(/#tiered-career$/);

  // Any of the 24 clubs can be chosen: this one starts in tier 3.
  const club = page.getByTestId("tiered-club-team-17");
  await expect(club).toBeEnabled({ timeout: 60_000 });
  await expect(page.locator("[data-testid^='tiered-club-']")).toHaveCount(24);
  await club.click();
  const status = page.getByTestId("tiered-status");
  await expect(status).toContainText("Season 1 (2027), tier 3.", { timeout: 60_000 });
  await expect(status).toContainText("The season starts on Mon 1 March 2027.");

  await page.getByTestId("tiered-advance").click();
  await expect(status).toContainText("Saved after the matches of Mon 1 March 2027.", { timeout: 180_000 });
  await expect(page.getByTestId("tiered-table").locator("tbody tr")).toHaveCount(8);
  await expect(page.getByTestId("tiered-next-fixture")).toContainText("Round 2 on Thu 4 March 2027");
  // Stage 4C (owner's item 35): a match-day save can be exported too, as export V10.
  await expect(page.getByTestId("tiered-export")).toBeVisible();
  const tableBefore = await page.getByTestId("tiered-table").innerText();

  await page.reload();
  await expect(status).toContainText("Saved after the matches of Mon 1 March 2027.", { timeout: 60_000 });
  expect(await page.getByTestId("tiered-table").innerText()).toBe(tableBefore);

  await page.getByTestId("tiered-advance").click();
  await expect(status).toContainText("Saved after the matches of Thu 4 March 2027.", { timeout: 180_000 });
  await expect(page.getByTestId("tiered-next-fixture")).toContainText("Round 3 on Sun 7 March 2027");
  await expect(page.getByTestId("tiered-problem")).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});

test("the eight-team career starts as before and loads nothing of the three-tier world", async ({ page }) => {
  const requested: string[] = [];
  page.on("request", (request) => requested.push(request.url()));
  await page.goto("/#career");
  const world = page.getByTestId("new-career-world");
  await expect(world).toBeVisible({ timeout: 30_000 });
  await expect(world.getByLabel("Eight-team league")).toBeChecked();
  const cards = page.locator("button.team-card");
  await expect(cards).toHaveCount(8);
  await expect(cards.first()).toBeEnabled({ timeout: 30_000 });
  await cards.first().click();
  await expect(page.getByRole("button", { name: "Settings", exact: true })).toBeVisible({ timeout: 30_000 });
  expect(requested.filter((url) => /tiered|fictional-tiers/i.test(url))).toEqual([]);
});
