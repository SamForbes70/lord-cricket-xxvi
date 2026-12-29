import { expect, test, type Page } from "@playwright/test";
import { POST_MATCH_EVIDENCE_V2, POST_MATCH_EVIDENCE_V2_CALIBRATED_T20_03, postMatchEvidenceFindingsV2 } from "@lcxxvi/projections";
import { expectFactualWording, playToTheEnd } from "./post-match-helpers.js";
import { playOnWithoutRenewing } from "./contract-warning-helpers.js";
import { closeSupport, openSupport } from "../helpers/support-page.js";
import { acceptReviews } from "../helpers/accept-reviews.js";

test.beforeEach(({ page }) => acceptReviews(page));

test.beforeEach(({ page }) => playOnWithoutRenewing(page));

/**
 * Directive 02 item B4, first slice: LC_POST_MATCH_ANALYSIS_V1, now shown as LC_POST_MATCH_ANALYSIS_V2 (Directive 03).
 * After a T20 match the player sees phase totals, turning points and their own decisions next to what followed, all
 * derived from the match record, with the model the match recorded and the versions and date of the evidence.
 * Screenshots are written only when PMA_SHOTS_DIR is set.
 */
const SHOTS = process.env.PMA_SHOTS_DIR;
test.use({ deviceScaleFactor: 2 });

async function checkPanel(page: Page, model = "synthetic-alpha-01", measured = true, against = false) {
  const panel = page.getByTestId("post-match-analysis");
  await expect(panel).toBeVisible();
  await expect(panel).toHaveAttribute("data-version", "LC_POST_MATCH_ANALYSIS_V2");
  await expect(panel.getByRole("heading", { level: 3, name: "Post-match analysis" })).toBeVisible();
  for (const name of ["Phase by phase", "Turning points", "Your decisions and what followed"])
    await expect(panel.getByRole("heading", { level: 4, name })).toBeVisible();
  const table = panel.getByRole("table", { name: "Runs and wickets by phase for each innings" });
  await expect(table.getByRole("columnheader")).toHaveText([/Batting side/, /Powerplay/, /Middle/, /Death/]);
  await expect(table.locator("tbody tr")).toHaveCount(2);
  // The phase runs add up to each innings total shown in the row header.
  for (const row of await table.locator("tbody tr").all()) {
    const total = Number((await row.locator("th .pma-sub").textContent())!.split("/")[0]);
    const cells = await row.locator("td strong").allTextContents();
    expect(cells.reduce((sum, cell) => sum + Number(cell.split("/")[0]), 0)).toBe(total);
  }
  const decisions = panel.getByTestId("pma-decisions");
  await expect(decisions.locator(".pma-decision[data-kind='SELECTION']").first()).toBeVisible();
  // Nothing claims a cause, and the prose has no en or em dashes.
  await expectFactualWording(panel);
  // No identifier on the match screen: V2's versions are on the About and support page, which names the model from the
  // match's own setup, says plainly what the record does not keep, and dates the evidence.
  await expect(panel).not.toContainText(/(synthetic-alpha|calibrated-(t20|odi))-\d|LC_[A-Z]/);
  await openSupport(page);
  const versions = page.getByTestId("pma-versions");
  await expect(versions.getByTestId("pma-versions-model")).toHaveText(`Model: ${model}, as recorded in this match's setup.`);
  // Rollout step 2: a quick match records calibrated-t20-03. C8: its notes now come from the tactical validation of that
  // model, so neither panel says the notes were measured on another model.
  // ADR 048 and 051: calibrated-t20-04 and -05 have no measured notes yet, so their panel keeps the synthetic evidence and says so.
  const evidence = model === "synthetic-alpha-01" || !measured ? POST_MATCH_EVIDENCE_V2 : POST_MATCH_EVIDENCE_V2_CALIBRATED_T20_03;
  if (measured) {
    expect(evidence.model).toBe(model);
    await expect(versions.getByTestId("pma-versions-evidence")).not.toContainText("not the one the notes were measured under");
  } else await expect(versions.getByTestId("pma-versions-evidence")).toContainText("not the one the notes were measured under");
  await expect(versions.getByTestId("pma-versions-captain")).toHaveText(/Computer captain: not recorded\.|no computer captain version applies/);
  await expect(versions.getByTestId("pma-versions-evidence")).toContainText(
    `tactical validation of ${evidence.dateText}, model ${evidence.model} with computer captain LC_T20_TACTICAL_CAPTAIN_V6 and batting policy LC_T20_BATTING_POLICY_V3`);
  await expect(versions).toContainText(`tactical validation of ${evidence.dateText}`);
  await expect(versions).not.toContainText("25 November 2026");
  if (against) await expect(versions.getByTestId("pma-versions-captain")).toContainText(
    /Computer captain: not recorded\. The match record keeps the computer's.*This build's computer captain is LC_T20_TACTICAL_CAPTAIN_V6 with batting policy LC_T20_BATTING_POLICY_V3/s);
  await closeSupport(page);
  await panel.getByTestId("pma-footnote").locator("summary").click();
  // The footnote says in words whether the notes describe the engine this match was played on.
  await expect(panel.getByTestId("pma-evidence-other-engine")).toHaveCount(measured ? 0 : 1);
  if (!measured) await expect(panel.getByTestId("pma-evidence-other-engine")).toContainText("do not describe this match's engine");
  if (evidence.model === "synthetic-alpha-01")
    await expect(panel.getByText("Bowler choice, the four bowling plans tested and the two-slip field held all innings showed no detectable effect")).toBeVisible();
  for (const finding of postMatchEvidenceFindingsV2(evidence)) await expect(panel.getByTestId("pma-footnote")).toContainText(finding);
  await expect(panel).not.toContainText("25 November 2026");
  return panel;
}

