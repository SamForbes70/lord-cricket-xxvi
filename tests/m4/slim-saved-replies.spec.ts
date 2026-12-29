import { test, expect, type Page } from "@playwright/test";
import { openMatchTab } from "../helpers/match-tabs.js";
import { acceptReviews } from "../helpers/accept-reviews.js";

test.beforeEach(({ page }) => acceptReviews(page));

/**
 * Owner decision 198 (docs/pavilion/SLIM_SAVED_REPLIES.md): a new match command record keeps the reply without the match
 * view and catalogue (LC_MATCH_SAVED_REPLY_SLIM_V1). A save written before it, whose records hold the whole reply, still
 * loads and plays on, its records are kept as they are, and copies, export and import still round-trip.
 */
type Row = { saveId: string; commandId: string; requestCanonical: string; responseJson: string; committedRevision: number };

async function settled(page: Page) {
  await expect(page.locator("#decision")).toHaveAttribute("aria-busy", "false");
}
async function start(page: Page) {
  await page.goto("/#exhibition");
  await expect(page.getByRole("button", { name: "Confirm XIs and start" })).toBeEnabled();
  await page.getByRole("button", { name: "Confirm XIs and start" }).click();
  await settled(page);
  await expect(page.getByTestId("save-status")).toContainText("Saved");
}
async function advance(page: Page) {
  await settled(page);
  const phase = await page.locator("#decision").getAttribute("data-phase");
  const target =
    phase === "TOSS" ? page.getByRole("button", { name: "Call heads" })
      : phase === "AWAITING_INNINGS" ? page.getByRole("button", { name: "Bat first" })
        : phase === "AWAITING_BATTER" || phase === "AWAITING_BOWLER" ? page.locator("button[data-candidate]:enabled").first()
          : page.getByRole("button", { name: "Next delivery" });
  await target.click();
  await settled(page);
  await expect(page.getByRole("alert")).toHaveCount(0);
}
async function revision(page: Page): Promise<number> {
  return Number(await page.locator("#decision").getAttribute("data-revision"));
}
async function activeSaveId(page: Page): Promise<string> {
  return page.evaluate(async () => {
    const open = indexedDB.open("lord-cricket-xxvi");
    const db = await new Promise<IDBDatabase>((resolve, reject) => { open.onsuccess = () => resolve(open.result); open.onerror = () => reject(open.error); });
    const get = db.transaction("settings", "readonly").objectStore("settings").get("activeSaveId");
    const row = await new Promise<{ value: string } | undefined>((resolve, reject) => { get.onsuccess = () => resolve(get.result); get.onerror = () => reject(get.error); });
    db.close();
    if (!row?.value) throw new Error("No active save");
    return row.value;
  });
}
async function saveIds(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    const open = indexedDB.open("lord-cricket-xxvi");
    const db = await new Promise<IDBDatabase>((resolve, reject) => { open.onsuccess = () => resolve(open.result); open.onerror = () => reject(open.error); });
    const keys = db.transaction("games", "readonly").objectStore("games").getAllKeys();
    const result = await new Promise<IDBValidKey[]>((resolve, reject) => { keys.onsuccess = () => resolve(keys.result); keys.onerror = () => reject(keys.error); });
    db.close();
    return result.map(String);
  });
}
async function commandRows(page: Page, saveId: string): Promise<Row[]> {
  const rows = await page.evaluate(async (id) => {
    const open = indexedDB.open("lord-cricket-xxvi");
    const db = await new Promise<IDBDatabase>((resolve, reject) => { open.onsuccess = () => resolve(open.result); open.onerror = () => reject(open.error); });
    const all = db.transaction("commands", "readonly").objectStore("commands").index("saveId").getAll(IDBKeyRange.only(id));
    const result = await new Promise<unknown[]>((resolve, reject) => { all.onsuccess = () => resolve(all.result); all.onerror = () => reject(all.error); });
    db.close();
    return result;
  }, saveId);
  return (rows as Row[]).sort((a, b) => a.committedRevision - b.committedRevision || (a.commandId < b.commandId ? -1 : 1));
}
/**
 * Rewrites every command record of a save the way a build before owner decision 198 wrote it: the whole reply, match
 * view and catalogue included. The view here is a stand-in of about 200 KB per record (the shape of the real reply's
 * top level, with a padded view); nothing in the game reads it.
 */
