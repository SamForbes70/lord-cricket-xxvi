import { expect, test, type Page } from "@playwright/test";
import { openMatchTab } from "../helpers/match-tabs.js";
import { closeSupport, openSupport } from "../helpers/support-page.js";
import { acceptReviews } from "../helpers/accept-reviews.js";

test.beforeEach(({ page }) => acceptReviews(page));

/**
 * Project Pavilion B3, B4 and B5: the result is a moment, match settings live together away from play, and the
 * player sees whole numbers with model notes behind a disclosure.
 */
async function playToTheEnd(page: Page) {
  const decision = page.locator("#decision");
  for (let n = 0; n < 400; n += 1) {
    await expect(decision).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });
    const phase = await decision.getAttribute("data-phase");
    if (phase === "COMPLETE") return;
    const candidate = decision.locator("button[data-candidate]:enabled");
    if (phase === "TOSS") await decision.getByRole("button", { name: "Call heads" }).click();
    // "Bat first" can show for a moment while the computer makes its own choice, so a missed click is fine.
    else if (phase === "AWAITING_INNINGS") await decision.getByRole("button", { name: "Bat first" }).click({ timeout: 2_000 }).catch(() => undefined);
    // A routine pick (Pavilion B2) can make this choice between the count and the click; the loop then reads the new phase.
    else if ((await candidate.count()) > 0) await candidate.first().click({ timeout: 2_000 }).catch(() => undefined);
    else if (await decision.getByRole("button", { name: "Finish match", exact: true }).isEnabled().catch(() => false))
      await decision.getByRole("button", { name: "Finish match", exact: true }).click();
    else await page.waitForTimeout(200);
  }
  throw new Error("The match did not finish");
}

test("full time replaces the advance buttons with the result, both scores and what to do next", async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto("/#title");
  await page.getByRole("button", { name: /Quick match/ }).click();
  await expect(page.getByTestId("scorestrip")).toBeVisible({ timeout: 60_000 });
  await playToTheEnd(page);
  const decision = page.locator("#decision");
  const moment = decision.getByTestId("result-moment");
  await expect(moment).toBeVisible();
  await expect(decision.locator(".eyebrow").first()).toHaveText("FULL TIME");
  // The heading is the result, and the advance buttons are gone.
  // A tied exhibition also shows the super-over panel, which shares the result styling; read the match result itself.
  const result = (await page.locator("section.result:not([data-testid='super-over-panel']) h2").textContent())!;
  await expect(decision.getByRole("heading", { level: 2 })).toHaveText(result);
  for (const name of ["Next delivery", "Finish over", "Next decision", "Finish innings", "Finish match"])
    await expect(decision.getByRole("button", { name, exact: true })).toHaveCount(0);
  await expect(moment.getByRole("list", { name: "Final scores" }).getByRole("listitem")).toHaveCount(2);
  await expect(page.getByTestId("active")).not.toContainText("Awaiting selection");
  // One click to the scorecard.
  await moment.getByRole("button", { name: "Scorecard and match report" }).click();
  await expect(page.locator("#match-panel-scorecard")).toBeFocused();
  await expect(page.getByRole("heading", { name: "Scorecard", exact: true })).toBeInViewport();
  // The replay check is not on the match screen: it is on the About and support page.
  await openMatchTab(page, "Report");
  await expect(page.getByTestId("replay-check")).toHaveCount(0);
  await openSupport(page);
  await expect(page.getByRole("button", { name: "Verify replay and scorecard" })).toBeVisible();
  await closeSupport(page);
  await expect(moment.getByRole("link", { name: "Title screen" })).toHaveAttribute("href", "#title");
});

test("match settings sit together under one heading, reached from the tabs", async ({ page }) => {
  await page.goto("/#title");
  await page.getByRole("button", { name: /Quick match/ }).click();
  await expect(page.locator("#decision")).toHaveAttribute("data-phase", "TOSS", { timeout: 60_000 });
  const settings = page.locator(".match-settings");
  for (const control of [settings.getByLabel("Text scale"), settings.getByLabel("Commentary", { exact: true }), settings.locator("#ai-opponent-select"), settings.getByText("Let the computer captain help")])
    await expect(control).toHaveCount(1);
  await expect(settings).not.toBeInViewport();
  await openMatchTab(page, "Settings");
  await expect(page.getByRole("region", { name: "Match settings" })).toBeVisible();
  await expect(settings.getByRole("heading", { name: "Match settings" })).toBeInViewport({ timeout: 10_000 });
});

test("the pitch is described in words, with whole numbers and their limits behind a disclosure", async ({ page }) => {
  await page.goto("/#exhibition");
  const pitch = page.getByRole("region", { name: "Pitch and conditions" });
  await expect(pitch).toBeVisible({ timeout: 30_000 });
  await expect(pitch.locator(".pitch-inspection-values")).toBeHidden();
  const values = await pitch.locator(".pitch-inspection-values dd").allTextContents();
  expect(values).toHaveLength(2);
  for (const value of values) expect(value).toMatch(/^\d{1,3} out of 100$/);
  const note = pitch.getByText("A damp pitch, uneven bounce or a slow outfield make no difference in this game yet.");
  await expect(note).toBeHidden();
  await pitch.getByText("The numbers behind this").click();
  await expect(note).toBeVisible();
});
