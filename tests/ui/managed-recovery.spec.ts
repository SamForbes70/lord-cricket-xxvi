import { readFileSync } from "node:fs";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium, expect, firefox, test, type Page } from "@playwright/test";
import { expectCareerOpponentLocked, playOneAgainstComputer } from "./computer-opponent-helpers.js";
import { chromiumLocalPortsArgs } from "../../scripts/chromium-local-ports-args.mjs";
import { chromiumNetLogArgs } from "../../scripts/chromium-netlog-args.mjs";
import { playOnWithoutRenewing } from "./contract-warning-helpers.js";
import { openMatchTab } from "../helpers/match-tabs.js";

test.beforeEach(({ page }) => playOnWithoutRenewing(page));

const BANNER = /this result will return to the management career only after the match is complete/i;
const COMPLETED = "Your club has played 1 of 14 matches.";

async function startStandardMatch(page: Page) {
  await page.goto("/#career");
  await page.getByRole("button", { name: /Aster Harbour/i }).click();
  const advance = page.getByRole("button", { name: "Advance to match day" });
  if (await advance.isVisible()) {
    await advance.click();
    await expect(page.getByRole("button", { name: "Play match" })).toBeEnabled({ timeout: 60_000 });
  }
  await page.getByRole("button", { name: "Play match" }).click();
  await expect(page.locator("#decision")).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });
  await expectCareerOpponentLocked(page);
}

async function startEditedWorldMatch(page: Page) {
  await page.goto("/#career");
  await page.getByRole("button", { name: "Edit names and colours" }).click();
  await page.getByLabel("Team name", { exact: true }).fill("Quay Rovers");
  await page.getByLabel("Ground name", { exact: true }).fill("Recovery Park");
  await page.getByRole("button", { name: "Use for new career" }).click();
  await page.getByRole("button", { name: /Quay Rovers/i }).click();
  const advance = page.getByRole("button", { name: "Advance to match day" });
  if (await advance.isVisible()) {
    await advance.click();
    await expect(page.getByRole("button", { name: "Play match" })).toBeEnabled({ timeout: 60_000 });
  }
  await page.getByRole("button", { name: "Play match" }).click();
  await expect(page.locator("#decision")).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });
  await expectCareerOpponentLocked(page);
}

async function startRosterMatch(page: Page) {
  const world = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.json", "utf8"));
  const players = world.players.map((player: Record<string, unknown>) => Object.fromEntries(Object.entries(player).filter(([key]) => key !== "provenance")));
  const source = JSON.stringify({ version: "LC_ROSTER_IMPORT_V1", sourceId: "recovery-roster", world: { ...world, players } });
  await page.goto("/#roster-career");
  await page.getByLabel("Roster JSON").setInputFiles({ name: "roster.json", mimeType: "application/json", buffer: Buffer.from(source) });
  await page.getByRole("button", { name: "Start roster career" }).click();
  await expect(page.getByText("0/56 fixtures")).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "Play next managed match" }).click();
  await expect(page.locator("#decision")).toHaveAttribute("aria-busy", "false", { timeout: 120_000 });
  await expectCareerOpponentLocked(page);
}

async function playOne(page: Page) {
  await playOneAgainstComputer(page);
  await expect(page.getByRole("alert")).toHaveCount(0);
}

async function playToEnd(page: Page) {
  for (let steps = 0; (await page.locator("#decision").getAttribute("data-phase")) !== "COMPLETE"; steps++) {
    expect(steps).toBeLessThan(450);
    await playOne(page);
  }
}

async function playSome(page: Page, steps: number) {
  for (let i = 0; i < steps; i++) {
    if ((await page.locator("#decision").getAttribute("data-phase")) === "COMPLETE") return;
    await playOne(page);
  }
}

/** The revision once the page has stopped changing, so a command still in flight is never read as final. */
async function settledRevision(page: Page): Promise<string> {
  for (let attempt = 0; attempt < 20; attempt++) {
    await expect(page.locator("#decision")).toHaveAttribute("aria-busy", "false");
    const before = await page.locator("#decision").getAttribute("data-revision");
    await page.waitForTimeout(800);
    const after = await page.locator("#decision").getAttribute("data-revision");
    if (before === after && (await page.locator("#decision").getAttribute("aria-busy")) === "false") return after!;
  }
  throw new Error("The match revision did not settle.");
}

