import { expect, test, type Page } from "@playwright/test";
import { openMatchTab } from "../helpers/match-tabs.js";
import { acceptReviews } from "../helpers/accept-reviews.js";

test.beforeEach(({ page }) => acceptReviews(page));

// Against the computer captain, its plan for the ball to come cannot be read anywhere on the page before that ball is
// bowled (apps/web/src/match/other-side-plans.ts). The rule itself is checked in tests/unit/other-side-plans.test.ts.

const decision = (page: Page) => page.locator("#decision");
const settled = (page: Page) => expect(decision(page)).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
const BOWLING_PLAN = / will bowl (?:yorkers|full|a good length|short|their own choice)\b/, BATTING_PLAN = / will bat /;

async function untilReady(page: Page): Promise<void> {
  for (let n = 0; n < 20; n += 1) {
    await settled(page);
    const phase = await decision(page).getAttribute("data-phase");
    if (phase === "READY") return;
    if (phase === "TOSS") await page.getByRole("button", { name: "Call heads" }).click();
    else if (phase === "AWAITING_INNINGS") await page.getByRole("button", { name: "Bat first" }).click();
    else await decision(page).locator("button[data-candidate]:not([disabled])").first().click();
  }
  throw new Error("no ball to bowl");
}

test("the computer captain's next plan is not on the page before the ball it is for", async ({ page }) => {
  test.setTimeout(300_000);
  await page.goto("/#title");
  await page.getByRole("button", { name: /Quick match/i }).click();
  await untilReady(page);
  const panel = page.getByTestId("match-commentary-panel"), tactics = page.locator("section.tactics");
  const weBat = (await tactics.getByTestId("bowling-owner-note").count()) > 0;
  const theirs = weBat ? BOWLING_PLAN : BATTING_PLAN;
  const theirRows = weBat ? ["BOWLING_LINE", "BOWLING_LENGTH", "BOWLING_EFFORT"] : ["BATTING_AGGRESSION", "BATTING_INTENT"];
  test.info().annotations.push({ type: "side", description: weBat ? "batting" : "bowling" });
  let released = 0;
  // Their captain may keep one batting plan for a while, so this plays on until one has been used and can be read.
  for (let ball = 0; ball < 25 && (ball < 10 || (!weBat && released === 0)); ball += 1) {
    // The closed controls and the briefing do not say it either.
    const closed = weBat ? ["Effort", "Line"].map((label) => tactics.getByLabel(label, { exact: true })) : await tactics.locator("select[aria-label^='Aggression for']").all();
    for (const control of closed) {
      await expect(control).toBeDisabled();
      expect(await control.evaluate((e) => (e as HTMLSelectElement).textContent)).toBe("Not shown");
    }
    for (const row of theirRows) await expect(page.getByTestId(`control-guide-${row}`).locator("td").nth(1)).toHaveText("Not shown");
    expect(await page.locator(`[data-testid^='apply-preset-${weBat ? "BOWL" : "BAT"}_']`).filter({ hasText: "In use" }).count()).toBe(0);
    // The notes hold none of their plans made since the last ball.
    const labels = await panel.locator(".commentary-ball").allTextContents();
    const notes = await panel.locator(".captains-notes li").allTextContents();
    const now = labels.length === 0 ? "Before the first ball" : `After ${labels[0]}`;
    if (labels.length < 2 || labels[0] !== labels[1]) expect(notes.filter((note) => note.startsWith(`${now} `) && theirs.test(note)), now).toEqual([]);
    released = notes.filter((note) => theirs.test(note)).length;
    await decision(page).getByRole("button", { name: ball < 10 ? "Next delivery" : "Finish over", exact: true }).click();
    await untilReady(page);
  }
  // A batting plan is there to read once a ball has been faced with it. Where the bowler chooses the ball (ADR 051), their
  // bowling plan stays back until the match is over: it would say which way the bowler is leaning.
  if (weBat) { expect(released).toBe(0); return; }
  expect(released).toBeGreaterThan(0);
  await openMatchTab(page, "Commentary");
  await expect(panel.locator(".captains-notes summary")).toBeVisible();
});
