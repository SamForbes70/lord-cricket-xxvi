import { expect, test, type Page } from "@playwright/test";
import { openV27Career, playOn, playOwnMatch } from "../helpers/tiered-v27-page.js";

/**
 * Owner request 20 on the page: a named cricketer's quirk shows on the player's page and on the player card in a match. The
 * freak ability is told for the user's own player only: at another club it would give a true rating away.
 */
test.use({ serviceWorkers: "block" });
// Jimmy Temple (batter) is at the user's club, and Regenald Kemp (fast bowler) at the club of its first match.
const SEED = "lcxxvi-quirk-125", TEMPLE = "p340", KEMP = "p468";

const card = (page: Page) => page.getByTestId("player-spot-card");
/** Plays on until this player is in the middle, sending Temple in as soon as a batter is asked for, and opens the card. */
async function openCard(page: Page, id: string) {
  const name = page.getByTestId(`player-spot-bar-${id}`);
  expect(await playOn(page, "Next delivery", { stop: async () => {
    const decision = page.locator("#decision"), temple = decision.locator(`button[data-candidate="${TEMPLE}"]:enabled`);
    if ((await decision.getAttribute("data-phase")) === "AWAITING_BATTER" && await temple.isVisible()) await temple.click({ timeout: 2_000 }).catch(() => undefined);
    return name.isVisible();
  } })).toBe("STOPPED");
  await name.click();
  await expect(card(page)).toBeVisible();
}

for (const [width, height] of [[1366, 768], [390, 844]] as const) {
  test(`a quirk shows on the player's page and the match's player card at ${width}x${height}`, async ({ page }, info) => {
    test.setTimeout(600_000);
    await page.setViewportSize({ width, height });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await openV27Career(page, SEED, { names: true, storage: { "lcxxvi-scenes": "off", "lcxxvi-review-time": "none" } });

    await page.getByTestId(`tiered-squad-${TEMPLE}`).getByRole("button", { name: "Jimmy Temple", exact: true }).click();
    await expect(page.getByTestId("tiered-player-quirk")).toContainText("Meditates at the non-striker's end.");
    await expect(page.getByTestId("tiered-player-freak")).toHaveText("Freak player of spin: reads it better than almost anyone.");
    await page.getByTestId("tiered-player-quirk").scrollIntoViewIfNeeded();
    await page.screenshot({ path: info.outputPath("page.png") });
    await page.getByRole("button", { name: /^Back to / }).click();

    await playOwnMatch(page);
    for (const id of [TEMPLE, KEMP]) {
      await openCard(page, id);
      const quirk = card(page).getByTestId("player-quirk");
      await quirk.scrollIntoViewIfNeeded();
      await expect(quirk).toBeInViewport({ ratio: 1 });
      if (id === TEMPLE) {
        await expect(quirk).toHaveText("Quirk: Meditates at the non-striker's end.");
        await expect(card(page).getByTestId("player-freak")).toContainText("Freak player of spin");
      } else {
        await expect(quirk).toHaveText("Quirk: Jogs to the boundary and back between overs, to \"stay loose\".");
        // "Stamina: Fresh" is how tired the bowler looks, for any bowler. The rating is what must not be told.
        await expect(card(page)).not.toContainText(/freak/i);
        await expect(card(page)).toContainText("Scouts' estimate");
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
      await page.screenshot({ path: info.outputPath(`card-${id}.png`) });
      await card(page).getByRole("button", { name: "Close the player card" }).click();
      await expect(card(page)).toHaveCount(0);
    }
    expect(errors).toEqual([]);
  });
}
