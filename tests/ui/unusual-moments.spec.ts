import { expect, test, type Page } from "@playwright/test";
import { singleMatchMoment, streakerBall } from "@lcxxvi/data/moments";
import { MOMENTS, type MomentId } from "../../apps/web/src/scenes/unusual-list.js";
import { openMatchTab } from "../helpers/match-tabs.js";
import { BALLOON, bowl, LIGHTS, matchNamed } from "./match-name-helpers.js";
import { playToTheEnd } from "./post-match-helpers.js";
import { acceptReviews } from "../helpers/accept-reviews.js";

test.beforeEach(({ page }) => acceptReviews(page));

/**
 * The unusual moments (apps/web/src/scenes/): one match in about 23 stops after an over for something that really
 * happened at a cricket ground, and it has a real consequence (ADR 052). The match is given a name that has one; nothing in the page knows it is being tested.
 */
test.use({ serviceWorkers: "block" });
const canvas = (page: Page) => page.getByTestId("scene-canvas"), decision = (page: Page) => page.locator("#decision");
const planned = (token: string) => singleMatchMoment({ matchId: `match-${token}`, format: "T20", ground: "", teams: [] }).planned;
/** True once the page has asked for the drawings, which it does only when a moment is due. */
function called(page: Page): () => boolean {
  let asked = false;
  page.on("request", (r) => { if (/UnusualPlayer/.test(r.url())) asked = true; });
  return () => asked;
}
const scene = (page: Page, id: MomentId) => page.locator(`[data-testid="scene"][aria-label="${MOMENTS[id].label}"]`);

test("a balloon lands after an over, is skipped at once, comes once and is in the report", async ({ page }, info) => {
  test.setTimeout(900_000);
  const errors: string[] = [], due = called(page), balloon = scene(page, "balloon");
  page.on("pageerror", (e) => errors.push(String(e)));
  expect(planned(BALLOON)).toMatchObject({ id: "balloon", innings: 0, over: 4 });
  expect(streakerBall(`match-${BALLOON}`)).toBeNull();
  await matchNamed(page, BALLOON);
  await bowl(page, 23, due);
  expect(due()).toBe(false);
  // A wide or a no-ball makes an over longer, and a replay or a new batter sends the moment to the end of the next one.
  await bowl(page, 40, due);
  expect(due()).toBe(true);
  await expect(balloon).toBeVisible({ timeout: 60_000 });
  await expect(canvas(page)).toHaveAttribute("data-shot", /^(shadow|landing|hello|fact)$/, { timeout: 30_000 });
  const words = page.getByTestId("scene-words").locator("li");
  await expect(words).toHaveCount(4);
  await expect(words.last()).toHaveText("This really happened: Lurgashall, 2023. The bowlers have had a rest.");
  await expect(canvas(page)).toHaveAttribute("data-shot", /^(hello|fact)$/, { timeout: 30_000 });
  await page.waitForTimeout(700);
  await page.screenshot({ path: info.outputPath("balloon.png") });
  await expect(decision(page)).toHaveAttribute("aria-busy", "false");
  const revision = await decision(page).getAttribute("data-revision");
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("scene")).toHaveCount(0);
  expect(await decision(page).getAttribute("data-revision")).toBe(revision);
  await expect(page.locator("#decision :focus")).toHaveCount(1);
  // Not again: not in the next over, and not after a visit to another tab.
  await openMatchTab(page, "Scorecard");
  await openMatchTab(page, "Ground");
  await bowl(page, 8);
  await page.waitForTimeout(5_000);
  await expect(balloon).toHaveCount(0);
  await playToTheEnd(page);
  await openMatchTab(page, "Report");
  await expect(page.getByTestId("moment-line")).toHaveText(/^A hot air balloon stopped play\. It was after the \d+th over of the first innings\. The bowlers had a rest, and no overs were lost\.$/);
  expect(errors).toEqual([]);
});

test("on a phone with reduced motion the lights go out in one still picture", async ({ page }, info) => {
  test.setTimeout(900_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  const due = called(page);
  expect(planned(LIGHTS)).toMatchObject({ id: "lights", innings: 0, over: 4 });
  await matchNamed(page, LIGHTS);
  await bowl(page, 60, due);
  expect(due()).toBe(true);
  const dialog = page.locator("dialog[data-testid='scene']");
  await expect(dialog).toBeVisible({ timeout: 60_000 });
  await expect(dialog).toHaveAttribute("aria-label", MOMENTS.lights.label);
  await expect(canvas(page)).toHaveAttribute("data-ready", "true", { timeout: 30_000 });
  await expect(canvas(page)).toHaveAttribute("data-shot", "fact");
  await page.screenshot({ path: info.outputPath("lights-phone.png") });
  const still = await canvas(page).evaluate((c: HTMLCanvasElement) => c.toDataURL("image/jpeg", 0.4));
  await page.waitForTimeout(500);
  expect(await canvas(page).evaluate((c: HTMLCanvasElement) => c.toDataURL("image/jpeg", 0.4))).toBe(still);
  await page.getByTestId("scene-skip").click();
  await expect(dialog).toHaveCount(0);
});

test("with filmed scenes on celebrations only there is no picture, and the lost over still counts and is told", async ({ page }) => {
  test.setTimeout(900_000);
  await page.addInitScript(() => localStorage.setItem("lcxxvi-scenes", "parties"));
  const due = called(page);
  await matchNamed(page, LIGHTS);
  await expect(page.locator(".over").first()).toContainText("/ 20 overs");
  await bowl(page, 38);
  expect(due()).toBe(false);
  await expect(page.locator(".over").first()).toContainText("/ 19 overs");
  await openMatchTab(page, "Commentary");
  await expect(page.getByText("The lights went out. One over lost for each side.").first()).toBeVisible();
  await openMatchTab(page, "Ground");
  await playToTheEnd(page);
  await openMatchTab(page, "Report");
  await expect(page.locator("section.result")).toBeVisible();
  await expect(page.getByTestId("moment-line")).toHaveText(/^The lights went out\. It was after the \d+th over of the first innings\. Each side lost one over\.$/);
});
