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
  await expect(page.getByTestId("setup-squad").first()).toContainText("Edited Gloves");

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

// Plan step 10, stage 10C (docs/pavilion/step10/STAGE10C_WORLD_EDITOR_EXHIBITIONS.md): the world editor. Rename a club,
// recolour it and change its pitch, save and reload; then swap two clubs' tiers in the
// 24-club world and play its edited ground in a T20 exhibition, whose exported roster holds the edits and not the swap.
test("an edited world saves, survives a reload and plays in an exhibition", async ({ page }) => {
  test.setTimeout(180_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  await page.goto("/#title");
  await page.getByRole("link", { name: /World editor/ }).click();
  const editor = page.getByTestId("world-editor");
  const message = page.getByTestId("world-editor-message");
  await expect(page).toHaveTitle("World editor | Lord Penwright KC Cricket 2027");
  const clubName = page.getByLabel("Club name");
  await expect(clubName).toHaveValue("Aster Harbour", { timeout: 30_000 });

  // The eight-club world: typing is one step of Undo, an empty name is never stored, and a duplicate is refused in words.
  await clubName.focus();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("Copper Vale");
  await expect(editor.getByRole("list", { name: "Problems with this world" })).toContainText("Copper Vale is also the name of club team-01.");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(message).toContainText("Not saved. Fix the problems listed below first.");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(clubName).toHaveValue("Aster Harbour");
  await clubName.fill("");
  await expect(clubName).toHaveAttribute("aria-invalid", "true");
  await clubName.fill("Aster Town");
  await page.getByLabel("Main colour").fill("#112233");
  const spin = page.getByLabel("Spin assistance");
  await spin.fill("90");
  await expect(editor.getByRole("list", { name: "Problems with this world" })).toContainText("Spin assistance is outside the original grounds' range, 36.02 to 74.03. Realism does not allow it.");
  await spin.fill("73.5");
  await expect(editor.getByRole("list", { name: "Problems with this world" })).toHaveCount(0);
  await page.getByLabel("Name of this world").fill("Eight clubs, edited");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(message).toContainText('Saved "Eight clubs, edited"');
  await page.reload();
  await expect(clubName).toHaveValue("Aster Town", { timeout: 30_000 });
  await expect(page.getByLabel("Main colour")).toHaveValue("#112233");
  await expect(spin).toHaveValue("73.5");
  await page.getByRole("button", { name: "Show the report" }).click();
  await expect(page.getByTestId("balance-report")).toContainText("Aster Town", { timeout: 30_000 });
  await page.getByRole("button", { name: "Hide the report" }).click();

  // The 24-club world: the page says a swap does nothing yet, and the club list and report follow it.
  await page.getByLabel("World", { exact: true }).selectOption({ label: "New world (24 clubs, three tiers)" });
  await expect(page.getByTestId("world-editor-swap-note")).toContainText("Swaps do nothing yet.", { timeout: 60_000 });
  const swap = page.locator("select").filter({ has: page.locator("option", { hasText: "Ember Plains (tier 1) with Glasswick (tier 2)" }) });
  await swap.selectOption({ label: "Ember Plains (tier 1) with Glasswick (tier 2)" });
  const club = page.getByLabel("Club to edit");
  await expect(club.locator("optgroup[label='Tier 1']")).toContainText("Glasswick");
  await club.selectOption("team-13");
  await clubName.fill("Glasswick Town");
  await page.getByLabel("Home ground name").fill("Glass Oval");
  await page.getByLabel("Seam assistance").fill("36");
  await page.getByRole("button", { name: "Show the report" }).click();
  await expect(page.getByRole("table", { name: "Tier 1: clubs" })).toContainText("Glasswick Town", { timeout: 30_000 });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.getByLabel("Name of this world").fill("Swapped");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(message).toContainText('Saved "Swapped"');

  await page.goto("/#exhibition");
  await page.getByLabel("World edits").selectOption({ label: "Swapped (24 clubs, Realism)" });
  await page.getByRole("button", { name: "Use world edits" }).click();
  await expect(page.getByTestId("edit-set-note")).toContainText('The world "Swapped" is ready for a new exhibition. It plays as an imported roster', { timeout: 60_000 });
  await expect(page.getByTestId("edit-set-note")).toContainText("Its tier swaps are not used in exhibitions.");
  await page.getByLabel("Your team").selectOption({ label: "Glasswick Town" });
  await page.getByLabel("Ground", { exact: true }).selectOption({ label: "Glass Oval" });
  await expect(page.getByLabel("Pitch and conditions")).toContainText("36 out of 100");
  await page.getByRole("button", { name: "Confirm XIs and start" }).click();
  await expect(page.getByTestId("scorestrip")).toContainText("Glass Oval", { timeout: 30_000 });
  await page.getByRole("button", { name: "Call heads" }).click();
  await expect(page.getByTestId("save-status")).toContainText("Saved", { timeout: 30_000 });
  await openMatchTab(page, "Saves");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export current" }).click();
  const bytes = readFileSync((await (await download).path())!);
  expect(JSON.parse(storedEntry(bytes, "manifest.json")).archiveVersion).toBe("LC_ARCHIVE_V7_ROSTER_GAMEPLAY_MODEL");
  const { world } = JSON.parse(storedEntry(bytes, "roster-pack.json"));
  expect(world.teams).toHaveLength(24);
  expect(world.teams.find((team: { teamId: string }) => team.teamId === "team-13").name).toBe("Glasswick Town");
  expect(world.teams.find((team: { teamId: string }) => team.teamId === "team-05").name).toBe("Ember Plains");
  expect(world.grounds.find((ground: { groundId: string }) => ground.groundId === "ground-13")).toMatchObject({ name: "Glass Oval", pitchPrior: { seamBp: 3600 } });
  expect(pageErrors).toEqual([]);
});
