import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { singleMatchMoment, streakerBall } from "@lcxxvi/data/moments";
import { MOMENTS } from "../../apps/web/src/scenes/unusual-list.js";
import { openMatchTab } from "../helpers/match-tabs.js";
import { bowl, matchNamed, SPRINKLERS } from "./match-name-helpers.js";

/** ADR 052: a five-day match whose unusual moment counts, played on the page, opened again after a reload, and taken to another browser as a file. */
test.use({ serviceWorkers: "block" });
const LINE = "The sprinklers stopped play. The ball is damp: less swing and turn for three overs, and 11 minutes lost.";
const decision = (page: Page) => page.locator("#decision"), settled = (page: Page) => expect(decision(page)).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });

/** Plays whole overs, choosing whoever comes first, until so many are done. */
async function overs(page: Page, most: number): Promise<void> {
  const balls = async () => { const [, o, b] = /(\d+)(?:\.(\d))? overs?/.exec((await page.locator(".over").first().textContent()) ?? "") ?? []; return Number(o ?? 0) * 6 + Number(b ?? 0); };
  for (let step = 0; step < most * 8 && (await balls()) < most * 6; step += 1) {
    await settled(page);
    const finish = page.getByRole("button", { name: "Finish over", exact: true });
    if (await finish.isEnabled().catch(() => false)) await finish.click();
    else await decision(page).locator("button:not([disabled])").first().click();
  }
  await settled(page);
}
/** What the match says of its moment, wherever it is opened. */
async function tells(page: Page) {
  await openMatchTab(page, "Commentary");
  await expect(page.getByText(LINE).first()).toBeVisible();
  await openMatchTab(page, "Tactics");
  const summary = page.getByTestId("redball-conditions-summary");
  if (!(await summary.isVisible())) await page.getByText("Weather and the pitch").click();
  await expect(summary).toContainText("Time lost to rain today: 0 minutes · Lost to the unusual moment: 11 minutes");
  await expect(page.getByRole("alert")).toHaveCount(0);
}

test("the sprinklers stop a five-day match, which is saved, opened again and exported with what they did", async ({ page, browser }, info) => {
  test.setTimeout(900_000);
  const errors: string[] = [];
  let called = false;
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("request", (r) => { if (/UnusualPlayer/.test(r.url())) called = true; });
  expect(singleMatchMoment({ matchId: `match-${SPRINKLERS}`, format: "RED_BALL", ground: "", teams: [] }).planned).toMatchObject({ id: "sprinklers", innings: 0, over: 10 });
  expect(streakerBall(`match-${SPRINKLERS}`)).toBeNull();
  await matchNamed(page, SPRINKLERS, "RED_BALL");
  await overs(page, 9);
  expect(called).toBe(false);
  await openMatchTab(page, "Tactics");
  await page.getByText("Weather and the pitch").click();
  await expect(page.getByTestId("redball-conditions-summary")).toContainText("Time lost to rain today: 0 minutes");
  await expect(page.getByTestId("redball-conditions-summary")).not.toContainText("unusual");
  await openMatchTab(page, "Ground");
  await bowl(page, 40, () => called);
  const scene = page.locator(`[data-testid="scene"][aria-label="${MOMENTS.sprinklers.label}"]`);
  await expect(scene).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId("scene-words").locator("li").last()).toContainText("The ball is damp: less swing and turn for three overs, and 11 minutes lost.");
  await expect(page.getByTestId("scene-canvas")).toHaveAttribute("data-shot", "fact", { timeout: 30_000 });
  await page.waitForTimeout(700);
  await page.screenshot({ path: info.outputPath("sprinklers.png") });
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("scene")).toHaveCount(0);
  await tells(page);
  await page.screenshot({ path: info.outputPath("tactics.png"), fullPage: true });

  await page.reload();
  await settled(page);
  await tells(page);

  await openMatchTab(page, "Saves");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export current" }).click();
  const file = await (await download).path(), bytes = readFileSync(file);
  expect(bytes.includes(Buffer.from('"LC_ARCHIVE_V18_RED5_MOMENTS"'))).toBe(true);
  expect(bytes.includes(Buffer.from('"LC_RED5_MATCH_V2"'))).toBe(true);
  const context = await browser.newContext({ serviceWorkers: "block" });
  try {
    const other = await context.newPage();
    await other.goto("/#exhibition");
    await expect(other.getByRole("button", { name: "Confirm XIs and start" })).toBeEnabled({ timeout: 30_000 });
    await other.getByLabel("Import saved game").setInputFiles(file);
    await settled(other);
    await tells(other);
    await openMatchTab(other, "Ground");
    await overs(other, 12);
    await tells(other);
  } finally {
    await context.close();
  }
  expect(errors).toEqual([]);
});
