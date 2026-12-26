import type { Page } from "@playwright/test";

/**
 * For specs that are not about contracts: answers "Play on without renewing" whenever the contract warning stands
 * between the test and its next step, as a player would, and skips the winners' party unless the test is there to watch
 * it. contract-warnings.spec.ts tests the warnings themselves.
 */
export async function playOnWithoutRenewing(page: Page, watchTheParty = false): Promise<void> {
  await page.addLocatorHandler(page.getByTestId("contract-warning"), async (warning) => {
    await warning.getByRole("button", { name: "Play on without renewing" }).click();
  });
  if (!watchTheParty) await skipTheParty(page);
}

/** For specs that are not about the winners' party: skips it whenever the club happens to win. filmed-scenes.spec.ts tests the party itself. */
export async function skipTheParty(page: Page): Promise<void> {
  await page.addLocatorHandler(page.locator("dialog").getByTestId("scene-skip"), async (skip) => { await skip.click(); });
}

/** Closes a finished season, confirming the list of players who leave if there is one. */
export async function closeSeason(page: Page): Promise<void> {
  await page.getByTestId("rollover-next-season-btn").click();
  const confirm = page.getByTestId("confirm-close-season");
  if (await confirm.isVisible()) await confirm.click();
}
