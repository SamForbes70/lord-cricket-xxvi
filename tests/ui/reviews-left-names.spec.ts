import { expect, test } from "@playwright/test";
import { dryStart } from "./tiered-career-helpers.js";

// Two of the longest club names in the three-tier world: the reviews left ran over the last six balls beside them.
for (const [width, height] of [[1366, 768], [1920, 1080], [390, 844]] as const)
  test(`the reviews left stay clear of the last six balls with long club names at ${width}x${height}`, async ({ page }, info) => {
    test.setTimeout(240_000);
    await page.setViewportSize({ width, height });
    await dryStart(page);
    await page.goto("/#tiered-career");
    await page.getByTestId("tiered-club-team-24").click({ timeout: 60_000 });
    await page.getByRole("button", { name: /^Play match/ }).first().click({ timeout: 60_000 });
    const left = page.getByTestId("reviews-left"), balls = page.locator(".last-six");
    await expect(left).toContainText("Brighton Dads and Lads 2", { timeout: 60_000 });
    await expect(balls).toBeVisible();
    const [a, b] = [(await left.boundingBox())!, (await balls.boundingBox())!];
    await page.screenshot({ path: info.outputPath("reviews-left.png") });
    expect(a.x + a.width <= b.x || a.y + a.height <= b.y || b.y + b.height <= a.y, JSON.stringify([a, b])).toBe(true);
  });
