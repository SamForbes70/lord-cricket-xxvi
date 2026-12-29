import { test, expect, type Page } from "@playwright/test";
import { openMatchTab } from "../helpers/match-tabs.js";
import { acceptReviews } from "../helpers/accept-reviews.js";

test.beforeEach(({ page }) => acceptReviews(page));

/**
 * P1 item 3, stage 1 (docs/design/TACTICAL_DIRECTIVES.md, section 9): a match WITH a directive journal (standing orders
 * set and applied) whose newest checkpoint is damaged recovers into a new slot and plays on with no alert. The journal
 * travels into the recovered slot as of the recovered checkpoint, the orders stay in force, and new applications are
 * saved there. Before the fix the recovered slot had no journal row, and the first command after recovery failed with
 * "Save failed. DIRECTIVE_JOURNAL_NOT_ON_SAVE".
 */

async function settled(page: Page) {
  await expect(page.locator("#decision")).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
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
async function playSteps(page: Page, count: number) {
  for (let i = 0; i < count; i++) await advance(page);
}
async function activeSaveId(page: Page): Promise<string> {
  return page.evaluate(async () => {
    const open = indexedDB.open("lord-cricket-xxvi", 1);
    const db = await new Promise<IDBDatabase>((resolve, reject) => { open.onsuccess = () => resolve(open.result); open.onerror = () => reject(open.error); });
    const get = db.transaction("settings", "readonly").objectStore("settings").get("activeSaveId");
    const row = await new Promise<{ value: string } | undefined>((resolve, reject) => { get.onsuccess = () => resolve(get.result as { value: string } | undefined); get.onerror = () => reject(get.error); });
    db.close();
    if (!row?.value) throw new Error("No active save");
    return row.value;
  });
}
/** The stored directive journal of a save: its entries' kinds, or null when the save has no journal row. */
async function storedJournal(page: Page, saveId: string): Promise<string[] | null> {
  return page.evaluate(async (id) => {
    const open = indexedDB.open("lord-cricket-xxvi", 1);
    const db = await new Promise<IDBDatabase>((resolve, reject) => { open.onsuccess = () => resolve(open.result); open.onerror = () => reject(open.error); });
    const get = db.transaction("settings", "readonly").objectStore("settings").get(`directives:${id}`);
    const row = await new Promise<{ value: { entries: { kind: string }[] } } | undefined>((resolve, reject) => { get.onsuccess = () => resolve(get.result as never); get.onerror = () => reject(get.error); });
    db.close();
    return row ? row.value.entries.map((e) => e.kind) : null;
  }, saveId);
}

test("a match with standing orders recovers from a damaged newest checkpoint and plays on with its orders", async ({ page }) => {
  await page.goto("/#exhibition");
  await expect(page.getByRole("button", { name: "Confirm XIs and start" })).toBeEnabled();
  await page.getByRole("button", { name: "Confirm XIs and start" }).click();
  await settled(page);
  await expect(page.getByTestId("save-status")).toContainText("Saved");
  for (let n = 0; n < 10 && (await page.locator("#decision").getAttribute("data-phase")) !== "READY"; n += 1) await advance(page);
  await expect(page.locator("#decision")).toHaveAttribute("data-phase", "READY");

  // Orders that change the very next ball's plan whichever side the toss put the player on.
  const panel = page.getByTestId("standing-orders");
  await openMatchTab(page, "Tactics");
  await panel.getByTestId("orders-editor").locator("summary").click();
  const tempo = panel.getByTestId("tempo-select");
  for (let n = 0; n < await tempo.count(); n += 1) await tempo.nth(n).selectOption("ANCHOR");
  const spells = panel.locator('select[aria-label^="Spell plan for"]');
  for (let n = 0; n < await spells.count(); n += 1) await spells.nth(n).selectOption("FLAT_OUT");
  await panel.getByTestId("orders-apply").click();
  await settled(page);
  await expect(panel.getByTestId("active-orders")).toContainText("Anchor (1, 2, 3)");
  await playSteps(page, 6);
  await expect(panel.getByTestId("orders-applied").locator("li").first()).toBeVisible();

  const damagedSaveId = await activeSaveId(page);
  const before = await storedJournal(page, damagedSaveId);
  expect(before?.[0]).toBe("SHEET");
  expect(before?.filter((k) => k === "APPLIED").length).toBeGreaterThan(0);

  // Damage the newest checkpoint, as tests/m4/persistence.spec.ts does.
  await page.evaluate(async (saveId) => {
    const open = indexedDB.open("lord-cricket-xxvi", 1);
    const db = await new Promise<IDBDatabase>((resolve, reject) => { open.onsuccess = () => resolve(open.result); open.onerror = () => reject(open.error); });
    const tx = db.transaction(["games", "snapshots"], "readwrite");
    const gameReq = tx.objectStore("games").get(saveId);
    const game = await new Promise<{ checkpointGeneration: number }>((resolve, reject) => { gameReq.onsuccess = () => resolve(gameReq.result as never); gameReq.onerror = () => reject(gameReq.error); });
    const snapReq = tx.objectStore("snapshots").get([saveId, game.checkpointGeneration]);
    const snapshot = await new Promise<Record<string, unknown>>((resolve, reject) => { snapReq.onsuccess = () => resolve(snapReq.result as never); snapReq.onerror = () => reject(snapReq.error); });
    snapshot.payload = `${String(snapshot.payload)} `;
    tx.objectStore("snapshots").put(snapshot);
    await new Promise<void>((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onabort = () => reject(tx.error); tx.onerror = () => reject(tx.error); });
    db.close();
  }, damagedSaveId);

  await page.reload();
  await expect(page.locator("p.recovery")).toContainText("brought back from its last good save point");
  await settled(page);
  await expect(page.getByRole("alert")).toHaveCount(0);
  const recoveredId = await activeSaveId(page);
  expect(recoveredId).toMatch(/^recovered-/);
  // The journal is in the recovered slot (up to the recovered checkpoint), and the damaged source keeps its own.
  const carried = await storedJournal(page, recoveredId);
  expect(carried?.[0]).toBe("SHEET");
  expect(await storedJournal(page, damagedSaveId)).toEqual(before);
  await expect(page.getByTestId("standing-orders").getByTestId("active-orders")).toContainText("Anchor (1, 2, 3)");

  // New orders in the recovered slot are saved there (the other journal write path), then play on with no alert.
  const recoveredPanel = page.getByTestId("standing-orders");
  await openMatchTab(page, "Tactics");
  await recoveredPanel.getByTestId("orders-editor").locator("summary").click();
  await recoveredPanel.getByTestId("tempo-select").first().selectOption("FLOATER");
  await recoveredPanel.getByTestId("orders-apply").click();
  await settled(page);
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(recoveredPanel.getByTestId("active-orders")).toContainText("Floater (2, 2, 4)");
  await playSteps(page, 6);
  const after = await storedJournal(page, recoveredId);
  expect(after!.length).toBeGreaterThan(carried!.length);
  expect(after!.slice(0, carried!.length)).toEqual(carried);
});
