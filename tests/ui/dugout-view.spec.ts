import { expect, test } from "@playwright/test";
import { acceptReviews } from "../helpers/accept-reviews.js";

test.beforeEach(({ page }) => acceptReviews(page));

/**
 * E3: during an innings the score, the situation, the ball, the players and the decision fit one screen at
 * 1366 by 768, and each group of panels is one click away, in a tab over the ground.
 */
test("the decision fits the screen and the tabs reach each group of panels", async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/#title");
  await page.getByRole("button", { name: /QUICK MATCH/i }).click();
  const decision = page.locator("#decision");
  await expect(decision.getByRole("button").first()).toBeVisible({ timeout: 30_000 });
  // Take the first offered choice until play is under way and the next step is a delivery.
  for (let n = 0; n < 20; n += 1) {
    if (await decision.getByRole("button", { name: "Next delivery" }).isEnabled().catch(() => false)) break;
    await decision.locator("button:not([disabled])").first().click();
    await expect(decision).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
  }
  await decision.getByRole("button", { name: "Next delivery" }).click();
  await expect(decision).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
  // Match seeds vary, so that ball can be a wicket and leave a batter to choose (seen on hosted Windows CI, run
  // 45009992794). Answer any such question so the screen is measured in its usual state: the next ball is ready.
  for (let n = 0; n < 20; n += 1) {
    if (await decision.getByRole("button", { name: "Next delivery" }).isEnabled().catch(() => false)) break;
    await decision.locator("button:not([disabled])").first().click();
    await expect(decision).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
  }
  await expect(decision.getByRole("button", { name: "Next delivery" })).toBeEnabled();

  // Everything the captain needs for the next ball is inside the first screen.
  for (const zone of [page.getByTestId("scorestrip"), page.getByTestId("situation-strip"), page.getByRole("region", { name: "This ball" }), decision, page.getByTestId("match-tabs"), page.getByRole("region", { name: "Match pace" })]) {
    const box = await zone.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.y + box!.height).toBeLessThanOrEqual(768);
  }

  // Each tab shows its group's first panel in the ground's place; the score and the decision stay where they were.
  const tabs = page.getByRole("tablist", { name: "Match sections" });
  const place = async () => [await decision.boundingBox(), await tabs.boundingBox()];
  const before = await place();
  const groups: [tab: string, panel: ReturnType<typeof page.locator>][] = [
    ["Tactics", page.getByRole("heading", { name: "Tactics", exact: true })],
    ["Field", page.getByTestId("live-field-svg")],
    ["Scorecard", page.getByRole("heading", { name: "Scorecard", exact: true })],
    ["Commentary", page.locator("#match-panel-commentary")],
    ["Analysis", page.locator("#match-panel-analysis")],
    ["Settings", page.getByRole("region", { name: "Who captains" })],
    ["Saves", page.getByRole("region", { name: "Save files" })],
  ];
  for (const [name, panel] of groups) {
    await expect(panel).not.toBeInViewport();
    await tabs.getByRole("tab", { name, exact: true }).click();
    await expect(tabs.getByRole("tab", { name, exact: true })).toHaveAttribute("aria-selected", "true");
    if (name === "Tactics") await panel.scrollIntoViewIfNeeded();
    await expect(panel).toBeInViewport({ timeout: 10_000 });
    await expect(page.getByTestId("scorestrip")).toBeInViewport({ ratio: 1 });
    expect(await place()).toEqual(before);
    // One field at a time: the ground's drawing goes when a tab takes its place.
    await expect(page.getByTestId("match-canvas")).toBeHidden();
  }
  // The arrow keys move along the tabs, as in any tab list.
  await tabs.getByRole("tab", { name: "Saves" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(tabs.getByRole("tab", { name: "Ground" })).toBeFocused();
  await expect(page.getByTestId("match-canvas")).toBeVisible();

  // The existing skip link brings the captain back to the decision.
  await page.getByRole("link", { name: "Skip to next decision" }).focus();
  await page.keyboard.press("Enter");
  await expect(decision).toBeInViewport({ timeout: 10_000 });
  // The link must not change the route: the match is still on screen and focus is on the decision heading.
  expect(new URL(page.url()).hash).toBe("#exhibition");
  await expect(decision.getByRole("heading").first()).toBeFocused();
  await expect(decision.getByRole("button", { name: "Next delivery" })).toBeVisible();
});
