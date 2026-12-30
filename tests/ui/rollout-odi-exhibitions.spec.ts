import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { createPortableArchive, readPortableArchive } from "@lcxxvi/persistence";
import { GAMEPLAY_ODI_MODEL_ID, executeODICommand, odiFixtureAutopilotStep } from "@lcxxvi/simulation";
import { createODIMatchController } from "../../apps/web/src/match/controller-odi.js";
import { ODI_MOMENT_ARCHIVE_PINS, ODI_REVIEW_ARCHIVE_PINS, UI_VERSION, odiArchivePinsFor } from "../../apps/web/src/match/protocol.js";
import { acceptReviews } from "../helpers/accept-reviews.js";
import { openMatchTab } from "../helpers/match-tabs.js";
import { openSupport } from "../helpers/support-page.js";

// Calibrated one-day model release (docs/decisions/ADR-045-GAMEPLAY-MODEL-ONE-DAY.md): a new one-day exhibition is played on
// calibrated-odi-01 and keeps it across a reload and an export and import (LC_ARCHIVE_V20_ODI_REVIEWS since ADR 053), a tied one
// plays its super overs on it, and a one-day match exported by main at bbf6b0e resumes on synthetic-alpha-01.
const root = resolve(import.meta.dirname, "../..");

test.beforeEach(({ page }) => acceptReviews(page));

async function playSomeBalls(page: Page, balls: number) {
  const decision = page.locator("#decision");
  for (let steps = 0, bowled = 0; bowled < balls; steps++) {
    expect(steps).toBeLessThan(200);
    await expect(decision).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
    const phase = await decision.getAttribute("data-phase");
    const target = phase === "TOSS" ? page.getByRole("button", { name: "Call heads" })
      : phase === "AWAITING_INNINGS" ? page.getByRole("button", { name: "Bat first" })
      : phase === "AWAITING_BATTER" || phase === "AWAITING_BOWLER" ? page.locator("button[data-candidate]:enabled").first()
      : page.getByRole("button", { name: "Next delivery", exact: true });
    if (phase === "READY") bowled++;
    await target.click();
    await expect(page.getByRole("alert")).toHaveCount(0);
  }
  await expect(decision).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
}