async function makeOldStyle(page: Page, saveId: string): Promise<void> {
  await page.evaluate(async (id) => {
    const open = indexedDB.open("lord-cricket-xxvi");
    const db = await new Promise<IDBDatabase>((resolve, reject) => { open.onsuccess = () => resolve(open.result); open.onerror = () => reject(open.error); });
    const tx = db.transaction("commands", "readwrite");
    const store = tx.objectStore("commands");
    const all = store.index("saveId").getAll(IDBKeyRange.only(id));
    const rows = await new Promise<Array<Record<string, unknown>>>((resolve, reject) => { all.onsuccess = () => resolve(all.result); all.onerror = () => reject(all.error); });
    for (const row of rows) {
      const slim = JSON.parse(String(row.responseJson)) as Record<string, unknown>;
      const whole = { catalog: null, error: slim.error, pins: slim.pins, requestId: slim.requestId, revision: slim.revision,
        verification: slim.verification, version: slim.version, view: { commentary: "x".repeat(200_000) } };
      store.put({ ...row, responseJson: JSON.stringify(whole) });
    }
    await new Promise<void>((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onabort = () => reject(tx.error); tx.onerror = () => reject(tx.error); });
    db.close();
  }, saveId);
}
function isSlim(row: Row): boolean {
  const reply = JSON.parse(row.responseJson) as Record<string, unknown>;
  return reply.savedReplyVersion === "LC_MATCH_SAVED_REPLY_SLIM_V1" && !("view" in reply) && !("catalog" in reply) && row.responseJson.length < 1_000;
}
function isWhole(row: Row): boolean {
  const reply = JSON.parse(row.responseJson) as Record<string, unknown>;
  return !("savedReplyVersion" in reply) && "view" in reply && "catalog" in reply;
}

test("new saves keep slim replies; an old save with whole replies loads, plays on, copies, exports and imports", async ({ page }, testInfo) => {
  await start(page);
  for (let i = 0; i < 6; i++) await advance(page);
  const saveId = await activeSaveId(page);

  // A new save: every command record keeps the slim reply.
  const fresh = await commandRows(page, saveId);
  expect(fresh.length).toBeGreaterThanOrEqual(6);
  for (const row of fresh) expect(isSlim(row), row.commandId).toBe(true);

  // The same save as an older build left it: every record holds the whole reply.
  await makeOldStyle(page, saveId);
  const old = await commandRows(page, saveId);
  for (const row of old) expect(isWhole(row), row.commandId).toBe(true);
  const oldBytes = old.reduce((sum, row) => sum + row.responseJson.length, 0);
  expect(oldBytes).toBeGreaterThan(old.length * 200_000);

  // It loads with the same match state, and plays on.
  const before = { revision: await revision(page), phase: await page.locator("#decision").getAttribute("data-phase"), score: await page.getByTestId("scorestrip").textContent() };
  await page.reload();
  await expect(page.locator("#decision")).toHaveAttribute("data-revision", String(before.revision));
  await expect(page.locator("#decision")).toHaveAttribute("data-phase", before.phase!);
  await expect(page.getByTestId("scorestrip")).toHaveText(before.score!);
  await expect(page.getByTestId("save-status")).toContainText("Saved");
  expect(await activeSaveId(page)).toBe(saveId);
  for (let i = 0; i < 3; i++) await advance(page);
  expect(await revision(page)).toBeGreaterThan(before.revision);

  // The old records are untouched; the new ones are slim.
  const mixed = await commandRows(page, saveId);
  const oldById = new Map(old.map((row) => [row.commandId, row]));
  const kept = mixed.filter((row) => oldById.has(row.commandId));
  const added = mixed.filter((row) => !oldById.has(row.commandId));
  expect(kept).toEqual(old);
  expect(added.length).toBeGreaterThanOrEqual(3);
  for (const row of added) expect(isSlim(row), row.commandId).toBe(true);
  const addedBytes = added.reduce((sum, row) => sum + row.responseJson.length, 0);
  expect(addedBytes).toBeLessThan(added.length * 1_000);

  await openMatchTab(page, "Saves");
  // A copy keeps every record as it is: whole replies stay whole, slim replies stay slim.
  await page.getByRole("button", { name: "Save copy" }).click();
  await settled(page);
  const copyId = (await saveIds(page)).find((id) => id.startsWith("manual-"))!;
  expect(copyId).toBeTruthy();
  const copied = await commandRows(page, copyId);
  const withoutSave = (rows: Row[]) => rows.map((row) => [row.commandId, row.requestCanonical, row.responseJson, row.committedRevision]);
  expect(withoutSave(copied)).toEqual(withoutSave(mixed));

  // Export and import round-trip: the archive carries the match, not the command records, so the imported history
  // rebuilds its records with an empty reply, as before; the imported match plays on with slim records.
  const revisionBeforeExport = await revision(page);
  await openMatchTab(page, "Saves");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Export current", exact: true }).click(),
  ]);
  const archivePath = testInfo.outputPath("mixed.lcxxvi");
  await download.saveAs(archivePath);
  const countBefore = (await saveIds(page)).length;
  await page.getByLabel("Import saved game").setInputFiles(archivePath);
  await expect.poll(async () => (await saveIds(page)).length, { timeout: 30_000 }).toBe(countBefore + 1);
  await settled(page);
  await expect(page.locator("#decision")).toHaveAttribute("data-revision", String(revisionBeforeExport));
  const importedId = await activeSaveId(page);
  expect(importedId).toMatch(/^import-/);
  const imported = await commandRows(page, importedId);
  expect(imported.length).toBeGreaterThan(0);
  for (const row of imported) expect(row.responseJson).toBe("");
  await advance(page);
  const afterImport = await commandRows(page, importedId);
  const importedNew = afterImport.filter((row) => row.responseJson !== "");
  expect(importedNew.length).toBeGreaterThanOrEqual(1);
  for (const row of importedNew) expect(isSlim(row), row.commandId).toBe(true);
});
