import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { expectCareerOpponentLocked } from "./computer-opponent-helpers.js";
import { dryStart } from "./tiered-career-helpers.js";

/**
 * Plan step 5, stage 4C (docs/pavilion/step5/STAGE4C_PLAY_OWN_MATCHES.md): the user plays the club's tier fixtures
 * (the owner's items 34 and 35). A tier 3 club picks a changed eleven, plays round 1 on the match screen to the end and
 * returns the result; the result shows as kept. Three match days later the selection room for round 5 cannot pick the
 * players on international duty, and "Pick for me" leaves them out. The career is exported mid-season, imported into
 * a fresh profile and continued there. Stage 5A: the user's match opens in the replay viewer, before and after the import.
 */

/** Plays the user's side with the match screen's own controls ("Finish match" when the user has no decision). */
async function playToEnd(page: Page) {
  const decision = page.locator("#decision");
  for (let steps = 0; ; steps++) {
    expect(steps).toBeLessThan(400);
    await expect(decision).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });
    const phase = await decision.getAttribute("data-phase");
    if (phase === "COMPLETE") return;
    const revision = await decision.getAttribute("data-revision");
    const target = phase === "TOSS" ? decision.getByRole("button", { name: "Call heads" })
      : phase === "AWAITING_INNINGS" ? decision.getByRole("button", { name: "Bat first" })
      : phase === "AWAITING_BATTER" || phase === "AWAITING_BOWLER" ? decision.locator("button[data-candidate]:enabled").first()
      : decision.getByRole("button", { name: "Finish match", exact: true });
    if ((await target.count()) > 0 && (await target.isEnabled())) await target.click();
    else await expect.poll(async () => decision.getAttribute("data-revision"), { timeout: 60_000 }).not.toBe(revision);
  }
}

async function picked(page: Page): Promise<string[]> {
  const boxes = page.locator("[data-testid^='tiered-pick-p']");
  const ids: string[] = [];
  for (const box of await boxes.all()) if (await box.isChecked()) ids.push((await box.getAttribute("data-testid"))!.replace("tiered-pick-", ""));
  return ids.sort();
}

// Stage 9B: the career must meet no wash-out here (see tiered-career-helpers.ts).
test.use({ serviceWorkers: "block" });