test("a new one-day exhibition plays on calibrated-odi-01 and keeps it across a reload and an export and import", async ({ page, browser }) => {
  test.setTimeout(240_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  await page.goto("/#exhibition");
  await expect(page.getByRole("button", { name: "Confirm XIs and start" })).toBeEnabled({ timeout: 30_000 });
  await page.getByLabel("Format", { exact: true }).selectOption("ODI");
  // The set-up screen says which engine the new match will use, before it starts.
  await expect(page.getByTestId("setup-match-engine")).toHaveAttribute("data-engine", "calibrated-odi-01");
  await page.getByRole("button", { name: "Confirm XIs and start" }).click();
  const strip = page.getByTestId("scorestrip");
  await expect(strip).toHaveAttribute("data-match-engine", GAMEPLAY_ODI_MODEL_ID, { timeout: 60_000 });
  await expect(strip).toContainText("ODI");
  await openMatchTab(page, "Settings");
  await page.locator("#ai-opponent-select").selectOption("");
  await playSomeBalls(page, 4);

  await page.reload();
  await expect(page.getByTestId("scorestrip")).toHaveAttribute("data-match-engine", GAMEPLAY_ODI_MODEL_ID, { timeout: 60_000 });
  await playSomeBalls(page, 2);
  await expect(page.getByTestId("scorestrip")).toHaveAttribute("data-match-engine", GAMEPLAY_ODI_MODEL_ID);

  await openMatchTab(page, "Saves");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export current" }).click();
  const exported = (await (await download).path())!;
  const read = await readPortableArchive(new Uint8Array(readFileSync(exported)), ODI_REVIEW_ARCHIVE_PINS);
  expect(read.manifest.archiveVersion).toBe("LC_ARCHIVE_V20_ODI_REVIEWS");
  expect((read.session as { setup: { versions: { model: string } } }).setup.versions.model).toBe(GAMEPLAY_ODI_MODEL_ID);

  const context = await browser.newContext();
  try {
    const imported = await context.newPage();
    await acceptReviews(imported);
    await imported.goto("/#exhibition");
    await expect(imported.getByLabel("Import saved game")).toBeEnabled({ timeout: 30_000 });
    await imported.getByLabel("Import saved game").setInputFiles(exported);
    await expect(imported.getByTestId("scorestrip")).toHaveAttribute("data-match-engine", GAMEPLAY_ODI_MODEL_ID, { timeout: 30_000 });
    await expect(imported.getByRole("alert")).toHaveCount(0);
    await openMatchTab(imported, "Settings");
    await imported.locator("#ai-opponent-select").selectOption("");
    await playSomeBalls(imported, 2);
    await expect(imported.getByTestId("scorestrip")).toHaveAttribute("data-match-engine", GAMEPLAY_ODI_MODEL_ID);
  } finally {
    await context.close();
  }
  expect(pageErrors).toEqual([]);
});

test("a one-day match exported by main at bbf6b0e resumes on synthetic-alpha-01 and stays on it", async ({ page }) => {
  test.setTimeout(180_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  await page.goto("/#exhibition");
  await expect(page.getByLabel("Import saved game")).toBeEnabled({ timeout: 30_000 });
  await page.getByLabel("Import saved game").setInputFiles(resolve(root, "tests/fixtures/calibrated-odi-01/main-bbf6b0e/odi-v1-partway.lcxxvi"));
  await expect(page.getByTestId("scorestrip")).toHaveAttribute("data-match-engine", "synthetic-alpha-01", { timeout: 30_000 });
  await openMatchTab(page, "Settings");
  await page.locator("#ai-opponent-select").selectOption("");
  await playSomeBalls(page, 3);
  await page.reload();
  await expect(page.getByTestId("scorestrip")).toHaveAttribute("data-match-engine", "synthetic-alpha-01", { timeout: 60_000 });
  await openSupport(page);
  await expect(page.getByTestId("about-match-engines")).toContainText("calibrated one-day 2026 (calibrated-odi-01)");
  expect(pageErrors).toEqual([]);
});

/** A calibrated one-day exhibition the autopilot finishes tied (seed lc-odi-c01-tie-105), exported as V17 without super overs. */
async function tiedCalibratedArchive(): Promise<string> {
  const worldBytes = new Uint8Array(readFileSync(resolve(root, "packages/data/worlds/fictional-eight-01.json")));
  const manifest = JSON.parse(readFileSync(resolve(root, "packages/data/worlds/fictional-eight-01.manifest.json"), "utf8"));
  const ctl = createODIMatchController(worldBytes, manifest, () => "lc-odi-c01-tie-105", () => ({ gameId: "game-odi-c01-tie-spec", matchId: "human-odi" }));
  const boot = ctl.handle({ version: UI_VERSION, requestId: "ui-1", expectedRevision: 0, type: "BOOT" });
  const teams = boot.catalog!.teams;
  ctl.handle({ version: UI_VERSION, requestId: "ui-2", expectedRevision: 0, type: "START", format: "ODI", selections: [teams[0]!.suggested, teams[1]!.suggested], groundId: "ground-01", model: GAMEPLAY_ODI_MODEL_ID });
  let s = ctl.snapshot()!;
  while (s.core.phase !== "COMPLETE") s = executeODICommand(s, odiFixtureAutopilotStep(s)).session;
  expect(s.core.result?.kind).toBe("TIE");
  const bytes = await createPortableArchive(s, {
    saveId: `auto:${s.setup.gameId}`, kind: "AUTO", title: "Tied calibrated one-day exhibition", matchGameId: s.setup.gameId, matchId: s.setup.matchId,
    teams: [s.setup.teams[0].teamId, s.setup.teams[1].teamId], ground: s.setup.ground.groundId, phase: s.core.phase, revision: s.revision,
    eventCount: s.events.length, lastEventHash: s.lastEventHash, updatedAt: "2026-12-03T00:00:00.000Z", completed: true,
  }, odiArchivePinsFor(s.setup.versions, s.setup.setupVersion), "2026-12-03T00:00:00.000Z");
  const file = join(mkdtempSync(join(tmpdir(), "lcxxvi-odi-tie-")), "tied.lcxxvi");
  writeFileSync(file, bytes);
  return file;
}

test("a tied calibrated one-day exhibition plays a super over on calibrated-odi-01 that survives a reload and an export and import", async ({ page, browser }) => {
  test.setTimeout(240_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  const archive = await tiedCalibratedArchive();
  await page.goto("/#exhibition");
  await expect(page.getByLabel("Import saved game")).toBeEnabled({ timeout: 30_000 });
  await page.getByLabel("Import saved game").setInputFiles(archive);
  await expect(page.getByTestId("scorestrip")).toHaveAttribute("data-match-engine", GAMEPLAY_ODI_MODEL_ID, { timeout: 30_000 });
  const panel = page.getByTestId("super-over-panel");
  await expect(panel).toBeVisible({ timeout: 30_000 });
  await panel.getByRole("button", { name: "Play super over" }).click();
  await expect(panel.getByRole("button", { name: "Play super over" })).toHaveCount(0, { timeout: 30_000 });
  for (let step = 0; step < 120; step += 1) {
    if (await page.getByTestId("super-over-result").isVisible().catch(() => false)) break;
    const confirmBatters = panel.getByRole("button", { name: "Confirm batters" });
    const confirmBowler = panel.getByRole("button", { name: "Confirm bowler" });
    const bowl = panel.getByRole("button", { name: "Bowl next ball" });
    const target = (await confirmBatters.isVisible().catch(() => false)) ? confirmBatters
      : (await confirmBowler.isVisible().catch(() => false)) ? confirmBowler
        : (await bowl.isVisible().catch(() => false)) ? bowl : null;
    if (!target) continue;
    await target.click();
    await expect(panel.locator("button:disabled, fieldset:disabled")).toHaveCount(0, { timeout: 30_000 });
    await expect(page.getByRole("alert")).toHaveCount(0);
  }
  const result = page.getByTestId("super-over-result");
  await expect(result).toBeVisible();
  const text = (await result.textContent())!;
  await page.reload();
  await expect(page.getByTestId("super-over-result")).toHaveText(text, { timeout: 30_000 });
  await expect(page.getByTestId("scorestrip")).toHaveAttribute("data-match-engine", GAMEPLAY_ODI_MODEL_ID);

  await openMatchTab(page, "Saves");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export current" }).click();
  const exported = (await (await download).path())!;
  const read = await readPortableArchive(new Uint8Array(readFileSync(exported)), ODI_MOMENT_ARCHIVE_PINS);
  expect(read.manifest.archiveVersion).toBe("LC_ARCHIVE_V17_ODI_MOMENTS");
  expect(read.superOverRecord).toMatchObject({ schemaId: "LC_ODI_SUPER_OVER_RECORD_V2", modelId: GAMEPLAY_ODI_MODEL_ID });
  const context = await browser.newContext();
  try {
    const imported = await context.newPage();
    await imported.goto("/#exhibition");
    await expect(imported.getByLabel("Import saved game")).toBeEnabled({ timeout: 30_000 });
    await imported.getByLabel("Import saved game").setInputFiles(exported);
    await expect(imported.getByTestId("super-over-result")).toHaveText(text, { timeout: 30_000 });
    await expect(imported.getByRole("alert")).toHaveCount(0);
  } finally {
    await context.close();
  }
  expect(pageErrors).toEqual([]);
});
