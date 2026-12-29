import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { createPortableArchive, readPortableArchive } from "@lcxxvi/persistence";
import { EXHIBITION_T20_MODEL_HASH, EXHIBITION_T20_MODEL_ID, GAMEPLAY_T20_MODEL_ID, MODEL_REGISTRY, executeT20Command, fixtureAutopilotStep } from "@lcxxvi/simulation";
import { createMatchController } from "../../apps/web/src/match/controller.js";
import { UI_VERSION, t20ArchivePinsFor } from "../../apps/web/src/match/protocol.js";
import { scenarioPackEleven } from "../../apps/web/src/match/scenario-runtime.js";
import { openMatchTab } from "../helpers/match-tabs.js";
import { openSupport } from "../helpers/support-page.js";
import { acceptReviews } from "../helpers/accept-reviews.js";

test.beforeEach(({ page }) => acceptReviews(page));

// Rollout step 2 (docs/GAMEPLAY_MODEL_V2_2026-11-29.md, "Rollout"; docs/decisions/ADR-035-GAMEPLAY-MODEL-EXHIBITIONS.md):
// a new quick match is played on the gameplay model and keeps it across a reload and an export and import, while a match
// exported by the build before this change (tests/fixtures/rollout-step2, main at 47f0a9b) resumes on synthetic-alpha-01.
// ADR 051: a new quick match is now played on calibrated-t20-05 and exported as LC_ARCHIVE_V16_T20_MOMENTS (ADR 052); a
// calibrated-t20-03 exhibition (an import from before, as below) keeps calibrated-t20-03, V6 and super-over record V2.
const root = resolve(import.meta.dirname, "../..");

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