test("the user picks an eleven, plays a tier match on the match screen, exports mid-season and continues in a fresh profile", async ({ page, browser }) => {
  test.setTimeout(900_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  await dryStart(page);
  await page.goto("/#tiered-career");
  const club = page.getByTestId("tiered-club-team-17");
  await expect(club).toBeEnabled({ timeout: 60_000 });
  await club.click();
  const status = page.getByTestId("tiered-status");
  await expect(status).toContainText("Season 1 (2027), tier 3.", { timeout: 60_000 });

  // Round 1: the policy's eleven is ticked; the user swaps a batter and a bowler.
  const count = page.getByTestId("tiered-xi-count");
  await expect(count).toContainText("11 of 11 picked.");
  await expect(page.getByTestId("tiered-match-settings")).toBeVisible();
  await page.getByTestId("tiered-pick-p336").uncheck();
  await expect(count).toContainText("10 of 11 picked.");
  await page.getByTestId("tiered-pick-p337").check();
  await page.getByTestId("tiered-pick-p326").uncheck();
  await page.getByTestId("tiered-pick-p325").check();
  await expect(count).toContainText("11 of 11 picked.");
  const xi = await picked(page);
  expect(xi).toContain("p337");
  expect(xi).not.toContain("p336");

  await page.getByTestId("tiered-play-match").click();
  await expect(page).toHaveURL(/#exhibition$/, { timeout: 60_000 });
  await expect(page.locator("#decision")).toHaveAttribute("aria-busy", "false", { timeout: 120_000 });
  await expectCareerOpponentLocked(page);
  await expect(page.getByRole("button", { name: "Inspect career" })).toHaveCount(0);
  await playToEnd(page);
  await page.getByRole("button", { name: "Return result to career" }).click();
  await expect(page).toHaveURL(/#tiered-career$/, { timeout: 60_000 });
  await expect(status).toContainText("Saved after the matches of 2027-03-01.", { timeout: 240_000 });
  await expect(page.getByTestId("tiered-next-fixture")).toContainText("Round 2 on 2027-03-04");
  await expect(page.getByTestId("tiered-problem")).toHaveCount(0);

  // The user's match keeps its ball-by-ball, as every match of the user's club does.
  await page.getByTestId("tiered-nav-results").click();
  const results = page.getByTestId("tiered-results");
  await expect(results.locator("caption")).toHaveText("Tier 3 results this season, 4 of 56 played");
  await expect(results.locator("tbody tr td:last-child")).toHaveText(Array(4).fill("Kept in this save"));
  // Stage 5A: the user's own match opens in the replay viewer, and Back returns to Results.
  await results.locator("tbody tr.managed-fixture").getByRole("button", { name: /^View replay, round 1: / }).click();
  await expect(page.getByTestId("tiered-replay")).toContainText("You played this match.", { timeout: 60_000 });
  await page.getByRole("button", { name: "Back to Results", exact: true }).click();
  await expect(results).toBeVisible();
  await page.getByTestId("tiered-nav-home").click();

  // Rounds 2 to 4 on auto: the club's matches play as before when the user does not play them.
  for (const date of ["2027-03-04", "2027-03-07", "2027-03-10"]) {
    await page.getByTestId("tiered-advance").click();
    await expect(status).toContainText(`Saved after the matches of ${date}.`, { timeout: 240_000 });
  }
  await expect(page.getByTestId("tiered-next-fixture")).toContainText("Round 5 on 2027-03-13");

  // Round 5: the players on international duty cannot be picked, and "Pick for me" leaves them out.
  const away = page.getByTestId("tiered-squad").locator("li").filter({ has: page.getByTestId("international-duty") });
  expect(await away.count()).toBeGreaterThan(0);
  const awayIds: string[] = [];
  for (const row of await away.all()) awayIds.push((await row.getAttribute("data-testid"))!.replace("tiered-squad-", ""));
  for (const id of awayIds) {
    await expect(page.getByTestId(`tiered-pick-${id}`)).toBeDisabled();
    await expect(page.getByTestId(`tiered-pick-${id}`)).not.toBeChecked();
  }
  await page.getByTestId("tiered-pick-for-me").click();
  await expect(count).toContainText("11 of 11 picked.");
  expect((await picked(page)).some((id) => awayIds.includes(id))).toBe(false);

  // Export mid-season.
  await page.getByTestId("tiered-export").click();
  const link = page.getByRole("link", { name: /^Download / });
  await expect(link).toBeVisible({ timeout: 240_000 });
  const [download] = await Promise.all([page.waitForEvent("download"), link.click()]);
  const bytes = readFileSync((await download.path())!);
  expect(bytes.byteLength).toBeGreaterThan(0);
  expect(pageErrors).toEqual([]);

  // Import into a fresh profile, then continue there.
  const fresh = await browser.newContext();
  const other = await fresh.newPage();
  const otherErrors: string[] = [];
  other.on("pageerror", (err) => otherErrors.push(err.message));
  await other.goto("/#tiered-career");
  await expect(other.getByTestId("tiered-club-team-17")).toBeEnabled({ timeout: 60_000 });
  await other.getByTestId("tiered-import").setInputFiles({ name: download.suggestedFilename(), mimeType: "application/zip", buffer: bytes });
  const otherStatus = other.getByTestId("tiered-status");
  await expect(otherStatus).toContainText("Saved after the matches of 2027-03-10.", { timeout: 240_000 });
  await expect(other.getByTestId("tiered-next-fixture")).toContainText("Round 5 on 2027-03-13");
  for (const id of awayIds) await expect(other.getByTestId(`tiered-pick-${id}`)).toBeDisabled();
  // Stage 5A: the imported career's kept user match replays too.
  await other.getByTestId("tiered-nav-results").click();
  await other.getByTestId("tiered-results").locator("tbody tr.managed-fixture").getByRole("button", { name: /^View replay, round 1: / }).click();
  await expect(other.getByTestId("tiered-replay")).toContainText("You played this match.", { timeout: 60_000 });
  await other.getByTestId("tiered-nav-home").click();
  await other.getByTestId("tiered-advance").click();
  await expect(otherStatus).toContainText("Saved after the matches of 2027-03-13.", { timeout: 240_000 });
  await expect(other.getByTestId("tiered-problem")).toHaveCount(0);
  expect(otherErrors).toEqual([]);
  await fresh.close();
});
