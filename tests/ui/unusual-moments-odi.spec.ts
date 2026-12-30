import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { readPortableArchive } from "@lcxxvi/persistence";
import { singleMatchMoment } from "@lcxxvi/data/moments";
import { ODI_MOMENT_ARCHIVE_PINS } from "../../apps/web/src/match/protocol.js";
import { MOMENTS } from "../../apps/web/src/scenes/unusual-list.js";
import { acceptReviews } from "../helpers/accept-reviews.js";
import { openMatchTab } from "../helpers/match-tabs.js";
import { bowl, matchNamed, ODI_TOAST } from "./match-name-helpers.js";
import { playToTheEnd } from "./post-match-helpers.js";

/** ADR 052: a one-day match whose moment costs both sides one over, played, reloaded, exported, opened again and finished. */
test.use({ serviceWorkers: "block" });
test.beforeEach(({ page }) => acceptReviews(page));
const TOLD = "Burnt toast stopped play. One over lost for each side.", line = (page: Page) => page.locator(".over").first();
async function exported(page: Page) {
  await openMatchTab(page, "Saves");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export current" }).click();
  const path = (await (await download).path())!;
  return { path, read: await readPortableArchive(new Uint8Array(readFileSync(path)), ODI_MOMENT_ARCHIVE_PINS) };
}
const told = async (page: Page) => { await openMatchTab(page, "Commentary"); await expect(page.getByText(TOLD).first()).toBeVisible(); await openMatchTab(page, "Ground"); };

test("a one-day match loses one over to burnt toast, and keeps it lost when reloaded, exported and opened again", async ({ page, browser }, info) => {
  test.setTimeout(900_000);
  const errors: string[] = [];
  let due = false;
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("request", (r) => { if (/UnusualPlayer/.test(r.url())) due = true; });
  expect(singleMatchMoment({ matchId: `match-${ODI_TOAST}`, format: "ODI", ground: "", teams: [] }).planned).toMatchObject({ id: "toast", innings: 0, over: 8 });
  await matchNamed(page, ODI_TOAST, "ODI");
  await bowl(page, 40, () => due);
  expect(due).toBe(false);
  await expect(line(page)).toContainText("/ 50 overs");
  const before = await exported(page);
  expect(before.read.manifest).toMatchObject({ archiveVersion: "LC_ARCHIVE_V17_ODI_MOMENTS", pins: { engine: "LC_ODI_MATCH_V2" } });
  await openMatchTab(page, "Ground");
  await bowl(page, 40, () => due);
  const scene = page.locator(`[data-testid="scene"][aria-label="${MOMENTS.toast.label}"]`);
  await expect(scene).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId("scene-words").locator("li").last()).toContainText("One over lost for each side.", { timeout: 30_000 });
  await page.screenshot({ path: info.outputPath("one-day-toast.png") });
  await page.keyboard.press("Escape");
  await expect(scene).toHaveCount(0);
  await expect(line(page)).toContainText("/ 49 overs");
  await told(page);

  await page.reload();
  await expect(line(page)).toContainText("/ 49 overs", { timeout: 60_000 });
  await told(page);
  const { path, read } = await exported(page);
  expect(read.manifest.archiveVersion).toBe("LC_ARCHIVE_V17_ODI_MOMENTS");
  const context = await browser.newContext({ serviceWorkers: "block" });
  try {
    const again = await context.newPage();
    await acceptReviews(again);
    again.on("pageerror", (e) => errors.push(String(e)));
    await again.goto("/#exhibition");
    await expect(again.getByLabel("Import saved game")).toBeEnabled({ timeout: 30_000 });
    await again.getByLabel("Import saved game").setInputFiles(path);
    await expect(line(again)).toContainText("/ 49 overs", { timeout: 60_000 });
    await expect(again.getByRole("alert")).toHaveCount(0);
    await told(again);
    await playToTheEnd(again);
    await openMatchTab(again, "Report");
    await expect(again.getByTestId("moment-line")).toHaveText(/^Burnt toast stopped play\. It was after the \d+th over of the first innings\. Each side lost one over\.$/);
    const whole = (await exported(again)).read.session as { core: { phase: string; innings: { innings: { legalBalls: number } }[] } };
    expect(whole.core.phase).toBe("COMPLETE");
    for (const i of whole.core.innings) expect(i.innings.legalBalls).toBeLessThanOrEqual(294);
  } finally {
    await context.close();
  }
  expect(errors).toEqual([]);
});
