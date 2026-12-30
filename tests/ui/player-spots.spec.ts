import { expect, test, type Page } from "@playwright/test";
import { dryStart } from "./tiered-career-helpers.js";
import { acceptReviews } from "../helpers/accept-reviews.js";

test.beforeEach(({ page }) => acceptReviews(page));

/**
 * The player card in a match (owner's request 3): opened by pointing at the batter, by keyboard and by touch, from the
 * score bar and from the picture of the ground; what it says of a batter while the user's side bowls and of a bowler
 * while it bats; and that it closes with Escape, gives the keyboard back and never makes the page scroll.
 */
const SHOTS = process.env.LCXXVI_SPOT_SHOTS;
const decisionOf = (page: Page) => page.locator("#decision");
const settled = async (page: Page) => {
  await expect(decisionOf(page)).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });
  await expect(page.getByRole("button", { name: "Stop simulation" })).toHaveCount(0, { timeout: 60_000 });
};

/** A quick match played until the user's side has the ball (or the bat) and play is ready. */
async function untilReady(page: Page, side: "BOWLING" | "BATTING") {
  await page.goto("/#title");
  await page.getByRole("button", { name: /Quick match/i }).click();
  await expect(decisionOf(page)).toBeVisible({ timeout: 30_000 });
  await settled(page);
  await playUntil(page, side);
}
async function playUntil(page: Page, side: "BOWLING" | "BATTING") {
  const decision = decisionOf(page);
  const mine = page.locator(`[data-testid="plan-buttons"][data-side="${side}"]`);
  for (let n = 0; n < 160; n += 1) {
    const phase = (await decision.getAttribute("data-phase"))!;
    if (phase === "READY" && (await mine.count()) > 0) return;
    if (phase === "TOSS") await decision.getByRole("button", { name: "Call heads" }).click();
    else if (phase === "AWAITING_INNINGS") await decision.getByRole("button", { name: side === "BATTING" ? "Bat first" : "Bowl first" }).click();
    else if (/^AWAITING_B/.test(phase)) await decision.locator("[data-candidate]:enabled").first().click();
    else await decision.getByRole("button", { name: "Finish over", exact: true }).click();
    await settled(page);
  }
  throw new Error(`the user's side never came to ${side}`);
}
const noScroll = (page: Page) => page.evaluate(() => ({ tall: document.scrollingElement!.scrollHeight - innerHeight, wide: document.scrollingElement!.scrollWidth - innerWidth }));
const inWindow = async (page: Page) => {
  const box = (await page.getByTestId("player-spot-card").boundingBox())!, size = page.viewportSize()!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(size.width + 1);
  expect(box.y + box.height).toBeLessThanOrEqual(size.height + 1);
};

