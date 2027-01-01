import { expect, test } from "@playwright/test";
import { clubKit } from "../../apps/web/src/club-art/kit.js";
import { RED_HAIR, RED_SKIN } from "../../apps/web/src/world/player-visuals.js";
import { playOn, playOwnMatch } from "../helpers/tiered-v27-page.js";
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
    for (const [id, name] of [["p465", "Julian Penwright"], ["p464", "Harry Penwright"]] as const) await expect(page.getByTestId(`tiered-squad-${id}`).getByRole("button", { name, exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Squad", exact: true }).first().click();
    // The club's red, its royal blue and the pink of the cap, in the banner over the squad, whose drawings load a moment later.
    const kit = clubKit("team-24", "Brighton Dads and Lads", undefined), banner = page.locator(".club-banner").first();
    await expect(banner.locator("svg")).toHaveCount(3, { timeout: 30_000 });
    const art = (await banner.innerHTML()).toLowerCase();
    expect(kit.cap!.base).toBe("#f283b2");
    for (const colour of [kit.palette.main, kit.palette.trim, kit.cap!.base]) expect(art.includes(colour.toLowerCase()), colour).toBe(true);
    await banner.scrollIntoViewIfNeeded();
    await page.screenshot({ path: info.outputPath("club.png") });
    // Both are drawn with red hair on their own pages, and a team-mate is not.
    for (const [id, name, red] of [["p465", "Julian Penwright", true], ["p464", "Harry Penwright", true], ["p472", "Anthony Mazzoni", false]] as const) {
      await page.locator(`#tiered-player-link-squad-${id}`).click();
      await expect(page.getByRole("heading", { name: `Player: ${name}` })).toBeVisible({ timeout: 60_000 });
      const portrait = page.locator(".tier-player-hero .player-portrait");
      await expect(portrait.locator("path").nth(5)).toBeAttached();
      const drawn = await portrait.innerHTML();
      expect([drawn.includes(RED_HAIR), drawn.includes(RED_SKIN)], name).toEqual([red, red]);
      await portrait.screenshot({ path: info.outputPath(`portrait-${id}.png`) });
      await page.screenshot({ path: info.outputPath(`page-${id}.png`) });
      // The one Julian Penwright is the star keeper, not a man on the club's list.
      if (id === "p465") {
        await expect(page.locator("main")).toContainText(/wicket-?\s?keeper|keeper/i);
        await expect(page.getByTestId("tiered-player-listed")).toHaveCount(0);
      }
      await page.getByRole("button", { name: /^Back to / }).click();
    }
    const history = page.getByTestId("tiered-club-history");
    await history.evaluate((el) => { for (let at: Element | null = el; at; at = at.parentElement) if (at instanceof HTMLDetailsElement) at.open = true; });
    await expect(history).toContainText("founded in 1842");
    await expect(history.getByRole("listitem")).toHaveCount(5);
    await history.scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: info.outputPath("history.png") });
    if (width > 1000) {
      // And on the match screen, once one of them is in the middle.
      await page.getByTestId("tiered-nav-home").click();
      await playOwnMatch(page);
      const red = page.locator(`.player-portrait:has(path[fill="${RED_HAIR}"])`);
      expect(await playOn(page, "Next delivery", { stop: async () => (await red.count()) > 0 })).toBe("STOPPED");
      await expect(page.locator("body")).toContainText("Penwright");
      await page.screenshot({ path: info.outputPath("match.png") });
    }
    expect(errors).toEqual([]);
  });
}