test("a managed career match ends with an analysis of the player's own decisions", async ({ page }) => {
  test.setTimeout(420_000);
  await page.goto("/#career");
  await page.getByRole("button", { name: /Aster Harbour/i }).click();
  const advance = page.getByRole("button", { name: "Advance to match day" });
  if (await advance.isVisible()) {
    await advance.click();
    await expect(page.getByRole("button", { name: "Play match" })).toBeEnabled({ timeout: 60_000 });
  }
  await page.getByRole("button", { name: "Play match" }).click();
  await expect(page.locator("#decision")).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });
  const changed = await playToTheEnd(page);
  expect(changed).toBe(true);
  // Rollout step 3 (ADR 037): a new career plays its own fixtures on calibrated-t20-03, so its notes are that model's.
  const panel = await checkPanel(page, "calibrated-t20-03", true, true);
  // The managed side comes first; the batting plan change is listed with what followed. The aggression control
  // can also set an opponent batter's plan, which then appears under that side.
  await expect(panel.getByTestId("pma-decisions").locator(".pma-side").first().locator(".pma-decision[data-kind='SELECTION']")).toHaveCount(1);
  // Against the computer captain the record keeps the computer's decisions without its version (checked in checkPanel).
  const plan = panel.locator(".pma-decision[data-kind='BATTING_PLAN']").first();
  await expect(plan).toContainText("Attack");
  await expect(plan.locator(".pma-followed")).toContainText(/What followed: The next (2 overs|\d+ balls?)/);
  await expect(plan.locator(".pma-measured")).toHaveText(/^Measured under these versions, for one aggression held all match: .+ Batting intent was not measured\.$/);
  if (SHOTS) {
    await panel.scrollIntoViewIfNeeded();
    await panel.screenshot({ path: `${SHOTS}/pma-career-1366-summary.png` });
  }
  const picks = panel.locator(".pma-picks");
  await expect(picks.locator("summary")).toHaveText(/Batter and bowler picks \(\d+\)/);
  await picks.locator("summary").click();
  // On calibrated-t20-03 bowler choice showed a clear effect (C8 tactical validation), so the note is not "record only".
  const bowlerNote = picks.locator(".pma-decision[data-kind='BOWLER'] .pma-measured").first();
  await expect(bowlerNote).toContainText("against the weakest available bowler every over, the computer captain's choices won");
  await expect(bowlerNote).not.toContainText("No detectable effect");
  if (SHOTS) {
    await panel.scrollIntoViewIfNeeded();
    await panel.screenshot({ path: `${SHOTS}/pma-career-1366-picks-open.png` });
  }
});

test("an exhibition shows the same analysis and fits a 390 px screen", async ({ page }) => {
  test.setTimeout(300_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#title");
  await page.getByRole("button", { name: /Quick match/ }).click();
  await expect(page.getByTestId("scorestrip")).toBeVisible({ timeout: 60_000 });
  await playToTheEnd(page);
  // A quick match is a standalone T20 exhibition: calibrated-t20-03 from rollout step 2, calibrated-t20-05 from ADR 051,
  // whose post-match notes are not measured yet.
  const panel = await checkPanel(page, "calibrated-t20-05", false);
  const box = await panel.boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(390);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  if (SHOTS) {
    await panel.scrollIntoViewIfNeeded();
    await panel.screenshot({ path: `${SHOTS}/pma-exhibition-390.png` });
    await page.getByTestId("pma-turning-points").screenshot({ path: `${SHOTS}/pma-exhibition-390-turning.png` });
  }
});