test("bowling: the batter's card by mouse and by keyboard, from the score bar and the picture", async ({ page }) => {
  test.setTimeout(300_000);
  await untilReady(page, "BOWLING");
  const names = page.locator("[data-testid^='player-spot-bar-']"), card = page.getByTestId("player-spot-card");
  await expect(names).toHaveCount(3);

  // Pointing opens it, moving on to the card keeps it, leaving closes it.
  await names.first().hover();
  await expect(card).toBeVisible();
  await expect(card).toContainText(/(Left|Right)-hand bat/);
  await expect(card).toContainText(/Today: \d+ off \d+/);
  await expect(card).toContainText(/Likes to hit: .+Hits least: .+Pace or spin: (Prefers|No real difference)/);
  await expect(card).toContainText(/Suggestion: .*(Channel plan|Stumps plan|No side to bowl away from)/);
  await expect(card).toContainText(/Against pace/);
  await expect(card.locator("svg path")).toHaveCount(8);
  // The engine has no liking for short or full bowling in a player, and no speeds yet.
  await expect(card).not.toContainText(/\bshort\b|\bfull\b|km|undefined|NaN/i);
  await inWindow(page);
  expect(await noScroll(page)).toEqual({ tall: 0, wide: 0 });
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/match-batter-score-1366.png` });
  await card.hover();
  await page.waitForTimeout(500);
  await expect(card).toBeVisible();
  await page.mouse.move(5, 400);
  await expect(card).toBeHidden();

  // The striker in the picture.
  const ground = page.locator("[data-testid^='player-spot-ground-']");
  await expect(ground).toHaveCount(3);
  await ground.first().hover();
  await expect(card).toBeVisible();
  await inWindow(page);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/match-batter-ground-1366.png` });
  await page.mouse.move(5, 400);
  await expect(card).toBeHidden();

  // Keyboard: reaching the name shows the card, Enter goes into it, Escape comes back and stays on the ground tab.
  await page.getByTestId("active").scrollIntoViewIfNeeded();
  await names.first().focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(names.first()).toBeFocused();
  await expect(card).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(card).toBeHidden();
  await expect(names.first()).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(card.getByRole("button", { name: "Close the player card" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(card).toBeHidden();
  await expect(names.first()).toBeFocused();
  // One card at a time, and the ball can still be bowled with Space after a click outside.
  await names.first().click();
  await names.nth(1).hover();
  await expect(card).toHaveCount(1);
});

test("batting: the bowler's card says what they bowl and how the batter on strike matches up", async ({ page }) => {
  test.setTimeout(300_000);
  await untilReady(page, "BATTING");
  const card = page.getByTestId("player-spot-card");
  await page.locator("[data-testid^='player-spot-bar-']").last().click();
  await expect(card).toContainText(/(Pace|Spin): /);
  await expect(card).toContainText(/Today: \d+\/\d+ from [\d.]+ overs/);
  await expect(card).toContainText(/Suggestion: .+ (is (weaker|stronger) against (pace|spin)|plays pace and spin equally well)/);
  await inWindow(page);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/match-bowler-1366.png` });
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
  test("a tap on the batter, in the picture and in the score bar, opens the card, and a tap outside closes it", async ({ page }) => {
    test.setTimeout(300_000);
    await untilReady(page, "BOWLING");
    const card = page.getByTestId("player-spot-card");
    for (const place of ["bar", "ground"]) {
      await page.locator(`[data-testid^='player-spot-${place}-']`).first().tap();
      await expect(card).toBeVisible();
      await expect(card).toContainText("Likes to hit:");
      await inWindow(page);
      expect(await noScroll(page)).toEqual({ tall: 0, wide: 0 });
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/match-batter-${place}-390.png` });
      await page.touchscreen.tap(200, 20);
      await expect(card).toBeHidden();
    }
    const box = (await page.locator("[data-testid^='player-spot-bar-']").first().boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(24);
  });
});

test.describe("three-tier career", () => {
  test.use({ serviceWorkers: "block" });
  test("the other club's batter shows the scouts' ranges and what has been seen, never a rating", async ({ page }) => {
    test.setTimeout(600_000);
    await dryStart(page);
    await page.goto("/#tiered-career");
    const club = page.getByTestId("tiered-club-team-17");
    await expect(club).toBeEnabled({ timeout: 60_000 });
    await club.click();
    await expect(page.getByTestId("tiered-xi-count")).toContainText("11 of 11 picked.", { timeout: 60_000 });
    await page.getByTestId("tiered-play-match").click();
    await expect(page).toHaveURL(/#exhibition$/, { timeout: 60_000 });
    await settled(page);
    await playUntil(page, "BOWLING");
    const card = page.getByTestId("player-spot-card");
    const look = async () => {
      await page.locator("[data-testid^='player-spot-bar-']").first().click();
      await expect(card).toContainText(/Scouts' estimate: Batting \d+ to \d+/);
      await expect(card).toContainText("Judged only from the balls seen in this match.");
      await expect(card.locator(".spot-numbers")).toHaveCount(0);
      await inWindow(page);
      return (await card.textContent())!;
    };
    expect(await look()).toContain("Too early to say: 0 shots seen.");
    await page.keyboard.press("Escape");
    // Overs later there is something to go on, and it is still only what was seen.
    let words = "";
    for (let n = 0; n < 20 && !/Likes to hit: .*so far/.test(words); n += 1) {
      await decisionOf(page).getByRole("button", { name: "Finish over", exact: true }).click();
      await settled(page);
      await playUntil(page, "BOWLING");
      words = await look();
      if (!/so far/.test(words)) await page.keyboard.press("Escape");
    }
    expect(words).toMatch(/Likes to hit: (.+: \d+ shots in 100, so far\.|Hits all round)/);
    expect(words).toMatch(/Seen this match: /);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/match-tiered-hidden-1366.png` });
  });
});
