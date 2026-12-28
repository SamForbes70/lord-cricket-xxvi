import { expect, test, type Page } from "@playwright/test";
import { WET_UUID, dryStart, inventedNames } from "./tiered-career-helpers.js";
import { formatGameDate } from "../../apps/web/src/career/format.js";

/**
 * Playability brief, task 5: after each match day the three-tier Home says what happened, who did it and what it means
 * for promotion, without changing screen. A computer-played match, a day of internationals and a wash-out here; a match
 * the user played is in tiered-career-play-through.spec.ts, and every wording in tests/unit/tiered-day-report.test.ts.
 */
const SIZES = [{ width: 1366, height: 768 }, { width: 390, height: 844 }];
test.use({ serviceWorkers: "block" });

async function start(page: Page, uuid?: string) {
  await dryStart(page, uuid);
  await page.goto("/#tiered-career");
  await expect(page.getByTestId("tiered-club-team-17")).toBeEnabled({ timeout: 60_000 });
  await inventedNames(page);
  await page.getByTestId("tiered-club-team-17").click();
  await expect(page.getByTestId("tiered-status")).toContainText("The season starts on Mon 1 March 2027.", { timeout: 60_000 });
  // Nothing has happened yet, so nothing is reported.
  await expect(page.getByTestId("tiered-day-report")).toHaveCount(0);
}

async function playDay(page: Page, date: string) {
  await expect(page.getByTestId("tiered-advance")).toBeEnabled({ timeout: 60_000 });
  await page.getByTestId("tiered-advance").click();
  await expect(page.getByTestId("tiered-status")).toContainText(`Saved after the matches of ${formatGameDate(date)}.`, { timeout: 120_000 });
}

/** The report fits both sizes: nothing is cut off or runs off the side, and it sits above the press question. */
async function fits(page: Page, press: boolean) {
  const report = page.getByTestId("tiered-day-report");
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await expect(report).toBeVisible();
    expect(await report.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
    const box = (await report.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(size.width);
    if (press) expect(box.y + box.height).toBeLessThanOrEqual((await page.getByTestId("tiered-press").boundingBox())!.y + 1);
  }
  await page.setViewportSize(SIZES[0]!);
}

test("Home tells the story of a match day and of a day without a match", async ({ page }) => {
  test.setTimeout(600_000);
  await start(page);
  await playDay(page, "2027-03-01");
  const report = page.getByTestId("tiered-day-report");
  await expect(report).toHaveAttribute("data-kind", "MATCH");
  await expect(page.getByTestId("tiered-day-occasion")).toContainText("Round 1, ");
  await expect(page.getByTestId("tiered-day-result")).toHaveText(/ won by \d+ (run|wicket)s?\. The computer played this match for you\.$/);
  // Both scores, as the club's row on Results has them.
  const scores = await page.getByTestId("tiered-day-innings").getByRole("heading", { level: 4 }).allInnerTexts();
  expect(scores).toHaveLength(2);
  for (const label of ["Leading batters", "Leading bowlers"]) await expect(report.getByRole("list", { name: label })).toHaveCount(2);
  await expect(page.getByTestId("tiered-day-star")).toContainText(/ from \d+(\.[1-5])? (balls?|overs?)/);
  await expect(page.getByTestId("tiered-day-elsewhere").locator("dd")).toHaveText(/^.+; .+; .+\.$/);
  // The place is the table's, and what it means comes with it.
  const row = page.getByTestId("tiered-table").locator("tr[data-user]").locator("td");
  const [place, points] = [await row.nth(0).innerText(), await row.nth(6).innerText()];
  await expect(page.getByTestId("tiered-day-table")).toContainText(new RegExp(`^${place}(st|nd|rd|th) after round 1 in tier 3, with ${points} points?\\.`));
  await expect(page.getByTestId("tiered-day-meaning")).toHaveText(/promotion place.*13 matches to play\.$/);
  await expect(page.getByTestId("tiered-day-meaning")).toBeInViewport();
  await fits(page, true);
  const told = await report.innerText();
  await page.getByRole("navigation").getByRole("button", { name: "Results" }).click();
  const line = await page.getByTestId("tiered-results").locator("tr.managed-fixture td").nth(2).innerText();
  for (const score of scores) expect(line).toContain(score.replace(/\s*\(.*$/s, "").trim());

  // The same report after a reload.
  await page.reload();
  await expect(report).toBeVisible({ timeout: 60_000 });
  expect(await report.innerText()).toBe(told);

  for (const date of ["2027-03-04", "2027-03-07", "2027-03-10", "2027-03-13", "2027-03-14"]) await playDay(page, date);
  await expect(report).toHaveAttribute("data-kind", "NO_MATCH");
  await expect(page.getByTestId("tiered-day-result")).toHaveText("Lanternfield had no match.");
  await expect(report.getByRole("list", { name: "Internationals played" }).getByRole("listitem")).toHaveCount(4);
  await expect(page.getByTestId("tiered-day-table")).toContainText(/^Still .*9 matches to play\.$/);
  await expect(page.getByTestId("tiered-day-innings")).toHaveCount(0);
  await fits(page, true);
});

test("Home tells a wash-out plainly", async ({ page }) => {
  test.setTimeout(300_000);
  await start(page, WET_UUID);
  await playDay(page, "2027-03-01");
  await expect(page.getByTestId("tiered-day-report")).toHaveAttribute("data-kind", "WASHOUT");
  await expect(page.getByTestId("tiered-day-result")).toHaveText("Abandoned without a ball bowled. No result, 1 point each.");
  await expect(page.getByTestId("tiered-day-table")).toContainText("with 1 point.");
  for (const id of ["innings", "star", "turned", "stand"]) await expect(page.getByTestId(`tiered-day-${id}`)).toHaveCount(0);
  await expect(page.getByTestId("tiered-day-elsewhere")).toBeVisible();
  await fits(page, false);
});
