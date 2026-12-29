import { expect, test } from "@playwright/test";
import { openMatchTab } from "../helpers/match-tabs.js";
import { closeSupport, openSupport } from "../helpers/support-page.js";
import { acceptReviews } from "../helpers/accept-reviews.js";

test.beforeEach(({ page }) => acceptReviews(page));

test("Stage 8 optional sound and narration supports gesture gating, mixer controls, provenance manifest, silent captions, 150% zoom, and Career Settings sync", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => pageErrors.push(err.message));

  await page.goto("/#exhibition");
  await expect(page.getByRole("button", { name: "Confirm XIs and start" })).toBeEnabled({
    timeout: 30_000,
  });

  const audioPanel = page.getByTestId("match-audio-panel");
  await expect(audioPanel).toBeVisible();
  const statusPill = page.getByTestId("audio-status-pill");
  // Sound is muted by default (owner decision, 16 Nov 2026); turning it on is the player's choice.
  await expect(statusPill).toHaveText("Muted, with captions");
  await expect(page.getByTestId("audio-caption-banner")).toContainText("What you would hear is written here");
  await page.getByRole("button", { name: "Sound: Muted" }).click();
  await expect(statusPill).toHaveText(/Sound starts with your first click or key press|Sound is on/);

  // Open the sound controls (also unlocks audio from user gesture)
  await page.getByRole("button", { name: "Sound controls" }).click();
  const drawer = page.getByTestId("audio-mixer-drawer");
  await expect(drawer).toBeVisible();
  await expect(statusPill).toHaveText(/Sound is on|No sound here, captions only/);

  await expect(page.getByLabel("Crowd volume")).toBeVisible();
  await expect(page.getByLabel("Effects volume")).toBeVisible();
  await expect(page.getByLabel("Commentary narration volume")).toBeVisible();
  await expect(page.getByLabel("Interface volume")).toBeVisible();
  await expect(page.getByLabel("Mute all audio")).toBeVisible();
  await expect(page.getByLabel("Speech narration")).toBeVisible();
  await expect(page.getByLabel("Show audio captions")).toBeVisible();

  // Where the sounds come from is on the About and support page.
  await openSupport(page);
  const provenance = page.getByTestId("audio-provenance-details");
  await provenance.locator("summary").click();
  await expect(provenance.locator("tbody tr")).toHaveCount(10);
  await closeSupport(page);
  await expect(drawer).toBeVisible();

  // Start T20 match and play Over 1 with sound active
  await page.getByRole("button", { name: "Confirm XIs and start" }).click();
  await expect(page.locator("#decision")).toHaveAttribute("data-phase", "TOSS");
  await page.getByRole("button", { name: "Call heads" }).click();
  await expect(page.locator("#decision")).toHaveAttribute("data-phase", "AWAITING_INNINGS", {
    timeout: 30_000,
  });
  await page.getByRole("button", { name: "Bat first" }).click();

  for (let pick = 0; pick < 3; pick++) {
    await expect(page.locator("#decision")).toHaveAttribute("aria-busy", "false", {
      timeout: 30_000,
    });
    await page.locator("#decision button[data-candidate]:not([disabled])").first().click();
  }
  await expect(page.locator("#decision")).toHaveAttribute("data-phase", "READY", {
    timeout: 30_000,
  });
  await expect(page.locator("#decision")).toHaveAttribute("aria-busy", "false");

  // Advance Over 1 and verify audio caption updates
  for (let guard = 0; guard < 12; guard++) {
    if ((await page.getByTestId("match-commentary-panel").locator('li[data-category="OVER"]').count()) > 0) {
      break;
    }
    const phase = await page.locator("#decision").getAttribute("data-phase");
    if (phase === "AWAITING_BATTER" || phase === "AWAITING_BOWLER") {
      await page.locator("#decision button[data-candidate]:not([disabled])").first().click();
    } else {
      await page.getByRole("button", { name: "Finish over", exact: true }).click();
    }
    await expect(page.locator("#decision")).toHaveAttribute("aria-busy", "false", {
      timeout: 30_000,
    });
  }
  await expect(page.getByTestId("audio-caption-banner")).not.toContainText("What you would hear is written here");

  // Switch to full silent mode + 150% text scale, verify gameplay continues cleanly & zero horizontal overflow
  await openMatchTab(page, "Settings");
  await page.getByRole("button", { name: "Sound: On" }).click();
  await expect(statusPill).toHaveText("Muted, with captions");
  await page.getByLabel("Text scale", { exact: true }).selectOption("150");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);

  // Advance another delivery/over in silent mode
  const phaseBefore = await page.locator("#decision").getAttribute("data-phase");
  if (phaseBefore === "AWAITING_BATTER" || phaseBefore === "AWAITING_BOWLER") {
    await page.locator("#decision button[data-candidate]:not([disabled])").first().click();
  } else {
    // The match screen's single-ball control is "Next delivery" ("Next ball" is the rain-match screen's). This branch
    // only ran once routine picks (Pavilion B2) left the match ready instead of at a bowler choice.
    await page.getByRole("button", { name: "Next delivery", exact: true }).click();
  }
  await expect(page.locator("#decision")).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
  await expect(page.getByTestId("audio-caption-banner")).toBeVisible();

  // Enable Speech narration, reload page, and confirm preferences persist + sync to Career Settings
  await openMatchTab(page, "Settings");
  // The mixer opened during set-up; the match's own Settings tab has it closed.
  await page.getByRole("button", { name: "Sound controls" }).click();
  await page.getByLabel("Speech narration").click();
  await expect(page.getByLabel("Speech narration")).toBeChecked();
  await page.reload();
  await expect(page.getByTestId("audio-status-pill")).toHaveText("Muted, with captions");
  await openMatchTab(page, "Settings");
  await page.getByRole("button", { name: "Sound controls" }).click();
  await expect(page.getByLabel("Mute all audio")).toBeChecked();
  await expect(page.getByLabel("Speech narration")).toBeChecked();

  await page.goto("/#career");
  const firstTeamCard = page.locator("button.team-card").first();
  await expect(firstTeamCard).toBeEnabled({ timeout: 30_000 });
  await firstTeamCard.click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(page.getByLabel("Match sound", { exact: true })).toHaveValue("muted");
  await expect(page.getByLabel("Spoken narration", { exact: true })).toHaveValue("on");
  await page.getByLabel("Match sound", { exact: true }).selectOption("on");
  await page.getByLabel("Spoken narration", { exact: true }).selectOption("off");

  await page.goto("/#exhibition");
  await expect(page.getByTestId("audio-status-pill")).toHaveText("Sound starts with your first click or key press");
  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});
