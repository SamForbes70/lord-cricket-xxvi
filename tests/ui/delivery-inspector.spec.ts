import { expect, test, type Page } from "@playwright/test";
import { openMatchTab } from "../helpers/match-tabs.js";
import { acceptReviews, untilExplained } from "../helpers/accept-reviews.js";

test.beforeEach(({ page }) => acceptReviews(page));

/**
 * P1 item 2: the "Why did that happen?" delivery inspector (apps/web/src/match/DeliveryInspector.tsx,
 * docs/design/DELIVERY_INSPECTOR.md). From the live match commentary, a ball's "Why?" button opens a dialog with the
 * inputs the engine used, the whole-ball chances and each drawn step. It works from the keyboard, returns focus, reads
 * the same with reduced motion, changes nothing in the match and logs no console error.
 */

async function startToReady(page: Page) {
  await page.goto("/#exhibition");
  await expect(page.getByRole("button", { name: "Confirm XIs and start" })).toBeEnabled({ timeout: 30_000 });
  await page.getByRole("button", { name: "Confirm XIs and start" }).click();
  await expect(page.locator("#decision")).toHaveAttribute("data-phase", "TOSS");
  await page.getByRole("button", { name: "Call heads" }).click();
  await expect(page.locator("#decision")).toHaveAttribute("data-phase", "AWAITING_INNINGS", { timeout: 30_000 });
  await page.getByRole("button", { name: "Bat first" }).click();
  for (let pick = 0; pick < 3; pick++) {
    await expect(page.locator("#decision")).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
    await page.locator("#decision button[data-candidate]:not([disabled])").first().click();
  }
  await expect(page.locator("#decision")).toHaveAttribute("data-phase", "READY", { timeout: 30_000 });
  await expect(page.locator("#decision")).toHaveAttribute("aria-busy", "false");
}

async function bowl(page: Page, balls: number) {
  const decision = page.locator("#decision");
  for (let ball = 0; ball < balls; ball += 1) {
    await expect(decision).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
    // Match seeds vary: a wicket or the end of an over leaves a choice, so take the first offered choice.
    for (let n = 0; n < 20; n += 1) {
      if (await decision.getByRole("button", { name: "Next delivery", exact: true }).isEnabled().catch(() => false)) break;
      await decision.locator("button:not([disabled])").first().click();
      await expect(decision).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
    }
    await decision.getByRole("button", { name: "Next delivery", exact: true }).click();
  }
  await expect(decision).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
}

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`P1 delivery inspector explains a ball from the keyboard (${reducedMotion} motion)`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    const consoleErrors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") consoleErrors.push(message.text());
    });
    page.on("pageerror", (error) => consoleErrors.push(String(error)));

    await startToReady(page);
    await bowl(page, 3);
    await untilExplained(page, () => bowl(page, 1));

    const why = page.getByTestId("why-button").first();
    await openMatchTab(page, "Commentary");
    await expect(why).toBeVisible();
    await expect(why).toHaveAccessibleName(/^Why\? Explain ball \d+\.\d+ of innings 1$/);
    const eventsBefore = await page.locator("#decision").getAttribute("data-phase");

    // Keyboard: focus the button and press Enter.
    await why.focus();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog", { name: "Why did that happen?" });
    await expect(dialog).toBeVisible();
    await expect(page.getByRole("heading", { name: "Why did that happen?" })).toBeFocused();

    // The ball, the factors, the whole-ball chances and the drawn steps.
    await expect(dialog.getByTestId("inspector-ball")).toContainText(/Innings 1, over \d+, ball \d+: .+ facing .+\. Result: /, { timeout: 30_000 });
    const outcomes = dialog.getByTestId("inspector-outcomes");
    await expect(outcomes.locator("tbody tr")).toHaveCount(8);
    await expect(outcomes.locator("tbody tr[data-realised]")).toHaveCount(1);
    await expect(outcomes).toContainText("This ball");
    const chances = await outcomes.locator("tbody td.num").allTextContents();
    const total = chances.map((t) => t.startsWith("under") ? 0 : Number.parseFloat(t)).reduce((a, b) => a + b, 0);
    expect(total).toBeGreaterThan(99.4);
    expect(total).toBeLessThan(100.6);
    const stages = dialog.getByTestId("inspector-stages").locator(":scope > li");
    expect(await stages.count()).toBeGreaterThanOrEqual(2);
    await expect(stages.first()).toContainText("Where the ball landed");
    const factors = dialog.getByTestId("inspector-factors");
    for (const label of ["Phase", "Defence", "Timing", "Power", "Control", "Movement", "Fatigue", "Bowling plan", "Batting plan", "Pitch seam", "Pitch turn", "Field", "Match engine"]) {
      await expect(factors.getByText(label, { exact: true })).toBeVisible();
    }
    await expect(factors).toContainText("no form input");
    await expect(dialog.getByTestId("inspector-check")).toContainText("this ball comes out exactly the same");

    // Keyboard into a step: Tab reaches the Close button and the first step's summary; Enter opens it.
    await page.keyboard.press("Tab");
    await expect(dialog.getByRole("button", { name: "Close" })).toBeFocused();
    await page.keyboard.press("Tab");
    const firstSummary = stages.first().locator("summary");
    await expect(firstSummary).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(stages.first().locator("details")).toHaveAttribute("open", "");
    await expect(stages.first().locator("table tbody tr")).not.toHaveCount(0);
    await expect(stages.first()).toContainText("Drawn");

    // No animation or transition runs inside the dialog, with or without reduced motion.
    expect(await dialog.evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0);

    await page.screenshot({ path: test.info().outputPath(`inspector-${reducedMotion}.png`), fullPage: false });

    // Escape closes it and focus returns to the button that opened it. Nothing in the match changed.
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(why).toBeFocused();
    await expect(page.locator("#decision")).toHaveAttribute("data-phase", eventsBefore ?? "READY");

    expect(consoleErrors).toEqual([]);
  });
}