test("a quick match plays on calibrated-t20-05 and keeps it across a reload and an export and import", async ({ page, browser }) => {
  test.setTimeout(240_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  await page.goto("/#title");
  await page.getByRole("button", { name: /Quick match/ }).click();
  const strip = page.getByTestId("scorestrip");
  await expect(strip).toBeVisible({ timeout: 60_000 });
  await expect(strip).toHaveAttribute("data-match-engine", "calibrated-t20-05");
  // Take the computer's side back so every decision is the player's, then play a few balls.
  await openMatchTab(page, "Settings");
  await page.locator("#ai-opponent-select").selectOption("");
  await playSomeBalls(page, 3);

  await page.reload();
  await expect(page.getByTestId("scorestrip")).toHaveAttribute("data-match-engine", "calibrated-t20-05", { timeout: 60_000 });
  await playSomeBalls(page, 2);
  await expect(page.getByTestId("scorestrip")).toHaveAttribute("data-match-engine", "calibrated-t20-05");

  await openMatchTab(page, "Saves");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export current" }).click();
  const exported = (await (await download).path())!;
  const read = await readPortableArchive(new Uint8Array(readFileSync(exported)), [
    { engine: "LC_T20_MATCH_V6", eventChain: "LC_T20_EVENT_CHAIN_V1", random: "SHA256_COUNTER_V1", model: "calibrated-t20-05",
      modelHash: MODEL_REGISTRY["calibrated-t20-05"].modelHash, rules: "LC_T20_01",
      rulesHash: "7c67aec8e3aef8be7b849775d83bad64847338e03326848ec1f1d0d99c6fa745",
      worldHash: "f4cbe33f4a2ea41385143cc03ab6d64e94a356f8af75e30483a68de87bdca252" },
  ]);
  expect(read.manifest.archiveVersion).toBe("LC_ARCHIVE_V19_T20_REVIEWS");
  expect((read.session as { setup: { versions: { model: string } } }).setup.versions.model).toBe("calibrated-t20-05");

  const context = await browser.newContext();
  try {
    const imported = await context.newPage();
    await imported.goto("/#exhibition");
    await expect(imported.getByLabel("Import saved game")).toBeEnabled({ timeout: 30_000 });
    await imported.getByLabel("Import saved game").setInputFiles(exported);
    await expect(imported.getByTestId("scorestrip")).toHaveAttribute("data-match-engine", "calibrated-t20-05", { timeout: 30_000 });
    await expect(imported.getByRole("alert")).toHaveCount(0);
  } finally {
    await context.close();
  }
  expect(pageErrors).toEqual([]);
});

test("a match exported before this change resumes on synthetic-alpha-01 and stays on it", async ({ page }) => {
  test.setTimeout(180_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  await page.goto("/#exhibition");
  // The set-up screen says which engine a new match would use.
  await expect(page.getByTestId("setup-match-engine")).toHaveAttribute("data-engine", "calibrated-t20-05", { timeout: 30_000 });
  // ADR 045: a new one-day exhibition uses the calibrated one-day model; red ball stays on synthetic alpha.
  await page.getByLabel("Format", { exact: true }).selectOption("ODI");
  await expect(page.getByTestId("setup-match-engine")).toHaveAttribute("data-engine", "calibrated-odi-01");
  await page.getByLabel("Format", { exact: true }).selectOption("RED_BALL");
  await expect(page.getByTestId("setup-match-engine")).toHaveAttribute("data-engine", "synthetic-alpha-01");
  await expect(page.getByLabel("Import saved game")).toBeEnabled({ timeout: 30_000 });
  await page.getByLabel("Import saved game").setInputFiles(resolve(root, "tests/fixtures/rollout-step2/t20-v1.lcxxvi"));
  const strip = page.getByTestId("scorestrip");
  await expect(strip).toHaveAttribute("data-match-engine", "synthetic-alpha-01", { timeout: 30_000 });
  await openMatchTab(page, "Settings");
  await page.locator("#ai-opponent-select").selectOption("");
  await playSomeBalls(page, 2);
  await page.reload();
  await expect(page.getByTestId("scorestrip")).toHaveAttribute("data-match-engine", "synthetic-alpha-01", { timeout: 60_000 });
  await openSupport(page);
  await expect(page.getByTestId("about-match-engines")).toContainText("A match keeps the engine it started with");
  expect(pageErrors).toEqual([]);
});

/**
 * A calibrated T20 exhibition that the autopilot finishes tied, exported without super overs: seed lc-tie-c03-86 on
 * calibrated-t20-03 (V6), or seed lc-tie-c04-45 on calibrated-t20-04 (V11, ADR 048).
 */
async function tiedCalibratedArchive(model: typeof GAMEPLAY_T20_MODEL_ID | typeof EXHIBITION_T20_MODEL_ID = GAMEPLAY_T20_MODEL_ID): Promise<string> {
  const worldBytes = new Uint8Array(readFileSync(resolve(root, "packages/data/worlds/fictional-eight-01.json")));
  const manifest = JSON.parse(readFileSync(resolve(root, "packages/data/worlds/fictional-eight-01.manifest.json"), "utf8"));
  const ctl = createMatchController(worldBytes, manifest, () => (model === GAMEPLAY_T20_MODEL_ID ? "lc-tie-c03-86" : "lc-tie-c04-45"), () => ({ gameId: "game-calibrated-tie-spec", matchId: "human-t20" }));
  const catalog = ctl.currentResponse("ui-0").catalog!;
  const pick = (id: string) => scenarioPackEleven(catalog.teams.find((t) => t.id === id)!);
  ctl.handle({ version: UI_VERSION, requestId: "ui-1", expectedRevision: 0, type: "START", format: "T20", selections: [pick("team-03"), pick("team-06")], groundId: "ground-03", model });
  let s = ctl.snapshot()!;
  while (s.core.phase !== "COMPLETE") s = executeT20Command(s, fixtureAutopilotStep(s)).session;
  expect(s.core.result?.kind).toBe("TIE");
  const bytes = await createPortableArchive(s, {
    saveId: `auto:${s.setup.gameId}`, kind: "AUTO", title: "Tied calibrated exhibition", matchGameId: s.setup.gameId, matchId: s.setup.matchId,
    teams: [s.setup.teams[0].teamId, s.setup.teams[1].teamId], ground: s.setup.ground.groundId, phase: s.core.phase, revision: s.revision,
    eventCount: s.events.length, lastEventHash: s.lastEventHash, updatedAt: "2026-11-29T00:00:00.000Z", completed: true,
  }, t20ArchivePinsFor(s.setup.versions), "2026-11-29T00:00:00.000Z");
  const file = join(mkdtempSync(join(tmpdir(), "lcxxvi-calibrated-tie-")), "tied.lcxxvi");
  writeFileSync(file, bytes);
  return file;
}

// ADR 048: the same check on calibrated-t20-04, whose super overs write record V3 and whose export is V11.
for (const [model, modelHash, archiveVersion, recordId] of [
  [GAMEPLAY_T20_MODEL_ID, "520d635a602fff7ba01eb43469d2dc6d14ef9e455bfde312277ba179bca56ca6", "LC_ARCHIVE_V6_GAMEPLAY_MODEL", "LC_T20_SUPER_OVER_RECORD_V2"],
  [EXHIBITION_T20_MODEL_ID, EXHIBITION_T20_MODEL_HASH, "LC_ARCHIVE_V11_T20_EXHIBITION_MODEL", "LC_T20_SUPER_OVER_RECORD_V3"],
] as const) test(`a tied calibrated exhibition plays a super over on ${model} that survives a reload and an export and import`, async ({ page, browser }) => {
  test.setTimeout(240_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  const archive = await tiedCalibratedArchive(model);
  await page.goto("/#exhibition");
  await expect(page.getByLabel("Import saved game")).toBeEnabled({ timeout: 30_000 });
  await page.getByLabel("Import saved game").setInputFiles(archive);
  await expect(page.getByTestId("scorestrip")).toHaveAttribute("data-match-engine", model, { timeout: 30_000 });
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
  const round = (await page.getByTestId("super-over-round-1").textContent())!;

  await page.reload();
  await expect(page.getByTestId("super-over-result")).toHaveText(text, { timeout: 30_000 });
  await expect(page.getByTestId("super-over-round-1")).toHaveText(round);
  await expect(page.getByTestId("scorestrip")).toHaveAttribute("data-match-engine", model);

  await openMatchTab(page, "Saves");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export current" }).click();
  const exported = (await (await download).path())!;
  const read = await readPortableArchive(new Uint8Array(readFileSync(exported)), [t20ArchivePinsFor({ model, modelHash })]);
  expect(read.manifest.archiveVersion).toBe(archiveVersion);
  expect(read.superOverRecord).toMatchObject({ schemaId: recordId, modelId: model });
  const context = await browser.newContext();
  try {
    const imported = await context.newPage();
    await imported.goto("/#exhibition");
    await expect(imported.getByLabel("Import saved game")).toBeEnabled({ timeout: 30_000 });
    await imported.getByLabel("Import saved game").setInputFiles(exported);
    await expect(imported.getByTestId("super-over-result")).toHaveText(text, { timeout: 30_000 });
    await expect(imported.getByTestId("super-over-round-1")).toHaveText(round);
    await expect(imported.getByRole("alert")).toHaveCount(0);
  } finally {
    await context.close();
  }
  expect(pageErrors).toEqual([]);
});
