import { expect, test, type Page } from "@playwright/test";
import { openMatchTab } from "../helpers/match-tabs.js";
import { acceptReviews } from "../helpers/accept-reviews.js";

test.beforeEach(({ page }) => acceptReviews(page));

/**
 * P1 item 4 (match audio): each ball's sound is chosen from its recorded facts (bat contact, dismissal kind), the
 * cues and the crowd bed go through one mixer, and the bed follows the phase of play, the crowd volume, mute and its
 * own switch. Sound cannot be heard in a headless browser; the audio panel reports what the audio manager decided:
 * `data-last-sound` is "<cue kind>:<sound>:<status>" and `data-ambience` is "<status>:<phase>".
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
 * Bowls ball by ball until the last cue's sound matches `pattern`, picking batters and bowlers as asked. An exhibition
 * draws a fresh seed for every match, so the loop runs to the end of the match if it has to (as audio-cp09.spec.ts).
 */
async function playUntilSound(page: Page, pattern: RegExp, attribute = "data-last-sound"): Promise<string> {
  const panel = page.getByTestId("match-audio-panel");
  const decision = page.locator("#decision");
  for (let guard = 0; guard < 500; guard++) {
    const sound = (await panel.getAttribute(attribute)) ?? "";
    if (pattern.test(sound)) return sound;
    const phase = await decision.getAttribute("data-phase");
    if (phase === "COMPLETE") break;
    if (phase === "AWAITING_BATTER" || phase === "AWAITING_BOWLER") {
      await decision.locator("button[data-candidate]:not([disabled])").first().click();
    } else {
      await page.getByRole("button", { name: "Next delivery", exact: true }).click();
    }
    await settle(page);
  }
  await expect(panel).toHaveAttribute(attribute, pattern);
  return (await panel.getAttribute(attribute)) ?? "";
}

const BALL_SOUND = /^(BAT_BALL_DOT|BAT_BALL_SINGLE|BOUNDARY_FOUR|BOUNDARY_SIX|WICKET_FALL):(NONE|DEFENCE|PUSH|MIDDLED|LOFTED|EDGE|STUMPS|PAD_APPEAL|CATCH|BAILS)(\+DROP)?:PLAYED$/;

test("with sound on, each ball plays its recorded sound, a wicket gets its dismissal's sound, and the crowd bed plays under live play", async ({ page }) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  await startExhibition(page);
  const panel = page.getByTestId("match-audio-panel");
  // Muted by default: no sound recorded yet, and the bed is silent.
  await expect(page.getByTestId("audio-status-pill")).toHaveText("Muted, with captions");
  await expect(panel).not.toHaveAttribute("data-last-sound", /.+/);
  await page.getByRole("button", { name: "Sound: Muted" }).click();
  await reachReady(page);
  // The first click armed audio: the bed plays under the live match, in the powerplay.
  await expect(panel).toHaveAttribute("data-ambience", /^PLAYING:(POWERPLAY|MIDDLE|DEATH|TIGHT_CHASE)$/);
  await page.getByRole("button", { name: "Next delivery", exact: true }).click();
  await settle(page);
  await expect(panel).toHaveAttribute("data-last-sound", BALL_SOUND);
  const wicket = await playUntilSound(page, /^WICKET_FALL:/);
  expect(wicket).toMatch(/^WICKET_FALL:(STUMPS|PAD_APPEAL|CATCH|BAILS):PLAYED$/);
  // A wicket on the last ball of an over is captioned with the over; its sound is still the wicket's.
  const caption = (await page.getByTestId("audio-caption-banner").textContent()) ?? "";
  expect(caption).toMatch(/Wicket!|Over \d+:/);
  // The last ball of an over plays its own sound, then the bell (the bell used to replace it).
  await playUntilSound(page, /^true$/, "data-last-sound-bell");
  await expect(panel).toHaveAttribute("data-last-sound", BALL_SOUND);
  await expect(page.getByTestId("audio-caption-banner")).toContainText(/Over \d+:/);
  await openMatchTab(page, "Settings");
  await page.getByRole("button", { name: "Sound controls" }).click();
  await expect(page.getByTestId("audio-ambience-status")).toHaveText(/^Crowd ambience: Playing \((powerplay|middle overs|death overs|close chase)\)$/);
  await page.getByTestId("match-audio-panel").screenshot({ path: test.info().outputPath("audio-panel-sound-on.png") });
  // The bed's own switch.
  await page.getByLabel("Crowd ambience").uncheck();
  await expect(panel).toHaveAttribute("data-ambience", /^OFF:/);
  await expect(page.getByTestId("audio-ambience-status")).toHaveText("Crowd ambience: Off (switched off)");
  await page.getByLabel("Crowd ambience").check();
  await expect(panel).toHaveAttribute("data-ambience", /^PLAYING:/);
  // Crowd volume at zero silences the bed (the status contract: MUTED_OR_ZERO_VOLUME).
  await page.getByLabel("Crowd volume").fill("0");
  await expect(panel).toHaveAttribute("data-ambience", /^MUTED_OR_ZERO_VOLUME:/);
  await page.getByLabel("Crowd volume").fill("55");
  await expect(panel).toHaveAttribute("data-ambience", /^PLAYING:/);
  // Mute everything: the next ball is silent, its caption still shows, and the bed is silent too.
  await page.getByLabel("Mute all audio").check();
  await expect(panel).toHaveAttribute("data-ambience", /^MUTED_OR_ZERO_VOLUME:/);
  const decision = page.locator("#decision");
  for (let guard = 0; guard < 4; guard++) {
    const phase = await decision.getAttribute("data-phase");
    if (phase === "AWAITING_BATTER" || phase === "AWAITING_BOWLER") await decision.locator("button[data-candidate]:not([disabled])").first().click();
    else break;
    await settle(page);
  }
  if ((await decision.getAttribute("data-phase")) === "READY") {
    await page.getByRole("button", { name: "Next delivery", exact: true }).click();
    await settle(page);
    await expect(panel).toHaveAttribute("data-last-sound", /:MUTED_OR_ZERO_VOLUME$/);
  }
  await page.getByTestId("match-audio-panel").screenshot({ path: test.info().outputPath("audio-panel-muted.png") });
  expect(errors).toEqual([]);
});

test("muted by default, balls record MUTED_OR_ZERO_VOLUME and the crowd bed stays silent", async ({ page }) => {
  test.setTimeout(120_000);
  await startExhibition(page);
  await reachReady(page);
  const panel = page.getByTestId("match-audio-panel");
  await expect(panel).toHaveAttribute("data-ambience", /^MUTED_OR_ZERO_VOLUME:/);
  await page.getByRole("button", { name: "Next delivery", exact: true }).click();
  await settle(page);
  await expect(panel).toHaveAttribute("data-last-sound", /^(BAT_BALL_DOT|BAT_BALL_SINGLE|BOUNDARY_FOUR|BOUNDARY_SIX|WICKET_FALL):[A-Z_+]+:MUTED_OR_ZERO_VOLUME$/);
  await expect(page.getByTestId("audio-caption-banner")).not.toContainText("What you would hear is written here");
});
