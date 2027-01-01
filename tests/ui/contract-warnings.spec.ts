import { expect, test, type Page } from "@playwright/test";
import { skipTheParty } from "./contract-warning-helpers.js";

/** Opens a new eight-team career at the first match of season 1, where the contract warning stands. */
async function newCareer(page: Page) {
  await skipTheParty(page);
  await page.goto("/#career");
  await page.getByRole("button", { name: /Aster Harbour/i }).click();
  await expect(page.getByTestId("contract-warning")).toBeVisible({ timeout: 30_000 });
}
const saved = (page: Page) => expect(page.locator(".save-badge strong")).toHaveText("Saved", { timeout: 30_000 });
const leaverIds = (page: Page, panel: string) =>
  page.getByTestId(panel).getByTestId(/^contract-leaver-/).evaluateAll((rows) => rows.map((row) => row.getAttribute("data-testid")!.replace("contract-leaver-", "")));
/** The players whose contract the Contracts screen itself says is expiring. */
const expiringOnContracts = (page: Page) =>
  page.getByTestId("managed-contracts-panel").getByTestId(/^managed-contract-/).filter({ hasText: "Expiring after this season" })
    .evaluateAll((rows) => rows.map((row) => row.getAttribute("data-testid")!.replace("managed-contract-", "")));

test("the first match waits until the player has seen who is leaving", async ({ page }) => {
  await newCareer(page);
  const panel = page.getByTestId("contract-warning");
  await expect(panel).toContainText("closes when you move on to the first match");
  const named = await leaverIds(page, "contract-warning");
  expect(named.length).toBeGreaterThan(0);
  const first = panel.getByTestId(`contract-leaver-${named[0]}`);
  await expect(first).toContainText(/Batter|Bowler|All-rounder|Keeper/);
  await expect(first.getByTestId("player-score")).toHaveAccessibleName(/^Score \d+ out of 100, (gun|very good|good|handy|raw)$/);
  await expect(first).toContainText("best XI");

  // No way into a match before the choice, whichever button the first round shows.
  const matchButtons = page.getByTestId("clubhouse-lead").getByRole("button", { name: /^(Advance to match day|Simulate match|Play match)$/ });
  expect(await matchButtons.count()).toBeGreaterThan(0);
  for (const button of await matchButtons.all()) await expect(button).toBeDisabled();

  // Review contracts opens the Contracts screen, which lists the same players as expiring.
  await panel.getByRole("button", { name: "Review contracts" }).click();
  await expect(page.getByTestId("contracts-screen")).toBeVisible();
  expect((await expiringOnContracts(page)).sort()).toEqual([...named].sort());
  await page.getByRole("button", { name: "Clubhouse", exact: true }).click();

  await page.getByTestId("contract-warning").getByRole("button", { name: "Play on without renewing" }).click();
  await expect(page.getByTestId("contract-warning")).toHaveCount(0);
  for (const button of await matchButtons.all()) await expect(button).toBeEnabled();
  await page.reload();
  await expect(matchButtons.first()).toBeEnabled({ timeout: 30_000 });
  await expect(page.getByTestId("contract-warning")).toHaveCount(0);
});

test("renewing the best XI signs those players, and closing the season names everyone else first", async ({ page }) => {
  test.setTimeout(600_000);
  await newCareer(page);
  const panel = page.getByTestId("contract-warning");
  const before = await leaverIds(page, "contract-warning");
  const eleven = await panel.locator("li[data-eleven]").evaluateAll((rows) => rows.map((row) => row.getAttribute("data-testid")!.replace("contract-leaver-", "")));
  expect(eleven.length).toBeGreaterThan(0);
  await panel.getByRole("button", { name: "Renew my best XI at the asking wage" }).click();
  await expect(page.getByTestId("contract-warning-result")).toContainText(`${eleven.length} of ${eleven.length} renewed`, { timeout: 30_000 });
  await saved(page);
  const staying = new Set(eleven);
  const leaving = before.filter((id) => !staying.has(id));
  expect(leaving.length).toBeGreaterThan(0);
  expect((await leaverIds(page, "contract-warning")).sort()).toEqual([...leaving].sort());
  await panel.getByRole("button", { name: "Play on without renewing" }).click();

  for (let round = 1; round <= 14; round += 1) {
    const advance = page.getByRole("button", { name: "Advance to match day" });
    if (await advance.isVisible()) {
      await advance.click();
      await saved(page);
    }
    await page.getByRole("button", { name: "Simulate match" }).click();
    await expect(page.getByText(`Your club has played ${round} of 14 matches.`, { exact: true })).toBeVisible({ timeout: 60_000 });
    await saved(page);
  }

  // Asking to close the season only shows the list. "Not yet" changes nothing.
  await page.getByTestId("rollover-next-season-btn").click();
  await expect(page.getByTestId("season-close-warning")).toBeVisible();
  expect((await leaverIds(page, "season-close-warning")).sort()).toEqual([...leaving].sort());
  await page.getByRole("button", { name: "Not yet" }).click();
  await expect(page.getByTestId("season-close-warning")).toHaveCount(0);
  await expect(page.getByTestId("career-masthead-subtitle")).toContainText("Season 1 (2027)");

  await page.getByTestId("rollover-next-season-btn").click();
  await page.getByTestId("confirm-close-season").click();
  await expect(page.getByTestId("career-masthead-subtitle")).toContainText("Season 2 (2028)", { timeout: 30_000 });

  // Everyone who left was on the list, and the renewed players are still here (a retirement is the one other way out).
  await page.getByRole("button", { name: "Office", exact: true }).click();
  const squad = new Set(await page.getByTestId("managed-contracts-panel").getByTestId(/^managed-contract-/).evaluateAll((rows) => rows.map((row) => row.getAttribute("data-testid")!.replace("managed-contract-", ""))));
  for (const id of leaving) expect(squad.has(id), id).toBe(false);
  expect(eleven.filter((id) => squad.has(id)).length).toBeGreaterThan(0);
});
