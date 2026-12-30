import { expect, test, type Page } from "@playwright/test";
import { inventedNames } from "./tiered-career-helpers.js";
import { readFileSync } from "node:fs";
import { openMatchTab } from "../helpers/match-tabs.js";
import { acceptReviews } from "../helpers/accept-reviews.js";

test.beforeEach(({ page }) => acceptReviews(page));

/**
 * Plan step 9, stage 9A (owner item 171; docs/pavilion/step9/STAGE9A_PITCH_DISPLAY.md): the pitch report and
 * selection advice for the next three-tier fixture, every club's home ground on the Tables screen, the weather line
 * of the pitch inspection, and the live pitch wear panel on the match screen. Words only: no pick, save or result
 * changes.
 */
const tiers = JSON.parse(readFileSync("packages/data/worlds/fictional-tiers-24-01.json", "utf8")) as {
  grounds: { groundId: string; name: string; pitchPrior: { seamBp: number; turnBp: number } }[];
};

async function settle(page: Page) {
  await expect(page.locator("#decision")).toHaveAttribute("aria-busy", "false");
  await expect(page.getByRole("alert")).toHaveCount(0);
}

test("a T20 exhibition shows the weather line before the toss and the live pitch wear during play", async ({ page }) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  await page.goto("/#exhibition");
  await expect(page.getByRole("button", { name: "Confirm XIs and start" })).toBeEnabled({ timeout: 30_000 });
  await expect(page.getByTestId("pitch-weather-line")).toHaveText(
    "This match is played without rain. Rain-shortened T20 and one-day matches are played from Rain and reviews on the title screen.",
  );
  await page.getByRole("button", { name: "Confirm XIs and start" }).click();
  await settle(page);
  const panel = page.getByTestId("live-pitch-panel");
  await expect(panel).toHaveAttribute("data-wear", "0", { timeout: 30_000 });
  // Words first: the summary says what the pitch does, and the numbers are inside.
  await expect(panel.locator("summary")).toHaveText(/^The pitch now: [a-z' ,]+$/);
  await openMatchTab(page, "Tactics");
  await panel.locator("summary").click();
  await expect(panel).toContainText("0 legal balls bowled on it so far. It has not changed yet: the first change comes after 100 balls.");
  await expect(panel).toContainText("A T20 bowls about 240 legal balls, so by the end spin help is up about 0.4 and seam help down about 0.2: too small to plan around.");
  // Play on, answering each decision, until at least one over is bowled: each legal ball is one wear point.
  for (let n = 0; n < 60 && Number(await panel.getAttribute("data-wear")) < 6; n++) {
    const phase = await page.locator("#decision").getAttribute("data-phase");
    const target = phase === "TOSS" ? page.getByRole("button", { name: "Call heads" })
      : phase === "AWAITING_INNINGS" ? page.getByRole("button", { name: "Bat first" })
      : phase === "AWAITING_BATTER" || phase === "AWAITING_BOWLER" ? page.locator("button[data-candidate]:enabled").first()
      : page.getByRole("button", { name: "Finish over" });
    await target.click();
    await settle(page);
  }
  const wear = Number(await panel.getAttribute("data-wear"));
  expect(wear).toBeGreaterThanOrEqual(6);
  expect(wear).toBeLessThan(100);
  await expect(panel).toContainText(`${wear} legal balls bowled on it so far.`);
  expect(pageErrors).toEqual([]);
});

test("the three-tier career shows the next fixture's pitch, selection advice and every club's home ground", async ({ page }) => {
  test.setTimeout(240_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  await page.goto("/#tiered-career");
  const club = page.getByTestId("tiered-club-team-17");
  await expect(club).toBeEnabled({ timeout: 60_000 });
  await inventedNames(page);
  await club.click();
  await expect(page.getByTestId("tiered-status")).toContainText("Season 1 (2027), tier 3.", { timeout: 60_000 });

  const report = page.getByTestId("tiered-pitch-report");
  await expect(report).toBeVisible({ timeout: 30_000 });
  const groundName = (await report.locator("strong").first().innerText()).trim();
  const ground = tiers.grounds.find((g) => g.name === groundName);
  expect(ground, `${groundName} is a three-tier ground`).toBeDefined();
  const score = (bp: number) => (Math.round(bp / 10) / 10).toFixed(1);
  await expect(page.getByTestId("tiered-pitch-words")).toContainText(/ help for seam, .+ help for spin\./);
  await expect(page.getByTestId("tiered-pitch-numbers")).toBeHidden();
  await report.getByText("The numbers behind this").click();
  await expect(page.getByTestId("tiered-pitch-numbers")).toBeVisible();
  await expect(page.getByTestId("tiered-pitch-numbers")).toContainText(
    `Seam ${score(ground!.pitchPrior.seamBp)} and spin ${score(ground!.pitchPrior.turnBp)} out of 100, where 50 is neutral`);
  await expect(page.getByTestId("tiered-pitch-wear")).toContainText("Every 100 legal balls the pitch wears");

  const advice = page.getByTestId("tiered-selection-advice");
  await expect(advice).toContainText("Advice only: your picked XI is yours to choose, and computer clubs do not pick by the pitch.");
  const before = (await advice.textContent()) ?? "";
  expect(before).toContain("Your XI has ");
  // The squad list loads as its own chunk, and count() does not wait for it.
  await expect(page.locator("input[data-testid^='tiered-pick-']").first()).toBeVisible();
  const picked = await page.locator("input[data-testid^='tiered-pick-']:checked").count();
  expect(picked).toBe(11);
  // The advice reads the picked XI: dropping a player and picking again gives the same words back.
  await page.locator("input[data-testid^='tiered-pick-']:checked").first().uncheck();
  await expect(page.getByTestId("tiered-xi-count")).toContainText("10 of 11 picked.");
  await page.getByTestId("tiered-pick-for-me").click();
  await expect(page.getByTestId("tiered-xi-count")).toContainText("11 of 11 picked.");
  await expect(advice).toHaveText(before);

  await page.getByTestId("tiered-nav-tables").click();
  const guide = page.getByTestId("tiered-ground-guide");
  await expect(guide.locator("tbody tr")).toHaveCount(24, { timeout: 30_000 });
  await expect(guide.locator("tbody tr.managed-fixture")).toHaveCount(1);
  await expect(guide.locator("tbody tr.managed-fixture")).toContainText("(your club)");
  for (const g of tiers.grounds) await expect(guide).toContainText(g.name);

  await expect(page.getByTestId("tiered-problem")).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});
