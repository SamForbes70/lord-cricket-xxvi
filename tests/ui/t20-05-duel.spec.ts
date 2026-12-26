import { expect, test, type Page } from "@playwright/test";
import { FIXTURE_OVER, ownFixture, written } from "../helpers/duel-balls.js";
import { openMatchTab } from "../helpers/match-tabs.js";
import { advance, installFeed, openMatch, settled, startFeed } from "../helpers/duel-feed.js";

/**
 * The bowling duel on the real match screen, from the written over in tests/fixtures/t20-05 (tests/helpers/duel-feed.ts):
 * the read-out and tag, the wicket replay, calling a ball, the bowler's card, and what the other side may not know.
 */
test.setTimeout(240_000);
const stadium = (page: Page) => page.getByTestId("stadium-view");
const panel = (page: Page) => page.getByTestId("plan-buttons");
const choice = (page: Page, n: number) => panel(page).locator(".plan-row button").nth(n - 1);
const readout = (page: Page) => page.getByTestId("ball-readout");
const noScroll = async (page: Page, step: string) => expect(await page.evaluate(() => ({ x: scrollX, y: scrollY, tall: document.scrollingElement!.scrollHeight - innerHeight, wide: document.scrollingElement!.scrollWidth - innerWidth })), step).toEqual({ x: 0, y: 0, tall: 0, wide: 0 });
const plans = (page: Page) => page.evaluate(() => window.__duel.plans as { variationId: string; length: string }[]);

test("the over plays with its speeds, names, tags and wicket replay, and nothing says so out loud twice", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await installFeed(page);
  await openMatch(page, true);
  // An older match shows none of it.
  await expect(readout(page)).toHaveCount(0);
  await expect(panel(page)).toContainText("Bowling plan");
  await startFeed(page, ownFixture);
  const tags = ["Picked it", "Played it as it came", "Picked it", null, "Set up and beaten!", "Played it as it came", "Set up and fooled!"];
  const speeds = ["139.1", "138.4", "139.8", "138.9", "144.2", "137.9", "140.3"];
  for (const [i, tag] of tags.entries()) {
    await advance(page);
    await expect(readout(page)).toContainText(speeds[i]!);
    if (i === 0) {
      // On the first ball the picture is still taking its size: no line of the read-out may come in again, late.
      const starts = await readout(page).evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.ready)).then(async () => {
        await new Promise((done) => setTimeout(done, 1200));
        return ["ball-speed", "ball-name"].map((c) => Number(el.querySelector(`.${c}`)!.getAnimations()[0]!.startTime));
      }));
      expect(Math.abs(starts[0]! - starts[1]!)).toBeLessThan(60);
    }
    if (tag) await expect(page.getByTestId("ball-tag")).toContainText(tag); else await expect(page.getByTestId("ball-tag")).toHaveCount(0);
    // One polite line, and the ball's words are at its end once.
    const said = page.getByTestId("match-announcer");
    await expect(said).toContainText(`${Math.round(Number(speeds[i]))} kilometres an hour.`);
    if (tag) expect((await said.textContent())!.split(tag)).toHaveLength(2);
    expect(await readout(page).evaluate((el) => el.closest("[aria-live], [role=status]") === null && el.getAttribute("aria-hidden"))).toBe("true");
    await noScroll(page, `ball ${i + 1}`);
  }
  await expect(page.getByTestId("match-canvas-text")).toContainText("In-seamer, 140.3 km/h. It pitched on a good length and moved in to the batter off the pitch.");
  await expect(stadium(page)).toHaveAttribute("data-state", "replay", { timeout: 15_000 });
  await expect(page.getByTestId("ball-replay")).toBeVisible();
  await expect(page.getByTestId("ball-replay").locator("li")).toHaveText(["Outswinger, good length", "Bouncer", "Outswinger, full toss"]);
  await expect(stadium(page)).toHaveAttribute("data-state", "set", { timeout: 20_000 });
  await expect(page.getByTestId("ball-replay")).toBeHidden();
  expect(errors).toEqual([]);
});

