import { expect, test } from "@playwright/test";
import { verdictOf, type T20ReviewEvent } from "@lcxxvi/contracts/t20-review";
import { nearTheEnd, openSave } from "../helpers/review-saves.js";
import { openMatchTab } from "../helpers/match-tabs.js";
import { playToTheEnd } from "./post-match-helpers.js";

/** ADR 053: whatever reads a match also reads one with reviews: every tab, the report, the saved games and the ball inspector. */
test.use({ serviceWorkers: "block" });
test("a match with reviews is finished, and every reader reads it", async ({ page }) => {
  test.setTimeout(300_000);
  const errors: string[] = []; page.on("pageerror", (e) => errors.push(e.message));
  // Nobody reviews, so match 4 has two mistakes that changed a ball.
  const s = nearTheEnd(4, () => false), at = s.events.findIndex((e) => e.type === "REVIEW_DECIDED" && ![(e.payload as unknown as T20ReviewEvent).onField, "UMPIRES_CALL"].includes(verdictOf((e.payload as unknown as T20ReviewEvent).evidence)));
  expect(at).toBeGreaterThan(0);
  await openSave(page, s, { mine: s.setup.teams[0].teamId, storage: { "lcxxvi-scenes": "off", "lcxxvi-review-time": "none" } });
  await expect(page.getByTestId("reviews-left")).toBeVisible({ timeout: 60_000 });
  await playToTheEnd(page);
  for (const name of ["Report", "Scorecard", "Commentary", "Analysis", "Saves", "Ground"] as const) {
    await openMatchTab(page, name);
    await expect(page.getByRole("alert")).toHaveCount(0);
    await expect(page.locator("main")).not.toContainText(/undefined|NaN|REVIEW_DECIDED|APPEAL_DECIDED|could not be (shown|loaded)/);
  }
  await openMatchTab(page, "Report");
  await expect(page.getByTestId("post-match-analysis").or(page.getByRole("heading", { name: /report|analysis/i }).first()).first()).toBeVisible();
  await openMatchTab(page, "Saves");
  await expect(page.getByText(s.setup.teams[0].name).first()).toBeVisible();
  await openMatchTab(page, "Commentary");
  await expect(page.getByText(/got it wrong\. It was (NOT )?OUT\. Nobody reviewed it\./).first()).toBeAttached();
  // The ball the umpire changed is explained as the umpire's change, not as the ball's own chances.
  const appeal = s.events[at - 1]!.payload as unknown as { inningsIndex: number; legalBallsBefore: number };
  const ball = `${Math.floor(appeal.legalBallsBefore / 6)}.${(appeal.legalBallsBefore % 6) + 1}`;
  await page.getByRole("button", { name: /^Show all \d+ entries$/ }).first().click();
  await page.getByRole("button", { name: `Why? Explain ball ${ball} of innings ${appeal.inningsIndex + 1}`, exact: true }).first().click();
  await expect(page.getByTestId("inspector-umpire")).toContainText("The umpire got it wrong.", { timeout: 30_000 });
  await expect(page.getByTestId("inspector-check")).toContainText("this ball comes out exactly the same");
  expect(errors).toEqual([]);
});
