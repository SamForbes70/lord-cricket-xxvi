import { expect, test, type Page } from "@playwright/test";
import { inEveryMatchTab, openMatchTab } from "../helpers/match-tabs.js";
import { expectNoIdentifiers, identifiersIn } from "../helpers/plain-words.js";
import { playToTheEnd } from "./post-match-helpers.js";
import { acceptReviews } from "../helpers/accept-reviews.js";

test.beforeEach(({ page }) => acceptReviews(page));

/**
 * Owner's playability brief, task 4: the match, squad and career home screens speak cricket. No model identifier, hash
 * or schema word is on them; those are on the one About and support page, which keeps the honest statement that the
 * match engines are not fully calibrated and is linked from the screens that used to carry it.
 */
const LINK = "About and support";

async function openEveryDisclosure(page: Page) {
  await page.locator("details:not([open])").evaluateAll((nodes) => {
    for (const node of nodes) (node as HTMLDetailsElement).open = true;
  });
}

async function followSupportLink(page: Page) {
  await page.getByRole("link", { name: LINK }).filter({ visible: true }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: LINK })).toBeVisible();
  await expect(page.getByTestId("about-panel")).toContainText("altered names of real clubs and players");
  // The honest statement, for every engine a match can be on.
  const engines = page.getByTestId("about-match-engines");
  await expect(engines).toContainText("The match engines are not fully calibrated.");
  for (const id of ["calibrated-t20-05", "calibrated-t20-04", "calibrated-t20-03", "calibrated-odi-01", "synthetic-alpha-01"]) await expect(engines).toContainText(id);
  await expect(engines).toContainText("Not calibrated against real cricket.");
}

test("the check itself finds a model identifier, a version, a hash and a schema word", () => {
  for (const text of ["Match engine: calibrated 2026 (calibrated-t20-03).", "synthetic alpha", "Save format LC_PERSISTENT_WORLD_V1", "Final event hash", "State 9f2c41aa07be…", "Audio mixer & provenance"])
    expect(identifiersIn(text), text).not.toEqual([]);
  expect(identifiersIn("Played on the 2026 T20 match engine. Defended 143 from 120 balls; 1 over left.")).toEqual([]);
});

test("the match screen speaks cricket, live and complete, and its technical detail is one link away", async ({ page }) => {
  test.setTimeout(420_000);
  await page.goto("/#exhibition");
  await expect(page.getByRole("button", { name: "Confirm XIs and start" })).toBeEnabled({ timeout: 30_000 });
  await openEveryDisclosure(page);
  await expectNoIdentifiers(page, "match set-up");
  await expect(page.getByTestId("setup-match-engine")).toContainText("not fully calibrated");

  await page.goto("/#title");
  await page.getByRole("button", { name: /Quick match/ }).click();
  const decision = page.locator("#decision");
  await expect(page.getByTestId("scorestrip")).toBeVisible({ timeout: 60_000 });
  for (let n = 0; n < 12; n += 1) {
    await expect(decision).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });
    const phase = await decision.getAttribute("data-phase");
    if (phase === "TOSS") await decision.getByRole("button", { name: "Call heads" }).click();
    else if (phase === "AWAITING_INNINGS") await decision.getByRole("button", { name: "Bat first" }).click();
    else if (phase === "READY") await decision.getByRole("button", { name: "Finish over", exact: true }).click();
    else await decision.locator("button[data-candidate]:enabled").first().click();
  }
  await expect(decision).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });
  await inEveryMatchTab(page, async (tab) => {
    await openEveryDisclosure(page);
    await expectNoIdentifiers(page, `match in progress, ${tab} tab`);
  });

  // The link in the match leads to the page and back to the same match, untouched.
  const revision = await decision.getAttribute("data-revision");
  await openMatchTab(page, "Saves");
  await followSupportLink(page);
  await expect(page.getByTestId("support-match-engine")).toContainText("calibrated-t20-05");
  await expect(page.getByRole("region", { name: "Match diagnostic export" }).getByRole("button", { name: "Preview diagnostic" })).toBeVisible();
  await page.getByRole("link", { name: "Back to the match" }).click();
  await expect(page.getByTestId("about-page")).toHaveCount(0);
  await expect(decision).toHaveAttribute("data-revision", revision!);

  await playToTheEnd(page);
  await expect(page.getByTestId("post-match-analysis")).toBeVisible();
  await inEveryMatchTab(page, async (tab) => {
    await openEveryDisclosure(page);
    await expectNoIdentifiers(page, `completed match, ${tab} tab`);
  });
});

test("the eight-team career home and squad speak cricket", async ({ page }) => {
  await page.goto("/#career");
  await expect(page.getByRole("button", { name: /Aster Harbour/i }).first()).toBeEnabled({ timeout: 30_000 });
  await expectNoIdentifiers(page, "career start");
  await page.getByRole("button", { name: /Aster Harbour/i }).first().click();
  await expect(page.getByRole("navigation", { name: "Career navigation" })).toBeVisible({ timeout: 30_000 });
  await openEveryDisclosure(page);
  await expectNoIdentifiers(page, "eight-team career home");
  await page.getByRole("button", { name: "Squad", exact: true }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Squad", exact: true })).toBeVisible();
  await expect(page.locator("button.player-link").first()).toBeVisible({ timeout: 30_000 });
  await openEveryDisclosure(page);
  await expectNoIdentifiers(page, "eight-team squad");

  // The model statement was in the foot of every career screen: its words stay, and the page is a link away.
  await expect(page.getByTestId("career-match-engine")).toContainText("not fully calibrated");
  await page.getByTestId("career-match-engine").getByRole("link", { name: LINK }).click();
  await expect(page.getByTestId("about-match-engines")).toContainText("The match engines are not fully calibrated.");
  await expect(page.getByTestId("career-support-versions")).toContainText("calibrated-t20-03");
  await page.getByRole("link", { name: "Back to the career" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Squad", exact: true })).toBeVisible();
});

test("the three-tier career home and squad speak cricket", async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto("/#tiered-career");
  const club = page.getByTestId("tiered-club-team-17");
  await expect(club).toBeEnabled({ timeout: 60_000 });
  await club.click();
  await expect(page.getByTestId("tiered-status")).toContainText("Season 1 (2027), tier 3.", { timeout: 60_000 });
  await expect(page.getByTestId("tiered-status")).toContainText("The season starts on Mon 1 March 2027.");
  await expect(page.getByTestId("tiered-pitch-report")).toBeVisible({ timeout: 30_000 });
  await openEveryDisclosure(page);
  await expectNoIdentifiers(page, "three-tier career home");
  await page.getByRole("button", { name: "Squad", exact: true }).click();
  await expect(page.getByRole("table").first()).toBeVisible({ timeout: 30_000 });
  await openEveryDisclosure(page);
  await expectNoIdentifiers(page, "three-tier squad");
  await followSupportLink(page);
  await page.getByRole("link", { name: "Back to the career" }).click();
  await expect(page.getByTestId("tiered-career")).toBeVisible();
});
