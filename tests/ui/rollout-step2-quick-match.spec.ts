import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { readPortableArchive } from "@lcxxvi/persistence";

// Rollout step 2 (docs/GAMEPLAY_MODEL_V2_2026-11-29.md, "Rollout"; docs/decisions/ADR-035-GAMEPLAY-MODEL-EXHIBITIONS.md):
// a new quick match is played on calibrated-t20-03 and keeps it across a reload and an export and import, while a match
// exported by the build before this change (tests/fixtures/rollout-step2, main at 47f0a9b) resumes on synthetic-alpha-01.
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

test("a quick match plays on calibrated-t20-03 and keeps it across a reload and an export and import", async ({ page, browser }) => {
  test.setTimeout(240_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  await page.goto("/#title");
  await page.getByRole("button", { name: /Quick match/ }).click();
  const strip = page.getByTestId("scorestrip");
  await expect(strip).toBeVisible({ timeout: 60_000 });
  await expect(strip).toHaveAttribute("data-match-engine", "calibrated-t20-03");
  // Take the computer's side back so every decision is the player's, then play a few balls.
  await page.locator("#ai-opponent-select").selectOption("");
  await playSomeBalls(page, 3);

  await page.reload();
  await expect(page.getByTestId("scorestrip")).toHaveAttribute("data-match-engine", "calibrated-t20-03", { timeout: 60_000 });
  await playSomeBalls(page, 2);
  await expect(page.getByTestId("scorestrip")).toHaveAttribute("data-match-engine", "calibrated-t20-03");

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export current" }).click();
  const exported = (await (await download).path())!;
  const read = await readPortableArchive(new Uint8Array(readFileSync(exported)), [
    { engine: "LC_T20_MATCH_V1", eventChain: "LC_T20_EVENT_CHAIN_V1", random: "SHA256_COUNTER_V1", model: "calibrated-t20-03",
      modelHash: "520d635a602fff7ba01eb43469d2dc6d14ef9e455bfde312277ba179bca56ca6", rules: "LC_T20_01",
      rulesHash: "7c67aec8e3aef8be7b849775d83bad64847338e03326848ec1f1d0d99c6fa745",
      worldHash: "f4cbe33f4a2ea41385143cc03ab6d64e94a356f8af75e30483a68de87bdca252" },
  ]);
  expect(read.manifest.archiveVersion).toBe("LC_ARCHIVE_V6_GAMEPLAY_MODEL");
  expect((read.session as { setup: { versions: { model: string } } }).setup.versions.model).toBe("calibrated-t20-03");

  const context = await browser.newContext();
  try {
    const imported = await context.newPage();
    await imported.goto("/#exhibition");
    await expect(imported.getByLabel("Import saved game")).toBeEnabled({ timeout: 30_000 });
    await imported.getByLabel("Import saved game").setInputFiles(exported);
    await expect(imported.getByTestId("scorestrip")).toHaveAttribute("data-match-engine", "calibrated-t20-03", { timeout: 30_000 });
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
  await expect(page.getByTestId("setup-match-engine")).toHaveText("Match engine: calibrated 2026 (calibrated-t20-03).", { timeout: 30_000 });
  await page.getByLabel("Format", { exact: true }).selectOption("ODI");
  await expect(page.getByTestId("setup-match-engine")).toHaveText("Match engine: synthetic alpha (synthetic-alpha-01).");
  await expect(page.getByLabel("Import saved game")).toBeEnabled({ timeout: 30_000 });
  await page.getByLabel("Import saved game").setInputFiles(resolve(root, "tests/fixtures/rollout-step2/t20-v1.lcxxvi"));
  const strip = page.getByTestId("scorestrip");
  await expect(strip).toHaveAttribute("data-match-engine", "synthetic-alpha-01", { timeout: 30_000 });
  await page.locator("#ai-opponent-select").selectOption("");
  await playSomeBalls(page, 2);
  await page.reload();
  await expect(page.getByTestId("scorestrip")).toHaveAttribute("data-match-engine", "synthetic-alpha-01", { timeout: 60_000 });
  await expect(page.getByTestId("about-match-engines")).toContainText("A match keeps the engine it started with");
  expect(pageErrors).toEqual([]);
});
