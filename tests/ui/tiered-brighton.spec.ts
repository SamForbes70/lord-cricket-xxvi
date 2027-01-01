import { expect, test } from "@playwright/test";
import { clubKit } from "../../apps/web/src/club-art/kit.js";
import { dryStart } from "./tiered-career-helpers.js";

/** Owner request 22 on the page: a new career's tier 3 has Brighton Dads and Lads, with its colours, pink cap, history and both Penwrights. */
test.use({ serviceWorkers: "block" });

for (const [width, height] of [[1366, 768], [390, 844]] as const) {
  test(`a new career can be started with Brighton Dads and Lads at ${width}x${height}`, async ({ page }, info) => {
    test.setTimeout(600_000);
    await page.setViewportSize({ width, height });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await dryStart(page);
    await page.goto("/#tiered-career");
    const button = page.getByTestId("tiered-club-team-24");
    await expect(button).toBeEnabled({ timeout: 60_000 });
    await expect(button).toContainText("Brighton Dads and Lads");
    await expect(page.getByTestId("tiered-names-note")).toContainText("Brighton Dads and Lads, in tier 3, have their own names.");
    await button.click();
    await expect(page.getByTestId("tiered-status")).toContainText("Season 1 (2027), tier 3.", { timeout: 240_000 });
    await expect(page.locator("body")).toContainText("Brighton Dads and Lads");
    for (const [id, name] of [["p465", "Julian Penwright"], ["p467", "Harry Penwright"]] as const) await expect(page.getByTestId(`tiered-squad-${id}`).getByRole("button", { name })).toBeVisible();
    await page.getByRole("button", { name: "Squad", exact: true }).first().click();
    // The club's red, its royal blue and the pink of the cap, in the banner over the squad, whose drawings load a moment later.
    const kit = clubKit("team-24", "Brighton Dads and Lads", undefined), banner = page.locator(".club-banner").first();
    await expect(banner.locator("svg")).toHaveCount(3, { timeout: 30_000 });
    const art = (await banner.innerHTML()).toLowerCase();
    expect(kit.cap!.base).toBe("#f283b2");
    for (const colour of [kit.palette.main, kit.palette.trim, kit.cap!.base]) expect(art.includes(colour.toLowerCase()), colour).toBe(true);
    await banner.scrollIntoViewIfNeeded();
    await page.screenshot({ path: info.outputPath("club.png") });
    const history = page.getByTestId("tiered-club-history");
    await history.evaluate((el) => { for (let at: Element | null = el; at; at = at.parentElement) if (at instanceof HTMLDetailsElement) at.open = true; });
    await expect(history).toContainText("founded in 1842");
    await expect(history.getByRole("listitem")).toHaveCount(5);
    await history.scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: info.outputPath("history.png") });
    expect(errors).toEqual([]);
  });
}