/**
 * A recovered career tab re-enables the AI opponent, exactly as a fresh launch does, so it may take its
 * pending decision as soon as the page opens. The restored revision is therefore at least the saved one.
 */
async function expectRestored(page: Page, savedRevision: string) {
  await expect.poll(async () => Number(await page.locator("#decision").getAttribute("data-revision")), { timeout: 60_000 }).toBeGreaterThanOrEqual(Number(savedRevision));
}

/**
 * A recovered career tab plays against the computer captain, exactly as a fresh launch does (the opposition is locked
 * to it), so the spec lets any pending computer decision land and the revision settle before stepping.
 */
async function settleAgainstComputer(page: Page) {
  await expectCareerOpponentLocked(page);
  await expect(page.locator("#decision")).toHaveAttribute("aria-busy", "false");
  await settledRevision(page);
}

async function awaitWritable(page: Page) {
  // The closed tab's writer lease lasts up to 12 s. The page retries on its own and must become writable.
  await expect(page.getByTestId("save-status")).not.toContainText("Read only", { timeout: 45_000 });
}

// A returned result is applied first and its binding marked APPLIED just after, so the page can show the
// completed fixture before the binding settles. Settled states are polled; PENDING checks read once.
async function bindingStates(page: Page) {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => { const request = indexedDB.open("lord-cricket-xxvi"); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
    const tx = db.transaction("settings", "readonly");
    const rows = await new Promise<{ key: string; value: { status: string; fixtureId: string } }[]>((resolve, reject) => { const request = tx.objectStore("settings").getAll(IDBKeyRange.bound("managed-binding:", "managed-binding:￿")); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
    db.close();
    return rows.map((row) => row.value.status);
  });
}

test("a standard managed match is recovered in a fresh tab and its result applies exactly once", async ({ page, context }) => {
  test.setTimeout(600_000);
  await startStandardMatch(page);
  await playSome(page, 6);
  await expect(page.locator("#decision")).toHaveAttribute("aria-busy", "false");
  const revision = await settledRevision(page);
  expect(await bindingStates(page)).toEqual(["PENDING"]);
  await page.close();

  const fresh = await context.newPage();
  await fresh.goto("/#exhibition");
  await expectRestored(fresh, revision);
  await expect(fresh.getByText(BANNER)).toBeVisible();
  await expect(fresh.getByRole("button", { name: "New exhibition" })).toHaveCount(0);
  await awaitWritable(fresh);
  await settleAgainstComputer(fresh);
  await playToEnd(fresh);
  await fresh.getByRole("button", { name: "Return result to career" }).click();
  await expect(fresh.getByText(COMPLETED, { exact: true })).toBeVisible({ timeout: 60_000 });
  await fresh.reload();
  await expect(fresh.getByText(COMPLETED, { exact: true })).toBeVisible({ timeout: 60_000 });
  await expect.poll(() => bindingStates(fresh), { timeout: 30_000 }).toEqual(["APPLIED"]);
});

test("a match completed in a lost tab is applied when the career opens, with no match page", async ({ page, context }) => {
  test.setTimeout(600_000);
  await startStandardMatch(page);
  await playToEnd(page);
  await page.close();
  const fresh = await context.newPage();
  await fresh.goto("/#career");
  await expect(fresh.getByText(COMPLETED, { exact: true })).toBeVisible({ timeout: 60_000 });
  await expect.poll(() => bindingStates(fresh), { timeout: 30_000 }).toEqual(["APPLIED"]);
  await fresh.reload();
  await expect(fresh.getByText(COMPLETED, { exact: true })).toBeVisible({ timeout: 60_000 });
  await expect(fresh.getByRole("alert")).toHaveCount(0);
});

test("abandoning a career match keeps it as an exhibition, and playing the fixture again resumes it", async ({ page, context }) => {
  test.setTimeout(600_000);
  await startStandardMatch(page);
  await playSome(page, 4);
  const revision = await settledRevision(page);
  await page.close();
  const fresh = await context.newPage();
  await fresh.goto("/#exhibition");
  await expectRestored(fresh, revision);
  await awaitWritable(fresh);
  const restoredRevision = await settledRevision(fresh);
  fresh.once("dialog", (dialog) => void dialog.accept());
  await openMatchTab(fresh, "Saves");
  await fresh.getByRole("button", { name: "Abandon career match" }).click();
  await expect(fresh.getByRole("button", { name: "Confirm XIs and start" })).toBeEnabled({ timeout: 30_000 });
  await expect.poll(() => bindingStates(fresh), { timeout: 30_000 }).toEqual(["ABANDONED"]);
  await fresh.goto("/#career");
  await expect(fresh.getByText("Your club has played 0 of 14 matches.", { exact: true })).toBeVisible({ timeout: 60_000 });
  await expect(fresh.getByRole("button", { name: "Play match" })).toBeEnabled({ timeout: 45_000 });
  await fresh.getByRole("button", { name: "Play match" }).click();
  // Resuming returns the kept match at exactly the revision it had when it was abandoned.
  await expect(fresh.locator("#decision")).toHaveAttribute("data-revision", restoredRevision, { timeout: 60_000 });
  await expect(fresh.getByText(BANNER)).toBeVisible();
  expect(await bindingStates(fresh)).toEqual(["PENDING"]);
});

test("a pending match follows its career into a recovered slot", async ({ page, context }) => {
  test.setTimeout(600_000);
  await startStandardMatch(page);
  await playSome(page, 4);
  const revision = await settledRevision(page);
  // Damage the newest career checkpoint so the next career open must recover an older one into a new slot.
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => { const request = indexedDB.open("lord-cricket-xxvi"); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
    const tx = db.transaction(["settings", "games", "snapshots"], "readwrite");
    const get = <T,>(request: IDBRequest<T>) => new Promise<T>((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
    const setting = await get(tx.objectStore("settings").get("activeSeasonSaveId"));
    const game = await get(tx.objectStore("games").get(setting.value));
    const snapshots = tx.objectStore("snapshots"), row = await get(snapshots.get([setting.value, game.checkpointGeneration]));
    snapshots.put({ ...row, payload: `${row.payload} ` });
    await new Promise<void>((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error); });
    db.close();
  });
  await page.close();
  const fresh = await context.newPage();
  await fresh.goto("/#career");
  await expect(fresh.getByTestId("pending-career-match")).toBeVisible({ timeout: 90_000 });
  const linked = await fresh.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => { const request = indexedDB.open("lord-cricket-xxvi"); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
    const tx = db.transaction("settings", "readonly");
    const rows = await new Promise<{ value: { careerSaveId: string; status: string; launch: { saveId: string } } }[]>((resolve, reject) => { const request = tx.objectStore("settings").getAll(IDBKeyRange.bound("managed-binding:", "managed-binding:\uffff")); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
    db.close();
    return rows.map((row) => ({ career: row.value.careerSaveId, launch: row.value.launch.saveId, status: row.value.status }));
  });
  expect(linked).toHaveLength(1);
  expect(linked[0]!.status).toBe("PENDING");
  expect(linked[0]!.career).toMatch(/^recovered-/);
  expect(linked[0]!.launch).toBe(linked[0]!.career);
  const advance = fresh.getByRole("button", { name: "Advance to match day" });
  if (await advance.isVisible()) await advance.click();
  await expect(fresh.getByRole("button", { name: "Play match" })).toBeEnabled({ timeout: 60_000 });
  await fresh.getByRole("button", { name: "Play match" }).click();
  await expectRestored(fresh, revision);
  await expect(fresh.getByText(BANNER)).toBeVisible();
});

test("an edited-world managed match keeps its edited world when recovered and applies exactly once", async ({ page, context }) => {
  test.setTimeout(600_000);
  await startEditedWorldMatch(page);
  await playSome(page, 6);
  const revision = await settledRevision(page);
  await page.close();
  const fresh = await context.newPage();
  await fresh.goto("/#exhibition");
  await expectRestored(fresh, revision);
  await expect(fresh.getByText(BANNER)).toBeVisible();
  // The edited names come from the world copy bound to the match, not from the default world.
  // The score strip names only the batting team, so check the control that lists both teams, and the ground.
  await expect(fresh.getByLabel("Computer captain", { exact: true }).locator("option", { hasText: "Quay Rovers" })).toHaveCount(1);
  await expect(fresh.getByTestId("scorestrip")).toContainText("Recovery Park");
  await awaitWritable(fresh);
  await settleAgainstComputer(fresh);
  await playToEnd(fresh);
  await fresh.getByRole("button", { name: "Return result to career" }).click();
  await expect(fresh.getByText(COMPLETED, { exact: true })).toBeVisible({ timeout: 60_000 });
  // The career settles the match itself before it reads the returned result. A lifecycle career match stores a roster
  // pack and no world copy, so settling must not reject it as "a different world copy" (seen on hosted Windows CI,
  // run 45387716158, where a reload before the binding was marked left it pending with that error).
  await expect(fresh.getByText("The saved match belongs to a different world copy.")).toHaveCount(0);
  await expect.poll(() => bindingStates(fresh), { timeout: 30_000 }).toEqual(["APPLIED"]);
  await fresh.reload();
  await expect(fresh.getByText(COMPLETED, { exact: true })).toBeVisible({ timeout: 60_000 });
  await expect(fresh.getByRole("heading", { name: /Quay Rovers/i }).first()).toBeVisible();
  await expect(fresh.getByText("The saved match belongs to a different world copy.")).toHaveCount(0);
  await expect.poll(() => bindingStates(fresh), { timeout: 30_000 }).toEqual(["APPLIED"]);
});

test("an imported-roster managed match is recovered in a fresh tab and applies exactly once", async ({ page, context }) => {
  test.setTimeout(600_000);
  await startRosterMatch(page);
  await playSome(page, 6);
  const revision = await settledRevision(page);
  await page.close();
  const fresh = await context.newPage();
  await fresh.goto("/#exhibition");
  await expectRestored(fresh, revision);
  await expect(fresh.getByText(BANNER)).toBeVisible();
  await awaitWritable(fresh);
  await settleAgainstComputer(fresh);
  await playToEnd(fresh);
  await fresh.getByRole("button", { name: "Return result to career" }).click();
  await expect(fresh.getByText(/\d+\/56 fixtures/)).toBeVisible({ timeout: 60_000 });
  await expect(fresh.getByText("0/56 fixtures")).toHaveCount(0);
  await fresh.reload();
  await expect(fresh.getByText("0/56 fixtures")).toHaveCount(0);
  await expect.poll(() => bindingStates(fresh), { timeout: 30_000 }).toEqual(["APPLIED"]);
});

test("a match survives closing the whole browser with a retained profile", async ({ browserName }, testInfo) => {
  test.setTimeout(600_000);
  const baseURL = testInfo.project.use.baseURL ?? "http://127.0.0.1:4180";
  const profile = mkdtempSync(join(tmpdir(), "lcxxvi-profile-"));
  // The acceptance harness rejects skipped tests, so the same run covers whichever browser this project uses.
  const launch = () => browserName === "firefox"
    ? firefox.launchPersistentContext(profile, { baseURL })
    : chromium.launchPersistentContext(profile, {
      baseURL,
      ...(process.env.LCXXVI_CHROMIUM_EXECUTABLE ? { executablePath: process.env.LCXXVI_CHROMIUM_EXECUTABLE } : {}),
      // Without its own arguments this browser inherits the worker browser's NetLog path and overwrites that log
      // (docs/verification-pass07a/WINDOWS_CONNECTION_FAILED_2026-11-26.md). Diagnostics only.
      args: [...(process.env.LCXXVI_CHROMIUM_EXECUTABLE ? ["--no-sandbox"] : []), ...chromiumLocalPortsArgs(), ...chromiumNetLogArgs("retained-profile")],
    });
  try {
    const first = await launch();
    const page = await first.newPage();
    await playOnWithoutRenewing(page);
    await startStandardMatch(page);
    await playSome(page, 6);
    const revision = await settledRevision(page);
    await first.close();

    const second = await launch();
    const restoredTab = second.pages().find(candidate => candidate.url().startsWith(String(baseURL)));
    const reopened = restoredTab ?? await second.newPage();
    if (restoredTab) {
      await reopened.waitForLoadState("domcontentloaded");
      await reopened.evaluate(() => sessionStorage.clear());
      await reopened.reload();
    } else await reopened.goto("/#exhibition");
    // A previous writer lease may remain briefly after the browser closes.

    await expectRestored(reopened, revision);
    await expect(reopened.getByText(BANNER)).toBeVisible();
    await expect(reopened.getByTestId("save-status")).not.toContainText("Read only", { timeout: 45_000 });
    await settleAgainstComputer(reopened);
    await playToEnd(reopened);
    await reopened.getByRole("button", { name: "Return result to career" }).click();
    await expect(reopened.getByText(COMPLETED, { exact: true })).toBeVisible({ timeout: 60_000 });
    await second.close();
  } finally {
    rmSync(profile, { recursive: true, force: true });
  }
});

test("a damaged managed-match checkpoint recovers into a new slot, resumes from career, and applies its completed result once", async ({ page, context }) => {
  test.setTimeout(600_000);
  await startStandardMatch(page);
  await playSome(page, 5);
  const olderRevision = await settledRevision(page);
  await playOne(page);
  await settledRevision(page);
  // Corrupt the newest checkpoint of the active managed match while leaving the previous generation intact.
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => { const request = indexedDB.open("lord-cricket-xxvi"); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
    const tx = db.transaction(["settings", "games", "snapshots"], "readwrite");
    const get = <T,>(request: IDBRequest<T>) => new Promise<T>((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
    const setting = await get(tx.objectStore("settings").get("activeSaveId"));
    const game = await get(tx.objectStore("games").get(setting.value));
    const snapshots = tx.objectStore("snapshots"), row = await get(snapshots.get([setting.value, game.checkpointGeneration]));
    snapshots.put({ ...row, payload: `${row.payload} ` });
    await new Promise<void>((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error); });
    db.close();
  });
  await page.close();

  const fresh = await context.newPage();
  await fresh.goto("/#exhibition");
  await expectRestored(fresh, olderRevision);
  await expect(fresh.getByText(/brought back from its last good save point/i)).toBeVisible();
  await expect(fresh.getByText(BANNER)).toBeVisible();
  await awaitWritable(fresh);
  await settleAgainstComputer(fresh);
  await playSome(fresh, 3);
  const progressedRevision = await settledRevision(fresh);
  expect(Number(progressedRevision)).toBeGreaterThan(Number(olderRevision));

  // Navigating via #career and clicking Play match must resume the recovered slot rather than re-reading the damaged autosave.
  await fresh.goto("/#career");
  await expect(fresh.getByTestId("pending-career-match")).toBeVisible({ timeout: 60_000 });
  await expect(fresh.getByRole("button", { name: "Play match" })).toBeEnabled({ timeout: 45_000 });
  await fresh.getByRole("button", { name: "Play match" }).click();
  await expectRestored(fresh, progressedRevision);
  await expect(fresh.getByText(BANNER)).toBeVisible();
  await awaitWritable(fresh);
  await settleAgainstComputer(fresh);
  await playToEnd(fresh);
  await fresh.close();

  // With the match tab closed, #career must apply the completed result from the recovered-* save, not the older damaged autosave.
  const careerTab = await context.newPage();
  await careerTab.goto("/#career");
  await expect(careerTab.getByText(COMPLETED, { exact: true })).toBeVisible({ timeout: 60_000 });
  await expect.poll(() => bindingStates(careerTab), { timeout: 30_000 }).toEqual(["APPLIED"]);
});

test("a live writer lease held in another tab keeps a recovered managed match read-only until released", async ({ page, context }) => {
  test.setTimeout(300_000);
  await startStandardMatch(page);
  await playSome(page, 4);
  const revision = await settledRevision(page);

  const second = await context.newPage();
  await second.goto("/#exhibition");
  await expectRestored(second, revision);
  await expect(second.getByText(BANNER)).toBeVisible();
  await expect(second.getByTestId("save-status")).toContainText("Read only");
  await expect(second.locator("#decision fieldset")).toHaveAttribute("disabled", "");
  await expect(second.locator("#decision fieldset button").first()).toBeDisabled();

  // The first tab still owns the live writer lease and can advance cleanly.
  await playOne(page);
  const nextRevision = await settledRevision(page);
  expect(Number(nextRevision)).toBeGreaterThan(Number(revision));

  // Closing the first tab releases the lease, allowing the second tab to retake write access and sync the latest revision.
  await page.close();
  const retry = second.getByRole("button", { name: "Retry write access" });
  if (await retry.isVisible()) await retry.click();
  await awaitWritable(second);
  await expectRestored(second, nextRevision);
});

test("a damaged imported-roster career moves its pending match binding when creating a recovered copy", async ({ page, context }) => {
  test.setTimeout(600_000);
  const world = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.json", "utf8"));
  const players = world.players.map((player: Record<string, unknown>) => Object.fromEntries(Object.entries(player).filter(([key]) => key !== "provenance")));
  const source = JSON.stringify({ version: "LC_ROSTER_IMPORT_V1", sourceId: "recovery-roster-copy", world: { ...world, players } });
  await page.goto("/#roster-career");
  await page.getByLabel("Roster JSON").setInputFiles({ name: "roster.json", mimeType: "application/json", buffer: Buffer.from(source) });
  await page.getByRole("button", { name: "Start roster career" }).click();
  await expect(page.getByText("0/56 fixtures")).toBeVisible({ timeout: 30_000 });
  // Create a second durable roster-career checkpoint so corrupting the latest generation falls back cleanly.
  await page.locator("select[aria-label$=' training']").first().selectOption("BATTING_PRACTICE");
  await expect(page.getByRole("button", { name: "Play next managed match" })).toBeEnabled({ timeout: 30_000 });
  await page.getByRole("button", { name: "Play next managed match" }).click();
  await expect(page.locator("#decision")).toHaveAttribute("aria-busy", "false", { timeout: 120_000 });
  await expectCareerOpponentLocked(page);
  await playSome(page, 4);
  const revision = await settledRevision(page);
  // Corrupt the newest roster-career checkpoint while its managed match is still pending.
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => { const request = indexedDB.open("lord-cricket-xxvi"); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
    const tx = db.transaction(["settings", "games", "snapshots"], "readwrite");
    const get = <T,>(request: IDBRequest<T>) => new Promise<T>((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
    const setting = await get(tx.objectStore("settings").get("activeRosterSeasonSaveId"));
    const game = await get(tx.objectStore("games").get(setting.value));
    const snapshots = tx.objectStore("snapshots"), row = await get(snapshots.get([setting.value, game.checkpointGeneration]));
    snapshots.put({ ...row, payload: `${row.payload} ` });
    await new Promise<void>((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error); });
    db.close();
  });
  await page.close();

  const fresh = await context.newPage();
  await fresh.goto("/#roster-career");
  await expect(fresh.getByText("An older checkpoint was recovered.")).toBeVisible({ timeout: 45_000 });
  await fresh.getByRole("button", { name: "Create recovered copy" }).click();
  await expect(fresh.getByTestId("pending-career-match")).toBeVisible({ timeout: 45_000 });
  const firstTraining = fresh.locator("select[aria-label$=' training']").first();
  if ((await firstTraining.inputValue()) !== "BATTING_PRACTICE") {
    await firstTraining.selectOption("BATTING_PRACTICE");
    await expect(fresh.getByRole("button", { name: "Play next managed match" })).toBeEnabled({ timeout: 30_000 });
  }
  await fresh.getByRole("button", { name: "Play next managed match" }).click();
  await expectRestored(fresh, revision);
  await expect(fresh.getByText(BANNER)).toBeVisible();
  await awaitWritable(fresh);
  await settleAgainstComputer(fresh);
  await playToEnd(fresh);
  await fresh.getByRole("button", { name: "Return result to career" }).click();
  await expect(fresh.getByText(/\d+\/56 fixtures/)).toBeVisible({ timeout: 60_000 });
  await expect(fresh.getByText("0/56 fixtures")).toHaveCount(0);
  await expect.poll(() => bindingStates(fresh), { timeout: 30_000 }).toEqual(["APPLIED"]);
});

test("A selection from Home takes the field and returns to the next matchday notebook", async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto("/#career");
  await page.getByRole("button", { name: /Aster Harbour/ }).first().click();
  const matchDay = page.getByRole("button", {name: "Advance to match day"});
  const simulate = page.getByRole("button", {name: "Simulate match", exact:true});
  await expect(simulate.or(matchDay)).toBeVisible();
  if (await matchDay.isVisible()) await matchDay.click();
  await simulate.click();
  await expect(page.locator(".score-notebook")).toContainText("ROUND 1", {timeout:60_000});
  if (await matchDay.isVisible()) await matchDay.click();
  const room = page.getByRole("region", {name: "Selection call"});
  const pick = room.getByRole("button", {name: /^Bring in /});
  await expect(pick).toBeEnabled({timeout:60_000});
  const player = (await pick.innerText()).replace(/^Bring in /, "").replace(/ & play$/, "");
  await pick.click();
  await expect(page.locator("#decision")).toBeVisible({timeout:60_000});
  await settleAgainstComputer(page);
  await playToEnd(page);
  await page.getByRole("button", {name:"Return result to career"}).click();
  const notebook = page.locator(".score-notebook");
  await expect(notebook).toContainText("ROUND 2", {timeout:60_000});
  // Scope to the selection line: the same player can also be named player of the match.
  const selection = notebook.getByRole("paragraph").filter({hasText: "Your selection:"}).getByText(player, {exact:true});
  await expect(selection).toBeVisible();
  await page.reload();
  await expect(selection).toBeVisible({timeout:60_000});
});
