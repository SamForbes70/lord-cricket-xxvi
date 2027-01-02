import { expect, test, type Page } from "@playwright/test";
import { dryStart } from "./tiered-career-helpers.js";
import { formatGameDate } from "../../apps/web/src/career/format.js";

/**
 * Plan step 5, stage 4B (docs/pavilion/step5/STAGE4B_SCREENS.md): the three-tier career's display screens. A tier 1
 * club's career is played to the first day of internationals (six match days), then every screen is checked: the tier
 * tables with their movement places, results with "Ball-by-ball not kept", the international page (calendar, named
 * squads, results, nations table), "On international duty" in the selection room and the squad, a player's profile with
 * nationality and international statistics kept apart, the money wording, and the finished-season history. Keyboard
 * use and screen-reader names are checked on the way. The finished-season screens after a rollover are covered by
 * tests/unit/tiered-screens.test.ts, because a whole season takes too long in a browser test.
 */

/** Visible controls with no accessible name (the release audit's rule, tests/ui/accessibility-release-audit.spec.ts). */
async function unlabelledControls(page: Page): Promise<string[]> {
  return page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>("button, input, select, textarea, summary, a[href]"))
    .filter((el) => el.offsetParent !== null)
    .filter((el) => {
      const id = el.getAttribute("id");
      return !el.getAttribute("aria-label")?.trim() && !el.getAttribute("aria-labelledby")?.trim() && !el.closest("label")?.textContent?.trim()
        && !(id && document.querySelector(`label[for="${CSS.escape(id)}"]`)?.textContent?.trim()) && !el.textContent?.trim();
    })
    .map((el) => el.outerHTML.slice(0, 120)));
}

/** Every table on the screen has a caption, and every header cell a scope. */
async function tableSemantics(page: Page): Promise<{ tables: number; uncaptioned: number; unscoped: number }> {
  return page.evaluate(() => {
    const tables = Array.from(document.querySelectorAll("main table"));
    return {
      tables: tables.length,
      uncaptioned: tables.filter((t) => !t.querySelector("caption")?.textContent?.trim()).length,
      unscoped: tables.flatMap((t) => Array.from(t.querySelectorAll("th"))).filter((th) => !th.getAttribute("scope")).length,
    };
  });
}

/** Full-page pictures for the stage report, only when LCXXVI_TIERED_SCREENSHOTS names a folder; never committed. */
async function picture(page: Page, name: string) {
  const dir = process.env.LCXXVI_TIERED_SCREENSHOTS;
  if (dir) await page.screenshot({ path: `${dir}/${test.info().project.name}-${name}.png`, fullPage: true });
}

async function openScreen(page: Page, name: string, heading: string) {
  const nav = page.getByRole("navigation", { name: "Three-tier career navigation" });
  await nav.getByRole("button", { name, exact: true }).click();
  const h2 = page.getByRole("heading", { level: 2, name: heading, exact: true });
  await expect(h2).toBeFocused();
  await expect(nav.getByRole("button", { name, exact: true })).toHaveAttribute("aria-current", "page");
  expect(await unlabelledControls(page)).toEqual([]);
  const semantics = await tableSemantics(page);
  expect(semantics.uncaptioned).toBe(0);
  expect(semantics.unscoped).toBe(0);
  await picture(page, name.toLowerCase());
  return semantics;
}

// Stage 9B: the career must meet no wash-out here (see tiered-career-helpers.ts).
test.use({ serviceWorkers: "block" });

