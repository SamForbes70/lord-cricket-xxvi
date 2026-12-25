import type { Page } from "@playwright/test";

/**
 * For specs that are not about contracts: answers "Play on without renewing" whenever the contract warning stands
 * between the test and its next step, as a player would. contract-warnings.spec.ts tests the warnings themselves.
 */
export async function playOnWithoutRenewing(page: Page): Promise<void> {
  await page.addLocatorHandler(page.getByTestId("contract-warning"), async (warning) => {
    await warning.getByRole("button", { name: "Play on without renewing" }).click();
  });
}

/** Closes a finished season, confirming the list of players who leave if there is one. */
export async function closeSeason(page: Page): Promise<void> {
  await page.getByTestId("rollover-next-season-btn").click();
  const confirm = page.getByTestId("confirm-close-season");
  if (await confirm.isVisible()) await confirm.click();
}
