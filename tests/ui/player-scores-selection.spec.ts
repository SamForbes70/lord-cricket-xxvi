import { expect, test, type Page } from "@playwright/test";
import { playOnWithoutRenewing } from "./contract-warning-helpers.js";
import { dryStart } from "./tiered-career-helpers.js";

/**
 * Owner item 406 (docs/pavilion/step13/PLAYER_SCORES_AND_SELECTION.md): the score out of 100 and the selection list, at
 * a desktop and a phone size. LCXXVI_SPOT_SHOTS keeps pictures.
 */
const SHOTS = process.env.LCXXVI_SPOT_SHOTS;
const SIZES = [{ width: 1366, height: 768 }, { width: 390, height: 844 }] as const;
const EXACT = /^(One-day match\. |Five-day match\. )?Score \d+ out of 100, (gun|very good|good|handy|raw)$/;
const RANGE = /^Scouted score out of 100, about \d+, could be \d+ to \d+$/;
const fits = async (page: Page) => expect(await page.evaluate(() => document.scrollingElement!.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
const shot = async (page: Page, name: string, at?: string) => {
  if (!SHOTS) return;
  if (at) await page.locator(at).first().evaluate((el) => el.scrollIntoView({ block: "start" }));
  await page.screenshot({ path: `${SHOTS}/${name}-${page.viewportSize()!.width}.png` });
};
const names = (page: Page, within: string) => page.locator(within).getByTestId("player-score").evaluateAll((all) => all.map((el) => el.getAttribute("aria-label")!));
const scoreIn = (name: string) => Number(/Score (\d+)/.exec(name)![1]);

for (const size of SIZES) {
  test.describe(`${size.width} by ${size.height}`, () => {
    test.use({ viewport: size, serviceWorkers: "block" });

    test("quick match: a score for the format, today's pitch and opponent, and a side picked with the keyboard", async ({ page }) => {
      await page.goto("/#exhibition");
      const side = page.locator(".team-grid .panel").first(), rows = side.getByTestId("setup-squad").locator(":scope > li");
      await expect(rows.first()).toBeVisible({ timeout: 60_000 });
      const scores = await names(page, ".team-grid .panel:first-child [data-testid=setup-squad]");
      for (const s of scores) expect(s).toMatch(EXACT);
      expect(scores.map(scoreIn)).toEqual(scores.map(scoreIn).sort((a, b) => b - a));
      await expect(side.getByTestId("selection-match")).toContainText(/Pitch.*Their bowlers\d pace, \d spin/);
      await fits(page);
      await shot(page, "quick", ".team-grid");

      // The score follows the format chosen.
      await page.getByLabel("Format", { exact: true }).selectOption("ODI");
      expect((await names(page, ".team-grid .panel:first-child [data-testid=setup-squad]")).every((s) => s.startsWith("One-day match. "))).toBe(true);
      await page.getByLabel("Format", { exact: true }).selectOption("T20");

      // Without the keeper the side is warned about, in words, and it is quiet again once they are back.
      const warnings = side.getByTestId("selection-warnings");
      await side.getByRole("button", { name: "Keepers", exact: true }).click();
      const keeper = side.getByTestId("setup-squad").getByRole("checkbox", { checked: true }).first();
      const who = (await keeper.getAttribute("aria-label"))!;
      await keeper.focus();
      await page.keyboard.press("Space");
      await expect(warnings).toContainText("No wicketkeeper is picked.");
      await side.getByTestId("setup-squad").getByRole("checkbox", { name: who }).focus();
      await page.keyboard.press("Space");
      await expect(warnings).not.toContainText("No wicketkeeper is picked.");
      await side.getByRole("button", { name: "All", exact: true }).click();

      // More opens a player's details, and Compare puts two side by side.
      const first = rows.nth(0), second = rows.nth(1);
      for (const row of [first, second]) {
        const more = row.getByRole("button", { name: /^More about / });
        expect((await more.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        await more.focus();
        await page.keyboard.press("Enter");
        await expect(more).toHaveAttribute("aria-expanded", "true");
        await row.getByRole("button", { name: /^Compare / }).click();
      }
      const table = side.getByTestId("selection-comparison").getByRole("table");
      await expect(table.getByRole("row", { name: /^Score/ })).toBeVisible();
      await fits(page);
      await shot(page, "quick-compare", "[data-testid=selection-comparison]");
      await side.getByTestId("score-help").getByText("What the score means").click();
      await expect(side.getByTestId("score-help")).toContainText("100 is the best and 1 is the worst");
    });

    test("three-tier career: the selection room, and scouted players as a best guess with its range", async ({ page }) => {
      test.setTimeout(600_000);
      await dryStart(page);
      await page.goto("/#tiered-career");
      const club = page.getByTestId("tiered-club-team-17");
      await expect(club).toBeEnabled({ timeout: 60_000 });
      await club.click();
      await expect(page.getByTestId("tiered-xi-count")).toContainText("11 of 11 picked.", { timeout: 60_000 });
      for (const s of await names(page, "[data-testid=tiered-squad]")) expect(s).toMatch(EXACT);
      await expect(page.getByTestId("selection-match")).toContainText(/Round 1, (home|away) to .*Pitch.*Their bowlers\d+ pace, \d+ spin/);
      await shot(page, "tiered-first", "[data-testid=selection-match]");

      // Two match days on: averages, strike and economy rates, form and overs bowled.
      for (let n = 1; n <= 3; n += 1) {
        await page.getByTestId("tiered-advance").click();
        await expect(page.getByTestId("tiered-next-fixture")).toContainText(`Round ${n + 1} on`, { timeout: 240_000 });
      }
      const squad = page.getByTestId("tiered-squad");
      await expect(squad.getByText(/strike rate \d+/).first()).toBeVisible();
      await expect(squad.getByText(/economy rate \d+\.\d/).first()).toBeVisible();
      await expect(squad.getByText(/^\d+(\.\d)? overs? in 7 days$/).first()).toBeVisible();
      // Tiredness counts in a new career: every player's is shown, bowling has tired somebody, and bowlers show their stamina.
      const tired = await squad.locator(":scope > li .pick-now").allTextContents();
      expect(tired.length).toBeGreaterThan(15);
      for (const t of tired) expect(t).toMatch(/Fresh|Match fit|Heavy workload|Very tired/);
      expect(tired.some((t) => /Match fit|Heavy workload|Very tired/.test(t))).toBe(true);
      expect(tired.some((t) => /Stamina \d+/.test(t))).toBe(true);
      await expect(squad.getByTestId("player-form-word").filter({ hasText: /In form|Steady|Out of form/ }).first()).toBeVisible();
      await fits(page);
      await shot(page, "tiered", "[data-testid=selection-match]");
      await page.getByTestId("tiered-squad-sort").selectOption("economy");
      const economy = (await squad.locator(":scope > li").allTextContents()).flatMap((t) => { const m = /economy rate (\d+\.\d)/.exec(t); return m ? [Number(m[1])] : []; });
      expect(economy).toEqual([...economy].sort((a, b) => a - b));
      await shot(page, "tiered-rows", "[data-testid=tiered-squad]");

      await page.getByTestId("tiered-nav-squad").click();
      await expect(page.getByTestId("tiered-squad-table")).toBeVisible();
      await fits(page);
      await shot(page, "tiered-squad-screen", "[data-testid=tiered-squad-table]");
      await page.getByTestId("tiered-squad-table").getByRole("button").first().click();
      await expect(page.getByTestId("tiered-squad-table")).toHaveCount(0);
      await expect(page.getByTestId("player-score").first()).toHaveAccessibleName(EXACT);
      await expect(page.getByRole("heading", { level: 2, name: /^Player: / })).toBeVisible();
      await shot(page, "tiered-player");

      // Everyone else is a best guess with its range, never one number alone.
      await page.getByTestId("tiered-nav-scouting").click();
      await expect(page.getByTestId("player-score").first()).toBeVisible({ timeout: 60_000 });
      const others = await names(page, "main");
      expect(others.length).toBeGreaterThan(5);
      for (const s of others) expect(s).toMatch(RANGE);
      await fits(page);
      await shot(page, "tiered-scouting", "[data-testid=player-score]");
    });

    test("eight-team career: scores and rates on the clubhouse, squad, contracts, statistics and player pages", async ({ page }) => {
      test.setTimeout(300_000);
      await playOnWithoutRenewing(page);
      await page.goto("/#career");
      await page.getByRole("button", { name: /Aster Harbour/ }).first().click();
      const matchDay = page.getByRole("button", { name: "Advance to match day" }), simulate = page.getByRole("button", { name: "Simulate match", exact: true });
      await expect(simulate.or(matchDay)).toBeVisible({ timeout: 30_000 });
      if (await matchDay.isVisible()) await matchDay.click();
      await simulate.click();
      await expect(page.locator(".score-notebook")).toContainText("ROUND 1", { timeout: 60_000 });
      if (await matchDay.isVisible()) await matchDay.click();
      const room = page.getByRole("region", { name: "Selection call" });
      await expect(room.getByTestId("player-score")).toHaveCount(2, { timeout: 60_000 });
      await expect(room.getByTestId("player-form-word").first()).toBeVisible();
      await fits(page);
      await shot(page, "eight-call", ".selection-call");
      for (const [screen, at] of [["Squad", "[data-testid^=player-form-]"], ["Office", "[data-testid=contracts-screen]"], ["Season", "#statistics-heading"]] as const) {
        await page.getByRole("button", { name: screen, exact: true }).first().click();
        if (screen === "Season") await page.getByRole("button", { name: "Statistics", exact: true }).click();
        await expect(page.getByTestId("player-score").first()).toHaveAccessibleName(EXACT);
        await fits(page);
        await shot(page, `eight-${screen.toLowerCase()}`, at);
      }
      await page.getByRole("button", { name: "Squad", exact: true }).first().click();
      await page.locator("[id^='player-link-SQUAD-']").first().click();
      await expect(page.locator(".player-hero").getByTestId("player-score")).toHaveAccessibleName(EXACT);
      await expect(page.getByTestId("player-rates").first()).toBeVisible();
      await fits(page);
      await shot(page, "eight-player");
    });
  });
}
