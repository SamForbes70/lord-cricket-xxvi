import { expect, test } from "@playwright/test";
import { dryStart } from "./tiered-career-helpers.js";

/**
 * Plan step 5, stage 5A (docs/pavilion/step5/STAGE5A_REPLAY_VIEWER.md, owner decision 41): the three-tier Results screen
 * opens a kept tier match in the replay viewer. A tier 3 club plays one match day on auto. On Results, every match of
 * the club's tier is kept and offers "View replay"; another tier's matches say they were not kept and offer none. The
 * viewer replays the match from the save (both innings, ball by ball), the eight-team delivery inspector explains a
 * ball, and Back returns to Results with the focus on the button that opened it. Viewing changes nothing in the save.
 */
// Stage 9B: the career must meet no wash-out here (see tiered-career-helpers.ts).
test.use({ serviceWorkers: "block" });

test("a kept tier match opens in the replay viewer, read only, and Back returns to Results", async ({ page }) => {
  test.setTimeout(600_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  await dryStart(page);
  await page.goto("/#tiered-career");
  const club = page.getByTestId("tiered-club-team-17");
  await expect(club).toBeEnabled({ timeout: 60_000 });
  await club.click();
  const status = page.getByTestId("tiered-status");
  await expect(status).toContainText("Season 1 (2027), tier 3.", { timeout: 60_000 });
  await page.getByTestId("tiered-advance").click();
  await expect(status).toContainText("Saved after the matches of Mon 1 March 2027.", { timeout: 240_000 });
  const statusBefore = await status.textContent();

  const nav = page.getByRole("navigation", { name: "Three-tier career navigation" });
  await nav.getByRole("button", { name: "Results", exact: true }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Results", exact: true })).toBeFocused();
  const results = page.getByTestId("tiered-results");
  await expect(results.locator("caption")).toHaveText("Tier 3 results this season, 4 of 56 played");
  await expect(results.locator("tbody tr td:last-child")).toHaveText(Array(4).fill("Kept in this save"));
  await expect(results.getByRole("button", { name: /^View replay, round 1: / })).toHaveCount(4);

  // Another tier: not kept, said plainly, and no replay offered.
  await page.getByRole("group", { name: "Tier" }).getByRole("button", { name: "Tier 2", exact: true }).click();
  await expect(results.locator("caption")).toHaveText("Tier 2 results this season, 4 of 56 played");
  await expect(results.locator("tbody tr td:nth-child(4)")).toHaveText(Array(4).fill("Not kept"));
  await expect(results.locator("tbody tr td:last-child")).toHaveText(Array(4).fill("Ball-by-ball not kept for this match"));
  await expect(results.getByRole("button", { name: /^View replay/ })).toHaveCount(0);

  // The club's own match, opened in the viewer.
  await page.getByRole("group", { name: "Tier" }).getByRole("button", { name: "Tier 3 (yours)", exact: true }).click();
  const ownRow = results.locator("tbody tr.managed-fixture");
  await expect(ownRow).toHaveCount(1);
  const open = ownRow.getByRole("button", { name: /^View replay, round 1: / });
  const openId = await open.getAttribute("id");
  await open.click();
  const viewer = page.getByTestId("tiered-replay");
  await expect(viewer).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole("heading", { level: 2, name: /^Match replay: round 1, / })).toBeFocused();
  await expect(viewer).toContainText("Mon 1 March 2027.");
  await expect(viewer).toContainText("The computer played this match.");
  await expect(viewer).toContainText("Replayed from this save:");
  await expect(viewer).toContainText("Viewing it changes nothing in the career.");
  const innings = viewer.getByTestId("tiered-replay-innings");
  await expect(innings).toHaveCount(2);
  await expect(innings.nth(0).locator("caption")).toHaveText(/^Innings 1: .+ \d+\/\d+ \(.+ overs\)$/);
  await expect(innings.nth(1).locator("caption")).toHaveText(/^Innings 2: .+ \d+\/\d+ \(.+ overs\)$/);
  expect(await innings.nth(0).locator("tbody tr").count()).toBeGreaterThan(60);
  await expect(innings.nth(0).locator("tbody tr").first().locator("td").first()).toHaveText("0.1");
  // Every table header has a scope and every control a name.
  expect(await viewer.locator("th:not([scope])").count()).toBe(0);
  expect(await viewer.locator("button").evaluateAll((els) => els.filter((el) => !el.textContent?.trim() && !el.getAttribute("aria-label")).length)).toBe(0);

  // The eight-team delivery inspector explains a ball and gives the focus back.
  const why = innings.nth(0).getByTestId("tiered-replay-why").first();
  await why.click();
  const dialog = page.getByTestId("delivery-inspector");
  await expect(dialog).toBeVisible();
  await expect(page.getByTestId("inspector-ball").or(page.getByTestId("inspector-unavailable"))).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId("inspector-ball")).toContainText("Innings 1, over 1, ball 1:");
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(why).toBeFocused();

  // Back returns to Results, focus on the button that opened the viewer.
  await viewer.getByRole("button", { name: "Back to Results", exact: true }).click();
  await expect(viewer).toHaveCount(0);
  await expect(results).toBeVisible();
  await expect(nav.getByRole("button", { name: "Results", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(page.locator(`#${openId}`)).toBeFocused();

  // Read only: the save is as it was, after a reload too.
  await nav.getByRole("button", { name: "Home", exact: true }).click();
  await expect(status).toHaveText(statusBefore!);
  await page.reload();
  await expect(status).toHaveText(statusBefore!, { timeout: 60_000 });
  expect(pageErrors).toEqual([]);
});