test("the three-tier screens show tables, results, internationals, duty, profiles, money and history", async ({ page }) => {
  test.setTimeout(900_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  await dryStart(page);
  await page.goto("/#tiered-career");
  const club = page.getByTestId("tiered-club-team-01");
  await expect(club).toBeEnabled({ timeout: 60_000 });
  await club.click();
  const status = page.getByTestId("tiered-status");
  await expect(status).toContainText("Season 1 (2027), tier 1.", { timeout: 60_000 });

  // Home before a ball: the money wording of a tier 1 club in its first season.
  const homeMoney = page.getByTestId("tiered-home-money");
  await expect(homeMoney).toContainText("Tier 1 wage budget: $2,500k.");
  await expect(homeMoney).toContainText("Wage top-up limit: $625k a season.");
  await expect(homeMoney).toContainText("Club cash: $0k.");
  await expect(homeMoney).not.toContainText("Relegation cushion");
  await expect(page.getByTestId("tiered-held")).toHaveCount(0);

  // Six match days: rounds 1 to 4, round 5 (with window 1's players away) and the first day of internationals.
  const dates = ["2027-03-01", "2027-03-04", "2027-03-07", "2027-03-10", "2027-03-13", "2027-03-14"];
  for (const [index, date] of dates.entries()) {
    await page.getByTestId("tiered-advance").click();
    await expect(status).toContainText(`Saved after the matches of ${formatGameDate(date)}.`, { timeout: 240_000 });
    if (index === 3) {
      // Squads are named after round 4: the selection room for round 5 shows who is away, in the design system's pill.
      await expect(page.getByTestId("tiered-next-fixture")).toContainText("Round 5 on Sat 13 March 2027");
      const duty = page.getByTestId("tiered-squad").getByTestId("international-duty");
      expect(await duty.count()).toBeGreaterThan(0);
      await expect(duty.first()).toHaveText(/^On international duty \(.+\), back for round 7$/);
      await expect(duty.first()).toHaveClass(/badge/);
    }
  }
  await expect(page.getByTestId("tiered-next-fixture")).toContainText("Round 6 on Tue 16 March 2027");

  // Tables: three tiers, the user's first, movement places named in words, the user's club marked.
  await openScreen(page, "Tables", "Tables");
  await expect(page.locator("main [data-testid^='tier-table-']")).toHaveCount(3);
  // The guide to the home grounds loads on its own and brings a fourth table: wait for it, then check all four.
  await expect(page.locator("main table")).toHaveCount(4);
  expect(await tableSemantics(page)).toEqual({ tables: 4, uncaptioned: 0, unscoped: 0 });
  const t1 = page.getByTestId("tier-table-1");
  await expect(t1.locator("caption")).toHaveText("Tier 1 table. Places 7 and 8 go down to tier 2.");
  await expect(page.getByTestId("tier-table-2").locator("caption")).toHaveText("Tier 2 table. Places 1 and 2 go up to tier 1. Places 7 and 8 go down to tier 3.");
  await expect(page.getByTestId("tier-table-3").locator("caption")).toHaveText("Tier 3 table. Places 1 and 2 go up to tier 2.");
  await expect(page.locator("main h3").first()).toHaveText("Tier 1, your tier");
  for (const [tier, promoted, relegated] of [[1, 0, 2], [2, 2, 2], [3, 2, 0]] as const) {
    const table = page.getByTestId(`tier-table-${tier}`);
    await expect(table.locator("tbody tr")).toHaveCount(8);
    await expect(table.locator("tbody tr[data-place='PROMOTION'] td:last-child")).toHaveText(Array(promoted).fill("Promotion place"));
    await expect(table.locator("tbody tr[data-place='RELEGATION'] td:last-child")).toHaveText(Array(relegated).fill("Relegation place"));
    await expect(table.locator("tbody tr").nth(0).locator("td").first()).toHaveText("1");
    for (const row of await table.locator("tbody tr").all()) await expect(row.locator("td")).toHaveCount(9);
  }
  const userRow = t1.locator("tbody tr[data-user='true']");
  await expect(userRow).toHaveCount(1);
  await expect(userRow.locator("th")).toContainText("Your club");
  await expect(userRow).toHaveClass(/managed-fixture/);

  // Results: every match keeps a scorecard; other tiers' matches say their ball-by-ball is not kept.
  await openScreen(page, "Results", "Results");
  const results = page.getByTestId("tiered-results");
  await expect(results.locator("caption")).toHaveText("Tier 1 results this season, 20 of 56 played");
  await expect(results.locator("tbody tr td:last-child")).toHaveText(Array(20).fill("Kept in this save"));
  const tier2 = page.getByRole("group", { name: "Tier" }).getByRole("button", { name: "Tier 2" });
  await tier2.focus();
  await page.keyboard.press("Enter");
  await expect(tier2).toHaveAttribute("aria-pressed", "true");
  await expect(results.locator("tbody tr td:last-child")).toHaveText(Array(20).fill("Ball-by-ball not kept for this match"));
  await expect(results.locator("tbody tr").first().locator("td").nth(2)).toHaveText(/ (beat|tied with) |no result/);

  // Internationals: two windows of four 3-match series, the named squads, the first day's results and the nations table.
  await openScreen(page, "Internationals", "Internationals");
  for (const w of [1, 2]) {
    const windowPanel = page.getByTestId(`tiered-window-${w}`);
    await expect(windowPanel.locator("tbody tr")).toHaveCount(12);
    await expect(windowPanel.getByRole("heading", { level: 3 })).toHaveText(`Window ${w}`);
  }
  await expect(page.getByTestId("tiered-window-1")).toContainText("miss club rounds 5 and 6");
  await expect(page.getByTestId("tiered-window-1")).toContainText("back for round 7");
  const window1Results = page.getByTestId("tiered-window-1").locator("tbody tr td:nth-child(4)");
  const played = (await window1Results.allInnerTexts()).filter((text) => text !== "To be played");
  expect(played.length).toBe(4);
  const window1Archive = (await page.getByTestId("tiered-window-1").locator("tbody tr td:nth-child(5)").allInnerTexts()).filter((t) => t !== "");
  expect(window1Archive.length).toBe(4);
  expect(window1Archive.every((t) => t === "Kept in this save" || t === "Ball-by-ball not kept for this match")).toBe(true);
  const squads = page.getByTestId("tiered-squad-nation");
  await expect(squads).toHaveCount(8);
  // Thirteen and, between real nations, a junior.
  for (const summary of await squads.locator("summary").allInnerTexts()) expect(summary).toMatch(/, window 1: (1[34] players|1[12] players \(short squad\))/);
  const withUser = squads.filter({ hasText: "with your players" });
  expect(await withUser.count()).toBeGreaterThan(0);
  // A squad opens from the keyboard.
  const firstUserSquad = withUser.first();
  await firstUserSquad.locator("summary").focus();
  await page.keyboard.press("Enter");
  await expect(firstUserSquad).toHaveAttribute("open", "");
  const nations = page.getByTestId("tiered-nations-table");
  await expect(nations.locator("tbody tr")).toHaveCount(8);
  await expect(nations.locator("caption")).toContainText("4 of 24 internationals played");

  // A called-up player of the user's club: the profile from the squad list, by keyboard, then back to the same link.
  const userPlayerLink = firstUserSquad.locator("li", { hasText: "Your club" }).first().locator("button.player-link");
  const calledUpName = (await userPlayerLink.innerText()).trim();
  await userPlayerLink.focus();
  await page.keyboard.press("Enter");
  const profileHeading = page.getByRole("heading", { level: 2, name: `Player: ${calledUpName}` });
  await expect(profileHeading).toBeFocused({ timeout: 30_000 });
  const details = page.getByTestId("tiered-player-details");
  await expect(details).toContainText("Nationality");
  await expect(details).toContainText("International caps");
  await expect(details.getByTestId("international-duty")).toHaveText(/^On international duty \(.+\), back for round 7$/);
  const clubStats = page.getByTestId("tiered-player-club-stats");
  const intlStats = page.getByTestId("tiered-player-international-stats");
  await expect(clubStats.locator("caption")).toHaveText("Club matches only");
  await expect(intlStats.locator("caption")).toHaveText(/^International matches only, [01] caps$/);
  await expect(clubStats.locator("tbody th")).toHaveText(["This season", "Career"]);
  await expect(intlStats.locator("tbody th")).toHaveText(["This season", "Career"]);
  // Club statistics count club matches only: four rounds played, none in the window.
  await expect(clubStats.locator("tbody tr").first().locator("td").first()).toHaveText(/^[0-4]$/);
  expect(await unlabelledControls(page)).toEqual([]);
  await picture(page, "player");
  await page.getByRole("button", { name: "Back to Internationals" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Internationals" })).toBeVisible();
  await expect(page.locator(`#${await userPlayerLink.getAttribute("id")}`)).toBeFocused();

  // Squad: nationality, and the duty line while the window runs.
  await openScreen(page, "Squad", "Squad");
  const squadTable = page.getByTestId("tiered-squad-table");
  expect(await squadTable.locator("tbody tr").count()).toBeGreaterThanOrEqual(14);
  const calledUpRow = squadTable.locator("tbody tr").filter({ hasText: calledUpName });
  await expect(calledUpRow.locator("td").nth(2)).not.toHaveText("none");
  await expect(calledUpRow.getByTestId("international-duty")).toHaveText(/^On international duty \(.+\), back for round 7$/);

  // Contracts: the tier wage budget, cash, the top-up limit, the payments and every club's budget; no literal fallback.
  await openScreen(page, "Contracts", "Contracts and money");
  const moneyPanel = page.getByTestId("tiered-money");
  await expect(moneyPanel).toContainText("Tier 1 wage budget$2,500k");
  await expect(moneyPanel).toContainText("Budget this season$2,500k");
  await expect(page.getByTestId("tiered-top-up-limit")).toHaveText(
    "Wage top-up limit: $625k a season (25% of the tier 1 figure). Cash moves into the wage budget only at a season rollover.",
  );
  await expect(page.getByTestId("tiered-cash")).toContainText("Title bonus: $3,000k to the winner of each tier. Assisting fee: $1,500k to each promoted or relegated club.");
  await expect(page.getByTestId("tiered-cash-lines")).toHaveText("No cash entries yet. Payments are made at the end of a season.");
  const budgets = page.getByTestId("tiered-club-budgets");
  await expect(budgets.locator("tbody tr")).toHaveCount(24);
  for (const [tier, figure] of [[1, "$2,500k"], [2, "$2,100k"], [3, "$1,750k"]] as const) {
    await expect(budgets.locator("tbody tr").filter({ has: page.locator(`td:nth-child(2):text-is("${tier}")`) }).locator("td:nth-child(3)")).toHaveText(Array(8).fill(figure));
  }
  expect(await page.getByTestId("tiered-contracts").locator("tbody tr").count()).toBeGreaterThanOrEqual(14);

  // History: no season has finished yet.
  await openScreen(page, "History", "History");
  await expect(page.getByTestId("tiered-history-empty")).toHaveText("No past seasons yet. A season is added here once the next one starts.");

  // Keyboard: the navigation is reachable with Tab and works with Enter.
  await page.getByRole("navigation", { name: "Three-tier career navigation" }).getByRole("button", { name: "Home", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 2, name: "Home" })).toBeFocused();
  // Round 6 falls inside window 1, so the selection room still shows who is away.
  expect(await page.getByTestId("tiered-squad").getByTestId("international-duty").count()).toBeGreaterThan(0);
  await expect(page.getByTestId("tiered-table").locator("tbody tr")).toHaveCount(8);
  await picture(page, "home");

  // The page survives a reload with the same screens.
  await page.reload();
  await expect(status).toContainText("Saved after the matches of Sun 14 March 2027.", { timeout: 60_000 });
  await expect(page.getByTestId("tiered-problem")).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});
