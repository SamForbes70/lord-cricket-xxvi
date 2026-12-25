import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { openMatchTab } from "../helpers/match-tabs.js";

/** The stored (uncompressed) entry `name` of a portable archive, read from its local file headers. */
function storedEntry(bytes: Buffer, name: string): string {
  for (let at = bytes.indexOf("PK\x03\x04", 0, "latin1"); at >= 0; at = bytes.indexOf("PK\x03\x04", at + 4, "latin1")) {
    const size = bytes.readUInt32LE(at + 18);
    const nameLength = bytes.readUInt16LE(at + 26);
    const extraLength = bytes.readUInt16LE(at + 28);
    if (bytes.toString("utf8", at + 30, at + 30 + nameLength) !== name) continue;
    const start = at + 30 + nameLength + extraLength;
    return bytes.toString("utf8", start, start + size);
  }
  throw new Error(`No ${name} in the archive.`);
}

// Owner item 182 (docs/pavilion/editor/STAGE_E2A_ROSTER_PATH.md): a player edit set with ability edits plays as an
// imported roster. Edit a rating and a name, save, choose the set for a T20 exhibition, start it on the roster
// calibration, and export: the archive's roster pack holds the edited rating, with the player marked user supplied.
test("an ability-edited set starts a T20 exhibition through the roster import path", async ({ page }) => {
  test.setTimeout(180_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  await page.goto("/#exhibition");
  const pencil = page.getByRole("link", { name: "Edit Ulen Elmcroft in the player editor" });
  await expect(pencil).toBeVisible({ timeout: 30_000 });
  await pencil.click();
  const detail = page.locator(".pe-detail");
  await expect(detail.getByRole("heading", { name: /Ulen Elmcroft/ })).toBeVisible({ timeout: 30_000 });
  // 75 keeps p001's defence within Realism's 37 points of its one-day and red-ball values.
  await page.locator("#pe-T20-defence").fill("75");
  await page.getByRole("tab", { name: "Identity" }).click();
  await page.getByLabel("Display name").fill("Edited Gloves");
  await page.getByLabel("Name of this set").fill("Roster path set");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByTestId("player-editor-message")).toContainText('Saved "Roster path set"');

  await page.goto("/#exhibition");
  await page.getByLabel("Player edit set").selectOption({ label: "Roster path set (Realism)" });
  await page.getByRole("button", { name: "Use player edits" }).click();
  await expect(page.getByTestId("edit-set-note")).toContainText('Edits from "Roster path set" are ready');
  await expect(page.getByTestId("edit-set-picker")).toContainText("plays as an imported roster");
  await expect(page.getByTestId("edit-set-picker").getByRole("button", { name: "Use its names only" })).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Your roster is ready" })).toHaveCount(0);
  await expect(page.getByTestId("setup-match-engine")).toHaveAttribute("data-engine", "calibrated-t20-03");
  await expect(page.locator(".setup .squad").first()).toContainText("Edited Gloves");

  await page.getByRole("button", { name: "Confirm XIs and start" }).click();
  await expect(page.getByTestId("scorestrip")).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "Call heads" }).click();
  await expect(page.getByTestId("save-status")).toContainText("Saved", { timeout: 30_000 });
  await openMatchTab(page, "Saves");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export current" }).click();
  const bytes = readFileSync((await (await download).path())!);
  const manifest = JSON.parse(storedEntry(bytes, "manifest.json"));
  expect(manifest.archiveVersion).toBe("LC_ARCHIVE_V7_ROSTER_GAMEPLAY_MODEL");
  expect(manifest.pins).toMatchObject({ model: "calibrated-t20-03", engine: "LC_T20_MATCH_ROSTER_V3" });
  const pack = JSON.parse(storedEntry(bytes, "roster-pack.json"));
  const edited = pack.world.players.find((p: { playerId: string }) => p.playerId === "p001");
  expect(edited.name).toBe("Edited Gloves");
  expect(edited.skills.T20.defence).toBe(75);
  expect(edited.provenance.kind).toBe("USER_SUPPLIED");
  expect(edited.provenance.sourceId).toMatch(/^edit-set-es-[a-f0-9]{16}$/);
  expect(pageErrors).toEqual([]);
});
