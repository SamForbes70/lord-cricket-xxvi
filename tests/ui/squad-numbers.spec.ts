import { expect, test, type Page } from "@playwright/test";
import { playOnWithoutRenewing } from "./contract-warning-helpers.js";
import { dryStart } from "./tiered-career-helpers.js";

/**
 * Owner's request 3: the numbers beside each player where a side or a batting order is picked, sortable, at 1366 by 768
 * and 390 by 844, in a quick match, the eight-team career and the three-tier career.
 */
const SHOTS = process.env.LCXXVI_SPOT_SHOTS;
const SIZES = [{ width: 1366, height: 768 }, { width: 390, height: 844 }] as const;
const JOB = /Opener|Middle order|Finisher|Lower order|Bowls (new ball|middle overs|last overs)/;
const fits = async (page: Page) => expect(await page.evaluate(() => document.scrollingElement!.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
const shot = async (page: Page, name: string, at?: string) => {
  if (!SHOTS) return;
  if (at) await page.locator(at).first().evaluate((el) => el.scrollIntoView({ block: "start" }));
  await page.screenshot({ path: `${SHOTS}/${name}-${page.viewportSize()!.width}.png` });
};
const falling = (list: number[]) => expect(list).toEqual([...list].sort((a, b) => b - a));

for (const size of SIZES) {
  test.describe(`${size.width} by ${size.height}`, () => {
    test.use({ viewport: size });

    test("quick match: numbers, jobs and batting places beside each player, in any order", async ({ page }) => {
      await page.goto("/#exhibition");
      const side = page.locator(".team-grid .panel").first(), rows = side.getByTestId("setup-squad").locator(":scope > li");
      await expect(rows.first()).toBeVisible({ timeout: 60_000 });
      const count = await rows.count(), picked = await side.locator("input:checked").count();
      for (const text of await rows.allTextContents()) {
        expect(text).toMatch(/(Left|Right)-hand bat.* \d+: v pace \d+, v spin \d+, power \d+/);
        expect(text).toMatch(/[Ff]ielding \d+/);
      }
      expect((await side.getByTestId("tiered-jobs").allTextContents()).filter((t) => t.includes("Opener"))).toHaveLength(2);
      const sort = side.getByRole("combobox", { name: "Sort players, side 1" });
      await sort.selectOption("vsSpin");
      falling((await rows.allTextContents()).map((t) => Number(/v spin (\d+)/.exec(t)![1])));
      await sort.selectOption("order");
      expect((await side.getByTestId("tiered-bats").allTextContents()).map((t) => Number(/Bats (\d+)/.exec(t)![1]))).toEqual(Array.from({ length: 11 }, (_, i) => i + 1));
      // Sorting picks nobody and drops nobody.
      expect(await rows.count()).toBe(count);
      expect(await side.locator("input:checked").count()).toBe(picked);
      await fits(page);
      await shot(page, "picker-quick", ".team-grid");
    });

    test("eight-team career: the squad's numbers by batting, bowling and fielding, and the selection call", async ({ page }) => {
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
      await expect(room).toBeVisible({ timeout: 60_000 });
      const lines = room.locator("[data-testid^='selection-numbers-']");
      await expect(lines).toHaveCount(2);
      for (const text of await lines.allTextContents()) expect(text).toMatch(/This season.*Bowled \d+(\.\d)? overs? in the last 7 days.*Batting|This season.*Batting \d+.*fielding \d+/);
      await shot(page, "picker-eight-selection", "[data-testid^='selection-numbers-']");

      await page.getByRole("button", { name: "Squad", exact: true }).first().click();
      const block = page.getByTestId("squad-numbers");
      await expect(block).toBeVisible();
      const cells = (n: number) => block.locator(`tbody tr td:nth-child(${n + 1})`).allTextContents();
      falling((await cells(3)).map(Number));
      await block.getByRole("button", { name: "Runs", exact: true }).click();
      falling((await cells(7)).map(Number));
      await expect(block.locator("th[aria-sort=descending]")).toContainText("Runs");
      await fits(page);
      await shot(page, "picker-eight-batting", "[data-testid=squad-numbers]");
      await block.getByRole("button", { name: "Bowling", exact: true }).click();
      await block.getByRole("button", { name: "Economy", exact: true }).click();
      // Moved all the way across, the names are still in sight.
      const inSight = await block.locator(".table-wrap").evaluate((wrap) => { wrap.scrollLeft = 9999; return wrap.querySelector("tbody th")!.getBoundingClientRect().left - wrap.getBoundingClientRect().left; });
      expect(inSight).toBeGreaterThanOrEqual(0);
      const economy = await cells(10), numbers = economy.filter((t) => t !== "none").map(Number);
      expect(numbers.length).toBeGreaterThan(3);
      expect(numbers).toEqual([...numbers].sort((a, b) => a - b));
      expect(economy.slice(numbers.length).every((t) => t === "none")).toBe(true);
      await shot(page, "picker-eight-bowling", "[data-testid=squad-numbers]");
      await block.getByRole("button", { name: "Fielding", exact: true }).click();
      await expect(block.locator("thead")).not.toContainText("Fresh");
      expect((await cells(3)).every((t) => /^\d+$/.test(t))).toBe(true);
      await fits(page);
    });

    test.describe("three-tier career", () => {
      test.use({ serviceWorkers: "block" });
      test("the squad list and the batting order carry the jobs and the numbers", async ({ page }) => {
        test.setTimeout(300_000);
        await dryStart(page);
        await page.goto("/#tiered-career");
        const club = page.getByTestId("tiered-club-team-17");
        await expect(club).toBeEnabled({ timeout: 60_000 });
        await club.click();
        await expect(page.getByTestId("tiered-xi-count")).toContainText("11 of 11 picked.", { timeout: 60_000 });
        const jobs = page.getByTestId("tiered-jobs");
        await expect(jobs).toHaveCount(11);
        for (const t of await jobs.allTextContents()) expect(t).toMatch(JOB);
        const rows = page.getByTestId("tiered-squad").locator(":scope > li");
        await page.getByTestId("tiered-squad-sort").selectOption("fielding");
        falling((await rows.allTextContents()).map((t) => Number(/[Ff]ielding (\d+)/.exec(t)![1])));
        await page.getByTestId("tiered-squad-sort").selectOption("order");
        await fits(page);
        await shot(page, "picker-tiered-squad", "[data-testid=tiered-squad]");
        await page.getByTestId("tiered-set-order").click();
        const order = page.getByTestId("tiered-order").locator("li");
        await expect(order).toHaveCount(11);
        for (const t of await order.allTextContents()) { expect(t).toMatch(JOB); expect(t).toMatch(/(Left|Right)-hand, batting \d+, v pace \d+, v spin \d+, power \d+/); }
        await fits(page);
        await shot(page, "order-tiered", "[data-testid=tiered-order]");
      });
    });
  });
}
