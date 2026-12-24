import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

/**
 * Plan step 10, stage 10B (docs/pavilion/step10/STAGE10B_BALANCE_REPORT.md): the strength and age report in the Player
 * Editor. Opened by keyboard; the shipped world's flags in words; an edit changes the report and the original world's
 * stays; the three-tier world has three tiers; tables have headers and can be scrolled by keyboard at phone width.
 */
type SpecPlayer = { playerId: string; skills: { T20: Record<string, number> } };
const world = JSON.parse(readFileSync(new URL("../../packages/data/worlds/fictional-eight-01.json", import.meta.url), "utf8")) as { teams: { teamId: string; squadIds: string[] }[]; players: SpecPlayer[] };
const sum = (player: SpecPlayer) => ["timing", "power", "defence", "rotation", "control", "movement", "variation"].reduce((total, key) => total + player.skills.T20[key]!, 0);
const squad = new Set(world.teams.find((team) => team.teamId === "team-05")!.squadIds);
const best = world.players.filter((player) => squad.has(player.playerId)).sort((a, b) => sum(b) - sum(a))[0]!;

test("the strength and age report shows, follows an edit and covers the three-tier world", async ({ page }) => {
  test.setTimeout(120_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  await page.goto("/#player-editor");
  const open = page.getByRole("button", { name: "Show the report" });
  await expect(open).toHaveAttribute("aria-expanded", "false", { timeout: 30_000 });
  await open.focus();
  await page.keyboard.press("Enter");
  const report = page.getByTestId("balance-report");
  const flags = page.getByTestId("balance-flags");
  await expect(flags).toContainText("Warning: well ahead and young. Ember Plains leads the league's second club by 90", { timeout: 30_000 });
  await expect(report).toContainText("an expectation by age, not a simulation or a forecast");
  const clubs = report.getByRole("table", { name: "The league: clubs" });
  await expect(clubs.getByRole("columnheader")).toHaveCount(10);
  const ember = clubs.getByRole("row", { name: /^Ember Plains/ });
  await expect(ember.getByRole("rowheader")).toHaveText("Ember Plains");
  await expect(ember.getByRole("cell").nth(0)).toHaveText("Well ahead and young; Far ahead in five seasons");
  await expect(ember.getByRole("cell").nth(1)).toHaveText("4,145");
  await expect(ember.getByRole("cell").nth(3)).toHaveText("25.1");
  await expect(clubs.getByRole("row", { name: /^Moonstone Bay/ }).getByRole("cell").nth(0)).toHaveText("None");

  // An edit moves the set's report; the original world's report stays.
  await page.getByLabel("Search players").fill(best.playerId);
  await page.locator(".pe-players li").first().getByRole("button").click();
  await page.locator("#pe-T20-timing").fill("10");
  await expect(flags).not.toContainText("well ahead and young");
  await expect(ember.getByRole("cell").nth(1)).not.toHaveText("4,145");
  await report.getByRole("radio", { name: "The original world" }).check();
  await expect(ember.getByRole("cell").nth(1)).toHaveText("4,145");
  await expect(flags).toContainText("Warning: well ahead and young.");

  // Phone width: the page does not scroll sideways; the table does, by keyboard.
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  const region = report.getByRole("region", { name: "The league clubs table" });
  await region.focus();
  await expect(region).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => region.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
  await page.setViewportSize({ width: 1366, height: 768 });

  // The three-tier world: three tiers, the published leaders.
  page.once("dialog", (dialog) => void dialog.accept());
  await page.getByLabel("Edit set", { exact: true }).selectOption("new-tiers");
  const summary = report.getByRole("table", { name: "Tier by tier" });
  await expect(summary.getByRole("row")).toHaveCount(4, { timeout: 60_000 });
  await expect(summary.getByRole("row", { name: /^Tier 1/ })).toContainText("Ember Plains");
  await expect(summary.getByRole("row", { name: /^Tier 2/ })).toContainText("Kestrel Downs");
  await expect(summary.getByRole("row", { name: /^Tier 3/ })).toContainText("Lanternfield");
  await page.getByRole("button", { name: "Hide the report" }).click();
  await expect(report).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});