test("the tag never covers the four, six and wicket call", async ({ page }) => {
  await installFeed(page);
  await openMatch(page, true);
  const four = { batRuns: 4, runsScored: 4, boundary: "FOUR" as const, sector: 1 }, six = { batRuns: 6, runsScored: 6, boundary: "SIX" as const, trajectory: "AERIAL" as const, sector: 4 };
  await startFeed(page, { ...ownFixture, balls: [written("outswinger", "FULL", 1381, { result: four }), written("slower-ball", "FULL", 1120, { read: "FOOLED", result: six }), written("stock", "YORKER", 1604, { read: "FOOLED", result: { dismissalKind: "BOWLED" } })] });
  for (const size of [{ width: 1366, height: 768 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(size);
    await advance(page);
    if (size.width === 390) { await expect(page.getByTestId("ball-tag")).toContainText("Fooled, and it went for six"); }
    await expect(stadium(page)).toHaveAttribute("data-state", "done", { timeout: 15_000 });
    const overlap = await page.evaluate(() => {
      const a = document.querySelector('[data-testid="ball-readout"]')!.getBoundingClientRect();
      return [...Array.from(document.querySelectorAll(".stage-slot, .match-moment, .broadcast-stage"))].some((el) => { const b = el.getBoundingClientRect(); return b.width > 0 && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom; });
    });
    expect(overlap).toBe(false);
  }
  await advance(page);
  await expect(readout(page)).toContainText("Express pace");
});

test("a ball is called by keyboard and by touch, taken back, and leaving it alone sends nothing", async ({ page }) => {
  await installFeed(page);
  await openMatch(page, true);
  await startFeed(page, ownFixture);
  await advance(page);
  await expect(choice(page, 1)).toHaveText("Leave it to the bowler");
  await expect(choice(page, 1)).toHaveAttribute("aria-pressed", "true");
  expect(await plans(page)).toEqual([]);
  // Keyboard: C, the second ball, the first length.
  await page.keyboard.press("c"); await expect(panel(page)).toHaveAttribute("data-step", "BALL");
  await expect(panel(page).locator(".plan-row button")).toHaveText(["Straight ball", "Outswinger", "In-seamer", "Slower ball", "Bouncer"]);
  await page.keyboard.press("2"); await expect(panel(page)).toContainText("Curves away from the batter in the air.");
  await page.keyboard.press("Escape"); await expect(panel(page)).toHaveAttribute("data-step", "BALL");
  await expect(page.getByRole("tab", { name: "Ground" })).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("2"); await page.keyboard.press("1"); await settled(page);
  await expect(panel(page)).toContainText("Next ball: Outswinger, yorker");
  expect((await plans(page)).at(-1)).toMatchObject({ variationId: "outswinger", length: "YORKER" });
  await page.keyboard.press("c"); await settled(page);
  expect((await plans(page)).at(-1)).toMatchObject({ variationId: "bowlers-choice" });
  // By pointer, a plan for the spell; the call goes back to it.
  await choice(page, 3).click(); await settled(page);
  await expect(choice(page, 3)).toHaveAttribute("aria-pressed", "true");
  expect((await plans(page)).at(-1)).toMatchObject({ variationId: "plan-yorkers" });
  await page.getByRole("button", { name: "Call a ball" }).click(); await choice(page, 5).click();
  // A bouncer has one length, so there is still a second press before anything is sent.
  expect(await plans(page)).toHaveLength(3);
  await choice(page, 1).click(); await settled(page);
  await expect(panel(page)).toContainText("Next ball: Bouncer");
  await expect(panel(page)).toContainText("Then yorkers again.");
  await noScroll(page, "with a ball called");
});

for (const size of [{ width: 1366, height: 768 }, { width: 390, height: 844 }]) test(`one person running both sides reaches the batter's choices and the bowler's, ${size.width} by ${size.height}`, async ({ browser }) => {
  const context = await browser.newContext({ viewport: size, hasTouch: size.width < 500, serviceWorkers: "block" }), page = await context.newPage();
  await installFeed(page);
  await openMatch(page, true);
  await startFeed(page, ownFixture);
  await openMatchTab(page, "Settings");
  await page.getByLabel("Computer captain", { exact: true }).selectOption("");
  await openMatchTab(page, "Ground");
  // The buttons follow the batter, as in every match, with a way across to the bowler.
  await expect(panel(page)).toHaveAttribute("data-side", "BATTING");
  await expect(panel(page)).toContainText("Aggression");
  const place = async () => page.getByRole("button", { name: "Next delivery", exact: true }).boundingBox(), at = await place();
  await page.getByRole("button", { name: "Set the bowling" }).click();
  await expect(panel(page)).toHaveAttribute("data-side", "BOWLING");
  await expect(choice(page, 1)).toHaveText("Leave it to the bowler");
  expect(await plans(page)).toEqual([]);
  expect(await place()).toEqual(at);
  await page.getByRole("button", { name: "Call a ball" }).click(); await choice(page, 2).click(); await choice(page, 1).click(); await settled(page);
  await expect(panel(page)).toContainText("Next ball: Outswinger, yorker");
  expect((await plans(page)).at(-1)).toMatchObject({ variationId: "outswinger", length: "YORKER" });
  await noScroll(page, "both sides, a ball called");
  await page.getByRole("button", { name: "Set the batting" }).click();
  await expect(panel(page)).toHaveAttribute("data-side", "BATTING");
  // By keyboard: C goes across, C again calls, Escape steps back and then across again. Focus stays on the way across.
  await page.getByRole("button", { name: "Set the bowling" }).focus();
  await page.keyboard.press("Enter"); await expect(page.getByRole("button", { name: "Set the batting" })).toBeFocused();
  await page.keyboard.press("Escape"); await expect(panel(page)).toHaveAttribute("data-side", "BATTING");
  await page.keyboard.press("c"); await expect(panel(page)).toHaveAttribute("data-side", "BOWLING");
  await page.keyboard.press("c"); await expect(panel(page)).not.toContainText("Next ball:"); await settled(page); // A ball is called, so this takes it back.
  await page.keyboard.press("c"); await expect(panel(page)).toHaveAttribute("data-step", "BALL");
  await page.keyboard.press("Escape"); await expect(panel(page)).toHaveAttribute("data-step", "PLAN");
  // The Tactics tab names buttons that are there.
  await openMatchTab(page, "Tactics");
  await expect(page.getByTestId("ball-choice-note")).toContainText("press Bowling beside Next delivery, then Call a ball");
  await context.close();
});

test("the other side's bowler gives nothing away before the ball", async ({ page }) => {
  await installFeed(page);
  await openMatch(page, false);
  const sent = await startFeed(page, { ...ownFixture, own: false, order: { by: "CALLED", ball: { kind: "slower-ball", length: "FULL" }, then: { by: "BOWLER" } } });
  for (const v of sent) { expect(v.choice).toBeNull(); expect(JSON.stringify(v)).not.toContain("slower-ball"); }
  await advance(page); await advance(page);
  await expect(panel(page)).toHaveAttribute("data-side", "BATTING");
  await expect(page.getByRole("button", { name: "Call a ball" })).toHaveCount(0);
  // The Tactics tab does not send the player to buttons that are not there.
  await openMatchTab(page, "Tactics");
  await expect(page.getByTestId("ball-choice-note")).toHaveText("The bowler chooses each ball.");
  await openMatchTab(page, "Ground");
  const body = async () => (await page.content()).toLowerCase();
  expect(await body()).not.toMatch(/slower.ball|in-seamer|bouncer/);
  const open = async () => { await page.locator('[data-testid^="player-spot-bar-"]').last().click(); return page.getByTestId("bowler-balls"); };
  const card = await open();
  await expect(card).toContainText("Balls seen so far"); await expect(card).toContainText("Outswinger"); await expect(card).toContainText("fastest seen 139.1 km/h"); await expect(card).toContainText("Fresh");
  await expect(card).not.toContainText("Signature"); await expect(card).not.toContainText("%");
  await page.keyboard.press("Escape");
  await advance(page);
  await expect(await open()).toContainText("Signature");
});

test("the filmed replay waits until the balls that set up the wicket have been shown", async ({ page }) => {
  await installFeed(page);
  await openMatch(page, true);
  await startFeed(page, { ...ownFixture, balls: FIXTURE_OVER.slice(4), filmed: true });
  await advance(page); await advance(page); await advance(page);
  await expect(stadium(page)).toHaveAttribute("data-state", "replay", { timeout: 15_000 });
  const early = await page.evaluate(() => new Promise<boolean>((done) => {
    const look = () => {
      const state = document.querySelector<HTMLElement>("[data-testid=stadium-view]")!.dataset.state;
      if (document.querySelector("[data-testid=scene]")) done(state === "replay"); else if (state === "set") done(false); else requestAnimationFrame(look);
    };
    look();
  }));
  expect(early, "the filmed replay covered the set-up").toBe(false);
  await expect(page.getByTestId("scene")).toBeVisible({ timeout: 10_000 });
  await expect(page.getByTestId("ball-replay")).toBeHidden();
});

test("reduced motion draws the finished path and the finished replay at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await installFeed(page);
  await openMatch(page, true);
  await startFeed(page, { ...ownFixture, balls: FIXTURE_OVER.slice(4) });
  await advance(page);
  await expect(stadium(page)).toHaveAttribute("data-state", "static");
  await expect(page.getByTestId("ball-tag")).toBeVisible();
  expect(await readout(page).evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0);
  await advance(page); await advance(page);
  await expect(stadium(page)).toHaveAttribute("data-state", "replay-still");
  await expect(page.getByTestId("ball-replay")).toBeVisible();
});

for (const size of [{ width: 1366, height: 768 }, { width: 390, height: 844 }]) test(`it fits one screen and reads at 150% text, ${size.width} by ${size.height}`, async ({ browser }) => {
  const context = await browser.newContext({ viewport: size, hasTouch: size.width < 500, serviceWorkers: "block" }), page = await context.newPage();
  await installFeed(page);
  await openMatch(page, true);
  await startFeed(page, ownFixture);
  await page.evaluate(() => { const root = document.querySelector<HTMLElement>(".match-shell.text-scale-root")!; root.style.setProperty("--text-scale", "1.5"); root.style.fontSize = "1.5rem"; });
  for (let i = 0; i < 7; i += 1) await advance(page);
  await noScroll(page, "150% after the wicket");
  const cut = () => panel(page).evaluate((el) => [...Array.from(el.querySelectorAll<HTMLElement>("button, .plan-heading"))].filter((b) => b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 2).map((b) => b.textContent));
  expect(await cut()).toEqual([]);
  await page.getByRole("button", { name: "Call a ball" }).click(); expect(await cut()).toEqual([]);
  await choice(page, 2).click(); expect(await cut()).toEqual([]);
  await noScroll(page, "150% while calling");
  const inside = await readout(page).evaluate((el) => { const a = el.getBoundingClientRect(), b = el.closest(".match-panel-ground")!.getBoundingClientRect(); return a.top >= b.top && a.left >= b.left && a.right <= b.right + 1 && a.bottom <= b.bottom + 1; });
  expect(inside).toBe(true);
  await context.close();
});
