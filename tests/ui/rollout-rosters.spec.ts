import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { openMatchTab } from "../helpers/match-tabs.js";

// Rollout step 5, slice 3 (docs/decisions/ADR-040-GAMEPLAY-MODEL-IMPORTED-ROSTERS.md): a new imported-roster T20
// exhibition is on calibrated-t20-03, says so before it starts, and exports as LC_ARCHIVE_V7_ROSTER_GAMEPLAY_MODEL.
// tests/ui/roster-import.spec.ts plays, reloads, exports, imports and verifies such matches unchanged.
test("Rollout 5 an imported-roster T20 exhibition starts on calibrated-t20-03 and exports as V7", async ({ page }) => {
  test.setTimeout(180_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  const world = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.json", "utf8"));
  const players = world.players.map((player: Record<string, unknown>) => Object.fromEntries(Object.entries(player).filter(([key]) => key !== "provenance")));
  world.teams[0].name = "Imported Harbour";
  const source = JSON.stringify({ version: "LC_ROSTER_IMPORT_V1", sourceId: "rollout5-roster", world: { ...world, players } });
  await page.goto("/#exhibition");
  await expect(page.getByLabel("Import roster")).toBeEnabled({ timeout: 30_000 });
  await page.getByLabel("Import roster").setInputFiles({ name: "roster.json", mimeType: "application/json", buffer: Buffer.from(source) });
  await expect(page.getByRole("status").filter({ hasText: "Your roster is ready" })).toBeVisible();
  await expect(page.getByTestId("setup-match-engine")).toHaveAttribute("data-engine", "calibrated-t20-03");
  await page.getByRole("button", { name: "Confirm XIs and start" }).click();
  await expect(page.getByTestId("scorestrip")).toContainText("Imported Harbour", { timeout: 30_000 });
  await page.getByRole("button", { name: "Call heads" }).click();
  await expect(page.getByTestId("save-status")).toContainText("Saved", { timeout: 30_000 });
  await openMatchTab(page, "Saves");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export current" }).click();
  const file = await (await download).path();
  // The archive stores its entries uncompressed, manifest.json first: read the manifest's JSON from the bytes.
  const text = readFileSync(file!).toString("latin1");
  const manifest = JSON.parse(text.slice(text.indexOf('{"archiveVersion"'), text.indexOf("PK", text.indexOf('{"archiveVersion"'))));
  expect(manifest.archiveVersion).toBe("LC_ARCHIVE_V7_ROSTER_GAMEPLAY_MODEL");
  expect(manifest.pins).toMatchObject({ model: "calibrated-t20-03", engine: "LC_T20_MATCH_ROSTER_V3" });
  expect(pageErrors).toEqual([]);
});
