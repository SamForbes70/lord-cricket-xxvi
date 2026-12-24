import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { openMatchTab } from "../helpers/match-tabs.js";

// One-day rollout, remaining paths (docs/decisions/ADR-047-GAMEPLAY-MODEL-ONE-DAY-REMAINING.md): a new one-day rain and
// player-review exhibition, a new imported-roster one-day exhibition and the one-day scenario challenges are played on
// calibrated-odi-01. Existing matches are covered unchanged by tests/ui/rollout-rain.spec.ts (a one-day rain match
// stored by main finishes on synthetic-alpha-01) and tests/ui/roster-import.spec.ts.

async function storedRain(page: Page): Promise<{ key: string; payload: string }[]> {
  return page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const open = indexedDB.open("lord-cricket-xxvi");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const request = open.result.transaction("projections", "readonly").objectStore("projections").getAll();
          request.onsuccess = () => {
            resolve((request.result as { scope: string; key: string; payload: string }[]).filter((r) => r.scope === "RAIN_MATCHES_V1"));
            open.result.close();
          };
          request.onerror = () => reject(request.error);
        };
      }),
  );
}

test("ADR 047 a new one-day rain and player-review match is played on calibrated-odi-01 and reopens on it", async ({ page }) => {
  test.setTimeout(300_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  await page.goto("/#rain");
  await expect(page.getByText("No rain matches yet.")).toBeVisible({ timeout: 30_000 });
  await page.getByLabel("Format").selectOption("ODI");
  await expect(page.getByTestId("rain-new-engine")).toContainText("calibrated one-day 2026 (calibrated-odi-01)");
  await page.getByRole("checkbox", { name: "Player reviews (DRS)" }).check();
  await page.getByRole("button", { name: "Start match" }).click();
  await expect(page.getByTestId("rain-engine")).toContainText("calibrated one-day 2026 (calibrated-odi-01)", { timeout: 60_000 });
  await page.getByRole("button", { name: "Simulate to the end" }).click();
  const result = page.getByTestId("rain-result");
  await expect(result).toHaveText(/won by|tied|No result/, { timeout: 180_000 });
  const text = (await result.textContent())!;
  const stored = (await storedRain(page)).map((r) => JSON.parse(r.payload));
  expect(stored).toHaveLength(1);
  expect(stored[0]).toMatchObject({ schemaId: "LC_EXTRA_RULES_RECORD_V3", rulesId: "LC_ODI_RAIN_01", rain: true, reviewRulesId: "LC_ODI_DRS_01", modelId: "calibrated-odi-01" });

  // After a reload the stored record is listed with its engine, replayed on it and reaches the same result.
  await page.reload();
  const saved = page.getByTestId(`rain-record-${stored[0].gameId}`);
  await expect(saved).toContainText("calibrated one-day 2026 (calibrated-odi-01)", { timeout: 30_000 });
  await saved.getByRole("button", { name: "Open" }).click();
  await expect(page.getByTestId("rain-engine")).toContainText("calibrated one-day 2026 (calibrated-odi-01)", { timeout: 120_000 });
  await expect(page.getByTestId("rain-result")).toHaveText(text, { timeout: 120_000 });
  await expect(page.getByRole("alert")).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});

test("ADR 047 an imported-roster one-day exhibition starts on calibrated-odi-01 and exports as V10", async ({ page }) => {
  test.setTimeout(180_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  const world = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.json", "utf8"));
  const players = world.players.map((player: Record<string, unknown>) => Object.fromEntries(Object.entries(player).filter(([key]) => key !== "provenance")));
  world.teams[0].name = "Imported Harbour";
  const source = JSON.stringify({ version: "LC_ROSTER_IMPORT_V1", sourceId: "adr047-roster", world: { ...world, players } });
  await page.goto("/#exhibition");
  await expect(page.getByLabel("Import roster")).toBeEnabled({ timeout: 30_000 });
  await page.getByLabel("Import roster").setInputFiles({ name: "roster.json", mimeType: "application/json", buffer: Buffer.from(source) });
  await expect(page.getByRole("status").filter({ hasText: "Imported roster ready" })).toBeVisible();
  await page.getByLabel("Format", { exact: true }).selectOption("ODI");
  // The set-up screen names the engine before the match starts.
  await expect(page.getByTestId("setup-match-engine")).toHaveText("Match engine: calibrated one-day 2026 (calibrated-odi-01).");
  await page.getByRole("button", { name: "Confirm XIs and start" }).click();
  const strip = page.getByTestId("scorestrip");
  await expect(strip).toContainText("Imported Harbour", { timeout: 30_000 });
  await expect(strip).toHaveAttribute("data-match-engine", "calibrated-odi-01");
  await page.getByRole("button", { name: "Call heads" }).click();
  await expect(page.getByTestId("save-status")).toContainText("Saved", { timeout: 30_000 });
  // A reload resumes the save on the model it records.
  await page.reload();
  await expect(page.getByTestId("scorestrip")).toHaveAttribute("data-match-engine", "calibrated-odi-01", { timeout: 60_000 });
  await expect(page.getByTestId("scorestrip")).toContainText("Imported Harbour");
  await openMatchTab(page, "Saves");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export current" }).click();
  const file = await (await download).path();
  // The archive stores its entries uncompressed, manifest.json first: read the manifest's JSON from the bytes.
  const text = readFileSync(file!).toString("latin1");
  const manifest = JSON.parse(text.slice(text.indexOf('{"archiveVersion"'), text.indexOf("PK", text.indexOf('{"archiveVersion"'))));
  expect(manifest.archiveVersion).toBe("LC_ARCHIVE_V10_ODI_ROSTER_GAMEPLAY_MODEL");
  expect(manifest.pins).toMatchObject({ model: "calibrated-odi-01", engine: "LC_ODI_MATCH_ROSTER_V3" });
  expect(pageErrors).toEqual([]);
});

test("ADR 047 the one-day scenario challenges start on calibrated-odi-01 at their new checkpoints", async ({ page }) => {
  test.setTimeout(240_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  await page.goto("/#scenarios");
  const list = page.getByRole("list", { name: "Scenario challenges" });
  await expect(list.locator("> li")).toHaveCount(12, { timeout: 30_000 });
  for (const id of ["odi-tail-rescue", "odi-last-ten", "odi-cup-final-defence", "odi-cup-final-chase"])
    await expect(page.getByTestId(`scenario-engine-${id}`)).toHaveText("calibrated one-day 2026 (calibrated-odi-01)");
  await page.getByRole("button", { name: "Play Lower-order rescue" }).click();
  const banner = page.getByTestId("scenario-banner");
  await expect(banner).toBeVisible({ timeout: 120_000 });
  await expect(page.getByTestId("scenario-objective")).toHaveText("Objective: Score 31 from the last 26 balls with 3 wickets in hand.");
  await expect(banner).toContainText("Copper Vale are 146 for 7 after 45.4 overs");
  await expect(page.getByTestId("scorestrip")).toHaveAttribute("data-match-engine", "calibrated-odi-01");
  // A reload resumes the scenario match on the model it records.
  await page.reload();
  await expect(page.getByTestId("scorestrip")).toHaveAttribute("data-match-engine", "calibrated-odi-01", { timeout: 60_000 });
  await expect(page.getByTestId("scenario-banner")).toBeVisible();
  expect(pageErrors).toEqual([]);
});
