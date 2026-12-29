import { expect, test, type Page } from "@playwright/test";
import { acceptReviews } from "../helpers/accept-reviews.js";

test.beforeEach(({ page }) => acceptReviews(page));

/**
 * CP09 (Studio Production Directive 05): a four or six now gets its boundary cue (its caption reads "FOUR!" or
 * "SIX!"), decided by the recorded delivery rather than the commentary's wording, and a match moment plays its sting
 * at the effects volume once sound is on and the player has clicked. Sound itself cannot be heard in a headless
 * browser; the panel reports what the audio manager decided.
 */

async function settle(page: Page) {
  await expect(page.locator("#decision")).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
}

async function startExhibition(page: Page) {
  await page.goto("/#exhibition");
  await expect(page.getByRole("button", { name: "Confirm XIs and start" })).toBeEnabled({ timeout: 30_000 });
}

async function reachReady(page: Page) {
  await page.getByRole("button", { name: "Confirm XIs and start" }).click();
  await expect(page.locator("#decision")).toHaveAttribute("data-phase", "TOSS");
  await page.getByRole("button", { name: "Call heads" }).click();
  await expect(page.locator("#decision")).toHaveAttribute("data-phase", "AWAITING_INNINGS", { timeout: 30_000 });
  await page.getByRole("button", { name: "Bat first" }).click();
  for (let guard = 0; guard < 6; guard++) {
    await settle(page);
    if ((await page.locator("#decision").getAttribute("data-phase")) === "READY") break;
    await page.locator("#decision button[data-candidate]:not([disabled])").first().click();
  }
  await expect(page.locator("#decision")).toHaveAttribute("data-phase", "READY", { timeout: 30_000 });
}

/**
 * Bowls ball by ball ("Next delivery"), picking batters and bowlers as asked, until the audio caption reports a boundary.
 *
 * An exhibition draws a fresh random seed for every match (match.worker.ts `privateSeed`), so the toss, the batting side
 * and every ball differ from run to run. The caption shows one cue per reply: after a multi-ball "Finish over" it is the
 * over's highest-priority cue, and a wicket (92), a milestone (82 or 88) or an innings change (75) outranks a four (80)
 * (packages/projections/src/audio-cues.ts). Finishing overs could therefore pass a boundary without ever showing it, and
 * a seed with many wickets used up the old 40-step budget before any over's top cue was a four or a six. One ball per
 * reply shows that ball's own cue, so the first boundary that is not also a wicket, milestone or last ball of an over
 * is seen, and the loop runs to the end of the match if it has to.
 */
async function playToBoundaryCaption(page: Page) {
  const caption = page.getByTestId("audio-caption-banner");
  const decision = page.locator("#decision");
  for (let guard = 0; guard < 500; guard++) {
    if (/FOUR!|SIX!/.test((await caption.textContent()) ?? "")) return;
    const phase = await decision.getAttribute("data-phase");
    if (phase === "COMPLETE") break;
    if (phase === "AWAITING_BATTER" || phase === "AWAITING_BOWLER") {
      await decision.locator("button[data-candidate]:not([disabled])").first().click();
    } else {
      await page.getByRole("button", { name: "Next delivery", exact: true }).click();
    }
    await settle(page);
  }
  await expect(caption).toContainText(/FOUR!|SIX!/);
}

/** The moment shown for the boundary ball, and the sting recorded for that same moment. */
async function expectMomentSting(page: Page, status: RegExp) {
  const moment = page.getByTestId("match-moment");
  await expect(moment).toBeVisible();
  const kind = await moment.getAttribute("data-kind");
  expect(kind).toMatch(/^[A-Z_]+$/);
  await expect(page.getByTestId("match-audio-panel")).toHaveAttribute("data-moment-sting", new RegExp(`^${kind}:full:${status.source}$`));
}

test("a boundary gets its boundary cue and a match moment plays its sting once sound is on", async ({ page }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  await startExhibition(page);
  const panel = page.getByTestId("match-audio-panel");
  // Muted by default, and nothing has stung yet.
  await expect(page.getByTestId("audio-status-pill")).toHaveText("Muted, with captions");
  await expect(panel).not.toHaveAttribute("data-moment-sting", /.+/);
  await page.getByRole("button", { name: "Sound: Muted" }).click();
  await reachReady(page);
  await playToBoundaryCaption(page);
  // The boundary ball shows a moment, and its sting went through the audio manager at the effects volume. A
  // runner with no audio device reports UNAVAILABLE rather than PLAYED; it is never queued or replayed.
  await expectMomentSting(page, /(PLAYED|UNAVAILABLE)/);
  expect(errors).toEqual([]);
});

test("muted, the boundary caption still shows and the moment's sting is silent", async ({ page }) => {
  test.setTimeout(240_000);
  await startExhibition(page);
  await reachReady(page);
  await playToBoundaryCaption(page);
  await expectMomentSting(page, /MUTED_OR_ZERO_VOLUME/);
});
