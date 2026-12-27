import type { Page } from "@playwright/test";

/**
 * Stage 9B: a new three-tier career can lose any fixture to rain (5% each), and its draws follow from its random career
 * id. A spec that starts a career on the page and then needs matches with a ball bowled calls `dryStart` before the
 * page opens: the first career started gets this id, whose season 1 has no wash-out before round 8 in any tier (found
 * by trying ids in order). Every later id is random as usual, and the game's own code is unchanged.
 *
 * It rewrites the career worker's script on its way to the page, so the spec must keep the offline copy out of the way:
 * `test.use({ serviceWorkers: "block" })`, as every Firefox context already does.
 */
export const DRY_UUID = "9bdry000-0000-0072-0000-000000000000";

/** An id whose season 1 starts with a wash-out of team-17's round 1 fixture (found the same way). */
export const WET_UUID = "9bwet000-0000-0023-0000-000000000000";

/** Unticks the default names on the new-career page, for a spec that reads the invented names of clubs, grounds or players. */
export async function inventedNames(page: Page): Promise<void> {
  await page.getByTestId("tiered-names-default").uncheck({ timeout: 60_000 });
}

export async function dryStart(page: Page, uuid = DRY_UUID): Promise<void> {
  await page.route(/\/assets\/tiered-career\.worker[^/]*\.js$/, async (route) => {
    const response = await route.fetch();
    const patch = `\n;{const real=crypto.randomUUID.bind(crypto);let first=true;crypto.randomUUID=()=>{if(first){first=false;return ${JSON.stringify(uuid)};}return real();};}\n`;
    await route.fulfill({ response, body: `${await response.text()}${patch}` });
  }, { times: 1 });
}
