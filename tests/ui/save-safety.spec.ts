import { copyFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

// Stage 11A, save safety (docs/pavilion/step11/STAGE11A_SAVE_SAFETY.md): Settings shows the address, asks the browser
// to keep the game's storage, backs up every save to one file, and restores that file one save at a time, here (an
// unchanged save left alone, a changed one replaced only on request) and in a fresh browser whose game then continues
// the restored match.

async function startExhibition(page: Page) {
  await page.goto("/#exhibition");
  await expect(page.getByRole("button", { name: "Confirm XIs and start" })).toBeEnabled({ timeout: 30_000 });
  await page.getByRole("button", { name: "Confirm XIs and start" }).click();
  await expect(page.getByRole("button", { name: "Call heads" })).toBeEnabled({ timeout: 30_000 });
  await expect(page.getByTestId("save-status")).toContainText("Saved", { timeout: 30_000 });
}

/** Every stored row of the saves with a game record, as JSON in key order (writer leases left out). */
async function savedRows(page: Page): Promise<Record<string, string[]>> {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("lord-cricket-xxvi");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const all = <T,>(request: IDBRequest<T>) => new Promise<T>((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
    const saveIds = (await all(db.transaction("games", "readonly").objectStore("games").getAllKeys())) as string[];
    const out: Record<string, string[]> = {};
    for (const saveId of saveIds) {
      const rows: string[] = [];
      for (const store of ["games", "snapshots", "events", "commands", "projections"]) {
        const range = store === "games" ? IDBKeyRange.only(saveId) : IDBKeyRange.bound([saveId], [saveId, []]);
        for (const value of await all(db.transaction(store, "readonly").objectStore(store).getAll(range))) rows.push(`${store} ${JSON.stringify(value)}`);
      }
      out[saveId] = rows;
    }
    db.close();
    return out;
  });
}

test("back up all saves, then restore them one at a time here (replacing a changed save) and in a fresh browser", async ({ page, browser, baseURL }) => {
  test.setTimeout(240_000);
  await startExhibition(page);
  await page.evaluate(() => localStorage.setItem("lcxxvi-career-scale", "125"));

  await page.goto("/#settings");
  const safety = page.getByTestId("save-safety");
  await expect(safety.getByRole("heading", { level: 2, name: "Save safety" })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId("save-safety-origin")).toContainText(new URL(baseURL!).origin);
  await expect(page.getByTestId("save-safety-persist")).not.toHaveText("Checking…");
  await expect(page.getByTestId("save-safety-persist")).not.toHaveText("");

  const downloading = page.waitForEvent("download");
  await page.getByTestId("save-safety-backup").click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/^lord-penwright-kc-cricket-saves-.*\.lcxxvi-saves$/);
  const file = test.info().outputPath(download.suggestedFilename());
  await download.saveAs(file);
  await expect(page.getByTestId("save-safety-backup-status")).toContainText(/Backup ready: 1 save and \d+ records?/, { timeout: 60_000 });
  const before = await savedRows(page);
  expect(Object.keys(before)).toHaveLength(1);

  // Restoring into the same browser finds the match already here and writes nothing over it.
  await page.getByTestId("save-safety-restore-file").setInputFiles(file);
  const units = page.getByTestId("save-safety-unit");
  const match = units.and(page.locator('[data-unit-kind="SAVE"]'));
  await expect(match).toHaveCount(1);
  await expect(match).toContainText("Already here, unchanged", { timeout: 60_000 });
  await expect(page.getByTestId("save-safety-bundle-info")).toContainText(new URL(baseURL!).origin);

  // Change the save here (a new title and an extra event row): it is now a conflict, kept until the player replaces it,
  // and the replace (staged, checked, then swapped in one transaction) gives back exactly the backed-up rows.
  await page.evaluate(async (saveId) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("lord-cricket-xxvi");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const tx = db.transaction(["games", "events"], "readwrite");
    const games = tx.objectStore("games");
    const read = games.get(saveId);
    read.onsuccess = () => games.put({ ...read.result, title: "Changed here" });
    tx.objectStore("events").put({ saveId, sequence: 999_999, changedHere: true });
    await new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); });
    db.close();
  }, Object.keys(before)[0]!);
  await page.getByTestId("save-safety-restore-file").setInputFiles(file);
  await expect(match).toContainText("A different version is here", { timeout: 60_000 });
  await match.getByRole("button", { name: "Replace the one here…" }).click();
  await match.getByRole("button", { name: "Replace it" }).click();
  await expect(match).toContainText("Replaced with the backup's version", { timeout: 60_000 });
  expect(await savedRows(page)).toEqual(before);

  // A fresh browser: everything is new, restored one save at a time, and the game continues the match at the toss.
  const context = await browser.newContext();
  try {
    const fresh = await context.newPage();
    await fresh.goto("/#settings");
    await expect(fresh.getByTestId("save-safety")).toBeVisible({ timeout: 30_000 });
    // Under the name a backup had when the game was Lord Cricket XXVI: the contents decide, not the name.
    const oldName = test.info().outputPath("lord-cricket-saves-2026-12-30-09-00-00.lcxxvi-saves");
    copyFileSync(file, oldName);
    await fresh.getByTestId("save-safety-restore-file").setInputFiles(oldName);
    const freshUnits = fresh.getByTestId("save-safety-unit");
    await expect(freshUnits.and(fresh.locator('[data-unit-kind="SAVE"]'))).toContainText("Not in this browser yet", { timeout: 60_000 });
    const all = fresh.getByTestId("save-safety-restore-all");
    await expect(all).toBeEnabled();
    await all.click();
    await expect(fresh.getByTestId("save-safety-restore-status")).toContainText("Finished.", { timeout: 60_000 });
    await expect(freshUnits.and(fresh.locator('[data-unit-kind="SAVE"]'))).toContainText("Restored");
    await expect(freshUnits.filter({ hasText: "Something went wrong" })).toHaveCount(0);
    await expect(freshUnits.filter({ hasText: "damaged" })).toHaveCount(0);
    expect(await savedRows(fresh)).toEqual(before);
    // The fresh browser already has its own text scale, so the settings are a conflict: left alone until replaced.
    const settings = freshUnits.and(fresh.locator('[data-unit-kind="SETTINGS"]'));
    await expect(settings).toContainText("A different version is here");
    expect(await fresh.evaluate(() => localStorage.getItem("lcxxvi-career-scale"))).not.toBe("125");
    await settings.getByRole("button", { name: "Replace the one here…" }).click();
    await settings.getByRole("button", { name: "Replace it" }).click();
    await expect(settings).toContainText("Replaced with the backup's version", { timeout: 30_000 });
    expect(await fresh.evaluate(() => localStorage.getItem("lcxxvi-career-scale"))).toBe("125");

    await fresh.goto("/#title");
    const resume = fresh.getByTestId("title-continue");
    await expect(resume).toHaveAttribute("data-kind", "MATCH", { timeout: 30_000 });
    await expect(resume).toContainText("In progress: at the toss");
    await resume.click();
    await expect(fresh.locator("#decision")).toHaveAttribute("data-phase", "TOSS", { timeout: 30_000 });
  } finally {
    await context.close();
  }
});
