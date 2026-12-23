import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { newPlayerEditSet, setPlayerEditField } from "@lcxxvi/simulation";
import { TIERED_WORLD_PINS } from "@lcxxvi/data/tiered";

/**
 * Player Editor stage E2b (docs/pavilion/editor/STAGE_E2B_BUILD.md): a set made on the three-tier world in the editor
 * (one player renamed, one rating changed, traits set) is saved and starts a new three-tier career, which shows its
 * marking and development line, keeps them after a reload, and exports and imports. A stored set that the three-tier
 * checks refuse (two players with one name, owner item 197) is listed with its reason and cannot be chosen.
 */
const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
type TieredPlayer = { playerId: string; name: string; skills: { T20: { timing: number } } };
const world = JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.json").toString("utf8")) as {
  teams: { teamId: string; squadIds: string[] }[]; players: TieredPlayer[];
};
const CLUB = "team-17";
const player = world.players.find((p) => p.playerId === world.teams.find((t) => t.teamId === CLUB)!.squadIds[0])!;
const RENAMED = "Arlo Pennyfeather";
const timing = player.skills.T20.timing <= 84 ? player.skills.T20.timing + 2 : player.skills.T20.timing - 2;

/** A sealed three-tier set that the editor would not save: two players share a name (refusal R7). */
const REFUSED_ID = "es-00000000000e2bf0";
const refused = setPlayerEditField(
  newPlayerEditSet({ editSetId: REFUSED_ID, label: "Twin names", base: world as never, baseWorldCanonicalSha256: TIERED_WORLD_PINS.worldCanonicalSha256, mode: "REALISM", now: "2026-12-22T00:00:00.000Z" }),
  world as never, world.players[1]!.playerId, "name", world.players[0]!.name, "2026-12-22T00:01:00.000Z",
);

/** Visible controls with no accessible name (the release audit's rule, as in tiered-career-stage4b.spec.ts). */
async function unlabelledControls(page: Page): Promise<string[]> {
  return page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>("button, input, select, textarea, summary, a[href]"))
    .filter((el) => el.offsetParent !== null)
    .filter((el) => {
      const id = el.getAttribute("id");
      return !el.getAttribute("aria-label")?.trim() && !el.getAttribute("aria-labelledby")?.trim() && !el.closest("label")?.textContent?.trim()
        && !(id && document.querySelector(`label[for="${CSS.escape(id)}"]`)?.textContent?.trim()) && !el.textContent?.trim();
    })
    .map((el) => el.outerHTML.slice(0, 120)));
}

test("a three-tier edit set starts a marked career that reloads, exports and imports; a refused set cannot be chosen", async ({ page, browser }) => {
  test.setTimeout(600_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));

  // The editor: a new set on the three-tier world.
  await page.goto("/#player-editor");
  await page.getByLabel("Edit set", { exact: true }).selectOption("new-tiers", { timeout: 30_000 });
  // Owner's Q1 answer: the raised limit applies only once a rating is changed or a player added.
  const development = page.getByTestId("player-editor-development");
  await expect(development).toContainText("rise to 86", { timeout: 60_000 });
  await expect(development).toContainText("below 18 rise to 18");
  await page.getByLabel("Search players").fill(player.playerId);
  await page.locator(".pe-players li").first().getByRole("button").click();
  const detail = page.locator(".pe-detail");
  await expect(detail.getByRole("heading", { name: new RegExp(player.name) })).toBeVisible();
  await page.locator("#pe-T20-timing").fill(String(timing));
  await expect(detail.locator(".pe-marker")).toHaveText("Edited");
  await expect(development).toContainText("can rise to 95");
  await page.getByRole("tab", { name: "Identity" }).click();
  await page.getByLabel("Display name").fill(RENAMED);
  const traits = page.getByTestId("player-editor-traits");
  await traits.getByRole("checkbox").check();
  await traits.getByLabel("Temperament").selectOption({ label: "Calm" });
  await page.getByLabel("Name of this set").fill("E2b spec world");
  expect(await unlabelledControls(page)).toEqual([]);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByTestId("player-editor-message")).toContainText('Saved "E2b spec world"');

  // A refused set, written straight to the game's database as a set from elsewhere would be.
  await page.evaluate(async (row) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => { const r = indexedDB.open("lord-cricket-xxvi", 1); r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });
    await new Promise<void>((resolve, reject) => { const tx = db.transaction("settings", "readwrite"); tx.objectStore("settings").put(row); tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error); });
    db.close();
  }, { key: `player-edit-set:v1:${REFUSED_ID}`, value: refused });

  // The new-career page offers both; the refused one says why and cannot be chosen.
  await page.goto("/#tiered-career");
  await expect(page.getByTestId(`tiered-club-${CLUB}`)).toBeEnabled({ timeout: 60_000 });
  const worlds = page.getByTestId("tiered-world");
  await expect(page.getByTestId(`tiered-world-${REFUSED_ID}`)).toBeDisabled({ timeout: 60_000 });
  await expect(worlds).toContainText("Twin names (Realism) (cannot start a career:");
  await worlds.getByRole("radio", { name: /E2b spec world/ }).check();
  await expect(page.getByTestId("tiered-world-note")).toContainText("custom world");
  expect(await unlabelledControls(page)).toEqual([]);
  await page.getByTestId(`tiered-club-${CLUB}`).click();
  const status = page.getByTestId("tiered-status");
  await expect(status).toContainText("Season 1", { timeout: 240_000 });
  const marking = page.getByTestId("tiered-world-edit");
  await expect(marking).toContainText("Custom world: E2b spec world.");
  await expect(marking).toContainText("95");
  expect(await unlabelledControls(page)).toEqual([]);
  await page.getByTestId("tiered-nav-squad").click();
  await expect(page.getByTestId("tiered-squad-table")).toContainText(RENAMED, { timeout: 60_000 });

  await page.reload();
  await expect(status).toContainText("Season 1", { timeout: 120_000 });
  await expect(marking).toContainText("Custom world: E2b spec world.");
  await expect(marking).toContainText("95");

  // Export, then import into a fresh profile: the set travels with the career.
  await page.getByTestId("tiered-export").click();
  const link = page.getByRole("link", { name: /^Download / });
  await expect(link).toBeVisible({ timeout: 240_000 });
  const [download] = await Promise.all([page.waitForEvent("download"), link.click()]);
  const bytes = readFileSync((await download.path())!);
  expect(pageErrors).toEqual([]);

  const fresh = await browser.newContext();
  const other = await fresh.newPage();
  const otherErrors: string[] = [];
  other.on("pageerror", (err) => otherErrors.push(err.message));
  await other.goto("/#tiered-career");
  await expect(other.getByTestId(`tiered-club-${CLUB}`)).toBeEnabled({ timeout: 60_000 });
  await other.getByTestId("tiered-import").setInputFiles({ name: download.suggestedFilename(), mimeType: "application/zip", buffer: bytes });
  await expect(other.getByTestId("tiered-status")).toContainText("Season 1", { timeout: 240_000 });
  await expect(other.getByTestId("tiered-world-edit")).toContainText("Custom world: E2b spec world.");
  await other.getByTestId("tiered-nav-squad").click();
  await expect(other.getByTestId("tiered-squad-table")).toContainText(RENAMED, { timeout: 60_000 });
  await expect(other.getByTestId("tiered-problem")).toHaveCount(0);
  expect(otherErrors).toEqual([]);
  await fresh.close();
});
