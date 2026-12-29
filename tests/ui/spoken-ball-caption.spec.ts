import { expect, test, type Page } from "@playwright/test";
import { acceptReviews, reviewsAccepted } from "../helpers/accept-reviews.js";

test.beforeEach(({ page }) => acceptReviews(page));

/**
 * The spoken per-ball caption (apps/web/src/match/ball-announcement.ts). A screen reader hears each ball once, as a
 * sentence: who bowled to whom, what happened and the score. CP13's rules still hold: one announcement per ball, none
 * while a run of balls plays and one when it ends, no ball said twice (the visible audio caption is not a live region),
 * and focus is not moved by the announcement.
 */

async function settle(page: Page) {
  await expect(page.locator("#decision")).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
}

/** Picks the first offered batter or bowler until a ball can be bowled. */
async function toReady(page: Page) {
  for (let guard = 0; guard < 6; guard++) {
    await settle(page);
    if ((await page.locator("#decision").getAttribute("data-phase")) === "READY") return;
    await page.locator("#decision button[data-candidate]:not([disabled])").first().click();
  }
  await expect(page.locator("#decision")).toHaveAttribute("data-phase", "READY", { timeout: 30_000 });
}

/** Every text the announcer has held, in order, recorded as the page changes it. */
async function recordAnnouncer(page: Page) {
  await page.evaluate(() => {
    const node = document.querySelector('[data-testid="match-announcer"]')!;
    const said: string[] = [];
    (window as unknown as { __said: string[] }).__said = said;
    new MutationObserver(() => said.push(node.textContent ?? "")).observe(node, { childList: true, characterData: true, subtree: true });
  });
}
const said = (page: Page) => page.evaluate(() => (window as unknown as { __said: string[] }).__said.slice());

const SENTENCE = /^.+ to .+, [a-z][^]*\. .+ \d+ for \d+( after \d+(\.\d)? overs?|, before the first legal ball)\./;

test("each ball is announced once as a sentence, a finished over once, and nothing moves focus", async ({ page }) => {
  test.setTimeout(180_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  await page.goto("/#exhibition");
  await expect(page.getByRole("button", { name: "Confirm XIs and start" })).toBeEnabled({ timeout: 30_000 });
  await page.getByRole("button", { name: "Confirm XIs and start" }).click();
  await expect(page.locator("#decision")).toHaveAttribute("data-phase", "TOSS");
  await page.getByRole("button", { name: "Call heads" }).click();
  await expect(page.locator("#decision")).toHaveAttribute("data-phase", "AWAITING_INNINGS", { timeout: 30_000 });
  await page.getByRole("button", { name: "Bat first" }).click();
  await toReady(page);

  const announcer = page.getByTestId("match-announcer");
  await expect(announcer).toHaveAttribute("role", "status");
  await expect(announcer).toHaveAttribute("aria-atomic", "true");
  // Before any ball: the toss and the openers are decisions, not news on the field, so nothing has been announced.
  await expect(announcer).toHaveText("");
  await recordAnnouncer(page);

  const decision = page.locator("#decision");
  const spoken: string[] = [];
  const captions: string[] = [];
  for (let ball = 0; ball < 3; ball++) {
    await toReady(page);
    const revision = await decision.getAttribute("data-revision");
    const before = (await said(page)).length;
    const next = decision.getByRole("button", { name: "Next delivery" });
    await next.focus();
    await page.keyboard.press("Enter");
    await expect(decision).not.toHaveAttribute("data-revision", revision!, { timeout: 30_000 });
    await settle(page);
    await expect.poll(async () => (await said(page)).length).toBe(before + 1);
    const text = (await announcer.textContent()) ?? "";
    expect(text, `ball ${ball + 1}`).toMatch(SENTENCE);
    expect(text).not.toMatch(/[\u2013\u2014]/);
    spoken.push(text);
    captions.push(((await page.getByTestId("audio-caption-banner").textContent()) ?? "").trim());
    // The announcement never takes focus: it stays on Next delivery, or the heading when the decision changed.
    const focused = await page.evaluate(() => {
      const active = document.activeElement;
      return { inAnnouncer: active?.closest('[data-testid="match-announcer"]') !== null, label: active?.textContent?.trim() ?? "", tag: active?.tagName ?? "" };
    });
    expect(focused.inAnnouncer).toBe(false);
    expect(focused.label === "Next delivery" || focused.tag === "H2").toBe(true);
  }
  // Three balls, three different sentences: none was said twice.
  expect(new Set(spoken).size).toBe(3);
  expect((await said(page)).length).toBe(3);

  // The visible caption keeps its own short text and is not announced.
  const caption = page.getByTestId("audio-caption-banner");
  await expect(caption).toBeVisible();
  await expect(caption).toContainText("Caption:");
  await expect(caption).not.toHaveAttribute("aria-live", /.+/);
  await expect(caption).not.toHaveAttribute("role", /.+/);

  // A finished over is one reply: at most one announcement when it settles, with the score.
  await toReady(page);
  const beforeOver = (await said(page)).length;
  const reviewsBefore = await reviewsAccepted(page);
  const revision = await decision.getAttribute("data-revision");
  await decision.getByRole("button", { name: "Finish over", exact: true }).click();
  await expect(decision).not.toHaveAttribute("data-revision", revision!, { timeout: 30_000 });
  await settle(page);
  await page.waitForTimeout(500);
  const afterOver = await said(page);
  // A review stops the over: the balls before it are one reply, and the ball it was about is another. Nothing is said twice.
  const reviewed = await reviewsAccepted(page) - reviewsBefore, news = afterOver.slice(beforeOver);
  expect(news.length).toBeGreaterThanOrEqual(1);
  expect(news.length).toBeLessThanOrEqual(1 + reviewed);
  expect(new Set(news).size).toBe(news.length);
  expect(afterOver[afterOver.length - 1]).toMatch(/\d+ for \d+ after \d+(\.\d)? overs?\./);
  console.log(`Spoken per-ball caption: ${JSON.stringify([...spoken, afterOver[afterOver.length - 1]])}`);
  console.log(`Visible audio caption, unchanged and not announced: ${JSON.stringify(captions)}`);
  expect(pageErrors).toEqual([]);
});
